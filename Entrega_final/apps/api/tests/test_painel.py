from datetime import UTC, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Area, Coleta, Empresa, Modalidade, Nivel, StatusColeta, Vaga

client = TestClient(app)


@pytest.fixture
def banco():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)

    def get_db_sqlite():
        with Session(engine) as session:
            yield session

    app.dependency_overrides[get_db] = get_db_sqlite
    with Session(engine) as session:
        yield session
    app.dependency_overrides.clear()


def test_painel_vazio(banco):
    corpo = client.get("/painel").json()

    assert corpo == {"gerado_em": None, "local": "Brazil", "termos": [], "areas": [], "vagas": []}


def test_painel_fica_em_cache_na_cdn(banco):
    resposta = client.get("/painel")

    assert resposta.headers["Vercel-CDN-Cache-Control"] == "max-age=300"


def test_painel_no_formato_do_client(banco):
    backend = Area(nome="Backend")
    dados = Area(nome="Dados")
    acme = Empresa(nome="Acme")
    banco.add_all(
        [
            backend,
            dados,
            Coleta(
                fonte="linkedin",
                status=StatusColeta.CONCLUIDA,
                finalizada_em=datetime(2026, 11, 10, 9, tzinfo=UTC),
            ),
            Coleta(
                fonte="linkedin",
                status=StatusColeta.FALHOU,
                finalizada_em=datetime(2026, 11, 11, 9, tzinfo=UTC),
            ),
            Vaga(
                linkedin_id="1",
                titulo="Engenheiro de Dados",
                url="https://exemplo.com/1",
                localizacao="São Paulo, SP",
                termo="engenheiro de dados",
                nivel=Nivel.SENIOR,
                modalidade=Modalidade.REMOTO,
                publicada_em=datetime(2026, 11, 1, tzinfo=UTC),
                descricao="Primeiro <parágrafo>\n\nSegundo\ncom quebra",
                empresa=acme,
                area=dados,
            ),
            Vaga(
                linkedin_id="2",
                titulo="Estágio em TI",
                url="https://exemplo.com/2",
                termo="desenvolvedor python",
                publicada_em=datetime(2026, 11, 5, tzinfo=UTC),
                empresa=acme,
            ),
            # Coletada antes da migration 0004: sem termo
            Vaga(linkedin_id="3", titulo="Dev Java", url="https://exemplo.com/3", empresa=acme),
        ]
    )
    banco.commit()

    corpo = client.get("/painel").json()

    assert corpo["gerado_em"].startswith("2026-11-10T09:00:00")
    assert corpo["areas"] == ["Backend", "Dados"]
    # Na ordem em que a coleta busca: Backend antes de Dados
    assert corpo["termos"] == ["desenvolvedor python", "engenheiro de dados"]
    assert [v["linkedin_id"] for v in corpo["vagas"]] == ["2", "1", "3"]

    estagio, dados_vaga, java = corpo["vagas"]
    assert estagio["area"] is None
    assert estagio["detalhe"] is None
    assert java["termo"] is None
    assert java["data"] is None
    assert dados_vaga == {
        "linkedin_id": "1",
        "titulo": "Engenheiro de Dados",
        "empresa": "Acme",
        "local": "São Paulo, SP",
        "data": "2026-11-01",
        "link": "https://exemplo.com/1",
        "termo": "engenheiro de dados",
        "ti": True,
        "area": "Dados",
        "nivel": "senior",
        "modalidade": "remoto",
        "detalhe": {
            "descricao_html": "<p>Primeiro &lt;parágrafo&gt;</p><p>Segundo<br>com quebra</p>",
            "descricao_texto": "Primeiro <parágrafo>\n\nSegundo\ncom quebra",
            "criterios": [],
            "candidatos": None,
            "publicada_ha": None,
        },
    }
