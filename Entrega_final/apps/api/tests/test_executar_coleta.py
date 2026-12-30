import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.config import get_settings
from app.database import Base, get_db
from app.main import app
from app.models import Area, Coleta, StatusColeta, Vaga
from app.scraper import coletar as coletor

client = TestClient(app)
SEGREDO = "segredo-de-teste"
AUTORIZADO = {"Authorization": f"Bearer {SEGREDO}"}


def card(linkedin_id, titulo):
    return {
        "linkedin_id": linkedin_id,
        "titulo": titulo,
        "empresa": "Acme",
        "local": "São Paulo, SP",
        "data": None,
        "link": f"https://exemplo.com/{linkedin_id}",
    }


@pytest.fixture
def banco(monkeypatch):
    monkeypatch.setenv("CRON_SECRET", SEGREDO)
    get_settings.cache_clear()
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)

    def get_db_sqlite():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = get_db_sqlite
    with Session(engine) as session:
        session.add_all(
            [
                Area(nome="Dados", palavras_chave="dados\ndata"),
                Area(nome="Backend", palavras_chave="backend\npython"),
            ]
        )
        session.commit()
        yield session
    app.dependency_overrides.clear()
    get_settings.cache_clear()


@pytest.fixture
def buscas(monkeypatch):
    """Troca o LinkedIn por uma busca falsa e anota os termos buscados."""
    termos = []

    def buscar_falso(termo, local, max_paginas=1, periodo=None):
        termos.append(termo)
        return [card("1", "Engenheiro de Dados Pleno")]

    monkeypatch.setattr(coletor, "buscar_vagas", buscar_falso)
    monkeypatch.setattr(coletor, "PAUSA_ENTRE_TERMOS", 0)
    # coletar() recebe buscar=buscar_vagas como padrão, fixado na definição
    monkeypatch.setattr(coletor.coletar, "__defaults__", (1, coletor.LOCAL, buscar_falso))
    # Uma etapa só, para os testes da rota não dependerem do recall (testado em test_coletar)
    monkeypatch.setitem(coletor.coletar.__kwdefaults__, "etapas", [None])
    return termos


def test_sem_token_nao_coleta(banco, buscas):
    resposta = client.get("/coletas/executar?area=dados")

    assert resposta.status_code == 401
    assert buscas == []


def test_token_errado_nao_coleta(banco, buscas):
    resposta = client.get("/coletas/executar?area=dados", headers={"Authorization": "Bearer outro"})

    assert resposta.status_code == 401
    assert buscas == []


def test_sem_cron_secret_configurado_a_rota_fica_desligada(banco, buscas, monkeypatch):
    monkeypatch.setenv("CRON_SECRET", "")
    get_settings.cache_clear()

    resposta = client.get("/coletas/executar", headers={"Authorization": "Bearer "})

    assert resposta.status_code == 503
    assert buscas == []


def test_coleta_a_area_pedida_e_salva_a_vaga(banco, buscas):
    resposta = client.get("/coletas/executar?area=dados", headers=AUTORIZADO)

    assert resposta.status_code == 200
    corpo = resposta.json()
    assert corpo["status"] == StatusColeta.CONCLUIDA
    assert corpo["total_vagas"] == 1
    assert buscas == coletor.TERMOS_DE_BUSCA["Dados"]
    assert banco.scalars(select(Vaga.linkedin_id)).all() == ["1"]


def test_sem_area_coleta_todas(banco, buscas):
    resposta = client.get("/coletas/executar", headers=AUTORIZADO)

    assert resposta.status_code == 200
    assert buscas == coletor.TERMOS_DE_BUSCA["Dados"] + coletor.TERMOS_DE_BUSCA["Backend"]


def test_area_desconhecida_da_404(banco, buscas):
    resposta = client.get("/coletas/executar?area=nao-existe", headers=AUTORIZADO)

    assert resposta.status_code == 404
    assert buscas == []


def test_erro_na_coleta_da_502_e_registra_a_falha(banco, monkeypatch):
    def buscar_quebrado(termo, local, max_paginas=1, periodo=None):
        raise RuntimeError("LinkedIn fora do ar")

    monkeypatch.setattr(coletor.coletar, "__defaults__", (1, coletor.LOCAL, buscar_quebrado))

    resposta = client.get("/coletas/executar?area=dados", headers=AUTORIZADO)

    assert resposta.status_code == 502
    coleta = banco.scalars(select(Coleta)).one()
    assert coleta.status == StatusColeta.FALHOU
    assert "LinkedIn fora do ar" in coleta.erro
