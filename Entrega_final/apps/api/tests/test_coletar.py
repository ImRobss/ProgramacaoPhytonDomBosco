from datetime import date

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session

from app.database import Base
from app.models import Area, Coleta, Empresa, Nivel, StatusColeta, Vaga
from app.scraper import coletar as modulo
from app.scraper.coletar import ETAPAS_DE_BUSCA, TERMOS_DE_BUSCA, coletar, escolher_areas, slug
from app.seed import carregar_areas


def card(linkedin_id: str, titulo: str, empresa: str | None = "Acme", local: str = "São Paulo"):
    return {
        "linkedin_id": linkedin_id,
        "titulo": titulo,
        "empresa": empresa,
        "local": local,
        "data": date(2026, 10, 20),
        "link": f"https://br.linkedin.com/jobs/view/vaga-{linkedin_id}",
    }


class BuscaFalsa:
    """Devolve os mesmos cards para qualquer termo e guarda os termos e períodos buscados."""

    def __init__(self, cards: list[dict]):
        self.cards = cards
        self.termos: list[str] = []
        self.periodos: list[str | None] = []

    def __call__(self, termo, local, max_paginas=1, periodo=None):
        self.termos.append(termo)
        self.periodos.append(periodo)
        return self.cards


@pytest.fixture
def session():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        carregar_areas(session)
        yield session


@pytest.fixture(autouse=True)
def sem_pausa(monkeypatch):
    monkeypatch.setattr(modulo.time, "sleep", lambda segundos: None)


def area(session: Session, nome: str) -> Area:
    return session.scalar(select(Area).where(Area.nome == nome))


def contar(session: Session, modelo) -> int:
    return session.scalar(select(func.count()).select_from(modelo))


def test_todas_as_areas_do_seed_tem_termos_de_busca(session):
    assert {a.nome for a in session.scalars(select(Area))} == set(TERMOS_DE_BUSCA)


def test_slug_das_areas():
    assert slug("Dados") == "dados"
    assert slug("DevOps e Cloud") == "devops-e-cloud"
    assert slug("Qualidade (QA)") == "qualidade-qa"
    assert slug("Segurança da Informação") == "seguranca-da-informacao"
    assert slug("UX/UI Design") == "ux-ui-design"


def test_escolher_areas_pelo_slug_ou_todas(session):
    assert [a.nome for a in escolher_areas(session, "devops-e-cloud")] == ["DevOps e Cloud"]
    assert len(escolher_areas(session, None)) == len(TERMOS_DE_BUSCA)
    with pytest.raises(SystemExit, match="dados-e-ia"):
        escolher_areas(session, "dados-e-ia")


def test_sem_vagas_novas_percorre_todas_as_etapas_com_todos_os_termos(session):
    busca = BuscaFalsa([])
    termos = TERMOS_DE_BUSCA["Dados"]

    coletar(session, [area(session, "Dados")], buscar=busca)

    assert busca.termos == termos * len(ETAPAS_DE_BUSCA)
    # Das vagas mais novas para as mais antigas: 24h, semana, sem filtro
    assert busca.periodos == [p for p in ETAPAS_DE_BUSCA for _ in termos]


def test_para_de_buscar_quando_a_area_atinge_a_meta(session):
    cards = [card(str(i), "Engenheiro de Dados") for i in range(5)]
    busca = BuscaFalsa(cards)

    coleta = coletar(session, [area(session, "Dados")], buscar=busca, meta=5)

    assert busca.termos == TERMOS_DE_BUSCA["Dados"][:1]
    assert busca.periodos == ["r86400"]
    assert coleta.total_vagas == 5


def test_so_amplia_a_busca_enquanto_faltam_vagas(session):
    def busca(termo, local, max_paginas=1, periodo=None):
        # Nas últimas 24h só tem uma vaga; na semana aparecem mais
        if periodo == "r86400":
            return [card("hoje", "Engenheiro de Dados")]
        return [card(f"{termo}-{i}", "Engenheiro de Dados") for i in range(3)]

    coleta = coletar(session, [area(session, "Dados")], buscar=busca, meta=4)

    # 1 (todos os termos em 24h) + 3 (primeiro termo da semana) = 4
    assert coleta.total_vagas == 4


def test_a_meta_vale_por_area(session):
    cards_por_termo = {}

    def busca(termo, local, max_paginas=1, periodo=None):
        cards_por_termo.setdefault(termo, [card(termo, "Desenvolvedor Python")])
        return cards_por_termo[termo]

    coleta = coletar(
        session,
        [area(session, "Backend"), area(session, "Frontend")],
        buscar=busca,
        meta=1,
    )

    assert coleta.total_vagas == 2


def test_passado_o_prazo_nao_busca_mais(session):
    busca = BuscaFalsa([])

    coleta = coletar(session, [area(session, "Dados")], buscar=busca, prazo=-1)

    assert busca.termos == []
    assert coleta.status is StatusColeta.CONCLUIDA


