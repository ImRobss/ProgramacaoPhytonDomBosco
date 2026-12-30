from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Area, Coleta, Empresa, Modalidade, Nivel, StatusColeta, Vaga
from app.routers.painel import COM_ACENTO, SEM_ACENTO

client = TestClient(app)


def translate(texto: str | None, de: str, para: str) -> str | None:
    """O translate() do Postgres, que o SQLite não tem."""
    if texto is None:
        return None
    return texto.translate({ord(c): para[i] if i < len(para) else None for i, c in enumerate(de)})


@pytest.fixture
def banco():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )

    @event.listens_for(engine, "connect")
    def registrar_translate(conexao, _):
        conexao.create_function("translate", 3, translate)

    Base.metadata.create_all(engine)

    def get_db_sqlite():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = get_db_sqlite
    with Session(engine) as session:
        yield session
    app.dependency_overrides.clear()


@pytest.fixture
def vagas(banco):
    backend, dados = Area(nome="Backend"), Area(nome="Dados")
    acme, globex = Empresa(nome="Acme"), Empresa(nome="Globex Saúde")

    def vaga(numero, titulo, empresa, dia=None, **campos):
        return Vaga(
            id=numero,  # o desempate da ordem é pelo id
            linkedin_id=str(numero),
            titulo=titulo,
            url=f"https://exemplo.com/{numero}",
            empresa=empresa,
            publicada_em=datetime(2026, 10, dia, tzinfo=UTC) if dia else None,
            **campos,
        )

    banco.add_all(
        [
            backend,
            dados,
            Coleta(
                fonte="linkedin",
                status=StatusColeta.CONCLUIDA,
                finalizada_em=datetime(2026, 10, 26, 9, tzinfo=UTC),
            ),
            vaga(
                1,
                "Desenvolvedor Python Sênior",
                acme,
                10,
                area=backend,
                nivel=Nivel.SENIOR,
                modalidade=Modalidade.REMOTO,
                termo="desenvolvedor python",
                localizacao="São Paulo, SP",
                descricao="Usamos Docker",
            ),
            vaga(
                2,
                "Analista de Dados",
                globex,
                20,
                area=dados,
                nivel=Nivel.JUNIOR,
                modalidade=Modalidade.REMOTO,
                termo="analista de dados",
            ),
            vaga(3, "Área de Dados 100%", acme, 20, area=dados, nivel=Nivel.SENIOR),
            vaga(4, "Estágio em TI", globex),
        ]
    )
    banco.commit()


def ids(**parametros) -> list[str]:
    resposta = client.get("/painel/vagas", params=parametros)
    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["total"] == len(corpo["vagas"])
    return [vaga["linkedin_id"] for vaga in corpo["vagas"]]


def test_tabela_de_acentos_tem_um_par_para_cada_letra():
    assert len(COM_ACENTO) == len(SEM_ACENTO)


@pytest.mark.parametrize(
    ("filtros", "esperados"),
    [
        ({}, ["3", "2", "1", "4"]),
        ({"area": "Dados"}, ["3", "2"]),
        ({"area": "nao-especificada"}, ["4"]),
        ({"area": "Não existe"}, []),
        ({"nivel": "senior"}, ["3", "1"]),
        ({"modalidade": "remoto", "area": "Dados"}, ["2"]),
        ({"termo": "desenvolvedor python"}, ["1"]),
        ({"busca": "senior"}, ["1"]),
        ({"busca": "SAO PAULO"}, ["1"]),
        ({"busca": "saúde"}, ["2", "4"]),
        ({"busca": "python senior acme"}, ["1"]),
        ({"busca": "100%"}, ["3"]),
        ({"busca": "_"}, []),
        ({"busca": "  "}, ["3", "2", "1", "4"]),
        ({"busca": "docker"}, []),
        ({"busca": "docker", "naDescricao": "1"}, ["1"]),
        ({"de": "2026-10-10", "ate": "2026-10-10"}, ["1"]),
        ({"de": "2026-10-10", "ate": "2026-10-20"}, ["3", "2", "1"]),
        ({"de": "2026-10-11"}, ["3", "2"]),
        ({"ate": "2026-10-19"}, ["1"]),
        ({"ate": "9999-12-31"}, ["3", "2", "1", "4"]),
    ],
)
def test_filtros(vagas, filtros, esperados):
    assert ids(**filtros) == esperados


def test_ordens(vagas):
    assert ids(ordem="antigas") == ["1", "3", "2", "4"]
    # "Área" fica junto do A, e não depois do Z
    assert ids(ordem="titulo") == ["2", "3", "1", "4"]


def test_contagem_de_cada_filtro_ignora_so_ele_mesmo(vagas):
    contagens = client.get(
        "/painel/vagas", params={"area": "Dados", "nivel": "senior", "de": "2026-10-15"}
    ).json()["contagens"]

    assert contagens == {
        "area": {"Dados": 1},
        "nivel": {"junior": 1, "senior": 1},
        "modalidade": {"": 1},
        "termo": {"": 1},
        "dias": {"2026-10-20": 1},
    }


def test_contagens_sem_filtro(vagas):
    contagens = client.get("/painel/vagas").json()["contagens"]

    assert contagens["area"] == {"": 1, "Backend": 1, "Dados": 2}
    assert contagens["dias"] == {"2026-10-10": 1, "2026-10-20": 2}


def test_paginas_nao_repetem_e_so_a_primeira_traz_contagens(vagas):
    paginas = [
        client.get("/painel/vagas", params={"pagina": n, "por_pagina": 3}).json() for n in (1, 2, 3)
    ]

    assert [[v["linkedin_id"] for v in p["vagas"]] for p in paginas] == [["3", "2", "1"], ["4"], []]
    assert [p["total"] for p in paginas] == [4, 4, 4]
    assert [p["contagens"] is None for p in paginas] == [False, True, True]


def test_lista_nao_traz_a_descricao(vagas):
    assert (
        client.get("/painel/vagas", params={"nivel": "senior"}).json()["vagas"][1]["detalhe"]
        is None
    )


@pytest.mark.parametrize(
    "parametros", [{"nivel": "chefe"}, {"ordem": "x"}, {"de": "ontem"}, {"pagina": 0}]
)
def test_parametro_invalido_retorna_422(vagas, parametros):
    assert client.get("/painel/vagas", params=parametros).status_code == 422


def test_resumo(vagas):
    resposta = client.get("/painel/resumo")
    corpo = resposta.json()

    assert corpo.pop("gerado_em").startswith("2026-10-26T09:00:00")
    assert corpo == {
        "local": "Brazil",
        "total_vagas": 4,
        "termos": ["desenvolvedor python", "analista de dados"],
        "areas": ["Backend", "Dados"],
        "data_minima": "2026-10-10",
        "data_maxima": "2026-10-20",
    }
    assert resposta.headers["Vercel-CDN-Cache-Control"] == "max-age=300"


def test_banco_vazio(banco):
    resumo = client.get("/painel/resumo").json()
    pagina = client.get("/painel/vagas").json()

    assert (resumo["gerado_em"], resumo["total_vagas"], resumo["data_minima"]) == (None, 0, None)
    assert (pagina["vagas"], pagina["total"]) == ([], 0)