def test_salva_vaga_classificada_e_registra_a_coleta(session):
    busca = BuscaFalsa([card("10", "Engenheiro de Dados Sênior (Remoto)")])

    coleta = coletar(session, [area(session, "Dados")], buscar=busca)

    vaga = session.scalar(select(Vaga))
    assert vaga.linkedin_id == "10"
    assert vaga.area.nome == "Dados"
    assert vaga.termo == TERMOS_DE_BUSCA["Dados"][0]
    assert vaga.nivel is Nivel.SENIOR
    assert vaga.modalidade == "remoto"
    assert vaga.empresa.nome == "Acme"
    assert vaga.coleta is coleta
    assert vaga.publicada_em.date() == date(2026, 10, 20)
    assert coleta.status is StatusColeta.CONCLUIDA
    assert coleta.total_vagas == 1
    assert coleta.finalizada_em is not None
    assert coleta.erro is None


def test_rodar_duas_vezes_nao_duplica_e_cria_duas_coletas(session):
    busca = BuscaFalsa([card("1", "Desenvolvedor Python"), card("2", "Desenvolvedor Java")])
    backend = area(session, "Backend")

    primeira = coletar(session, [backend], buscar=busca)
    segunda = coletar(session, [backend], buscar=busca)

    assert contar(session, Vaga) == 2
    assert contar(session, Coleta) == 2
    assert (primeira.total_vagas, segunda.total_vagas) == (2, 0)
    assert segunda.status is StatusColeta.CONCLUIDA


def test_empresa_nova_e_criada_uma_vez_e_a_existente_e_reaproveitada(session):
    session.add(Empresa(nome="Já Existe"))
    session.commit()
    busca = BuscaFalsa(
        [
            card("1", "Desenvolvedor Python", empresa="Nova"),
            card("2", "Desenvolvedor Java", empresa="Nova"),
            card("3", "Desenvolvedor Backend", empresa="Já Existe"),
        ]
    )

    coletar(session, [area(session, "Backend")], buscar=busca)

    assert sorted(session.scalars(select(Empresa.nome))) == ["Já Existe", "Nova"]


def test_area_vem_do_titulo_e_cai_na_buscada_quando_ele_nao_diz(session):
    busca = BuscaFalsa([card("1", "Analista de Dados"), card("2", "Estágio em TI")])

    coletar(session, [area(session, "Backend")], buscar=busca)

    areas = dict(session.execute(select(Vaga.linkedin_id, Area.nome).join(Vaga.area)).all())
    assert areas == {"1": "Dados", "2": "Backend"}


def test_descarta_vaga_fora_de_ti_e_sem_empresa(session):
    busca = BuscaFalsa(
        [card("1", "Vendedor Externo"), card("2", "Desenvolvedor Python", empresa=None)]
    )

    coleta = coletar(session, [area(session, "Backend")], buscar=busca)

    assert contar(session, Vaga) == 0
    assert coleta.total_vagas == 0


def test_erro_marca_a_coleta_como_falhou_e_mantem_as_areas_ja_gravadas(session):
    def busca(termo, local, max_paginas=1, periodo=None):
        if termo in TERMOS_DE_BUSCA["Frontend"]:
            raise ConnectionError("sem internet")
        return [card(termo, "Desenvolvedor Python")]

    with pytest.raises(ConnectionError):
        coletar(session, [area(session, "Backend"), area(session, "Frontend")], buscar=busca)

    coleta = session.scalar(select(Coleta))
    assert coleta.status is StatusColeta.FALHOU
    assert coleta.erro == "ConnectionError: sem internet"
    assert coleta.finalizada_em is not None
    assert coleta.total_vagas == len(TERMOS_DE_BUSCA["Backend"]) == contar(session, Vaga)


def test_coleta_usa_as_palavras_chave_do_banco(session):
    area(session, "Backend").palavras_chave = "cobol"
    session.commit()
    busca = BuscaFalsa([card("1", "Programador COBOL")])

    coletar(session, [area(session, "Dados")], buscar=busca)

    assert session.scalar(select(Vaga)).area.nome == "Backend"


def test_area_sem_palavras_chave_nao_detecta_nem_casa_com_tudo(session):
    area(session, "Qualidade (QA)").palavras_chave = ""
    area(session, "Backend").palavras_chave = "python"
    session.commit()
    busca = BuscaFalsa([card("1", "Analista de QA"), card("2", "Dev Python")])

    coletar(session, [area(session, "Dados")], buscar=busca)

    # A vaga de QA deixa de ser reconhecida como TI; a de Python segue em Backend
    assert [v.titulo for v in session.scalars(select(Vaga))] == ["Dev Python"]
    assert session.scalar(select(Vaga)).area.nome == "Backend"


def test_prioridade_das_areas_segue_a_ordem_do_codigo(session):
    busca = BuscaFalsa([card("1", "Engenheiro de Dados Python")])

    coletar(session, [area(session, "Backend")], buscar=busca)

    assert session.scalar(select(Vaga)).area.nome == "Dados"
