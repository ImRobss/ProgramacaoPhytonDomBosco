from datetime import UTC, datetime
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Area, Coleta, Empresa, Modalidade, Nivel, StatusColeta, Vaga

client = TestClient(app)


def data(dia: int) -> datetime:
    return datetime(2026, 10, dia, tzinfo=UTC)


@pytest.fixture
def banco():
    # StaticPool + check_same_thread=False: o TestClient roda a rota em outra thread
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


@pytest.fixture
def vagas(banco):
    """Quatro vagas: Dados (2), Backend (1) e uma sem área; a área Mobile fica sem vagas."""
    dados = Area(nome="Dados")
    backend = Area(nome="Backend")
    mobile = Area(nome="Mobile")
    acme = Empresa(nome="Acme", site="https://acme.example")
    globex = Empresa(nome="Globex")

    def vaga(numero, titulo, empresa, **campos):
        return Vaga(
            linkedin_id=str(numero),
            titulo=titulo,
            url=f"https://exemplo.com/vaga/{numero}",
            empresa=empresa,
            **campos,
        )

    banco.add_all(
        [
            mobile,
            vaga(
                1,
                "Engenheiro de Dados",
                acme,
                area=dados,
                nivel=Nivel.SENIOR,
                modalidade=Modalidade.REMOTO,
                localizacao="São Paulo, SP",
                publicada_em=data(10),
                descricao="Pipelines em Python",
                salario_min=Decimal("8000.50"),
                salario_max=Decimal("12000.00"),
            ),
            vaga(
                2,
                "Analista de Dados",
                globex,
                area=dados,
                nivel=Nivel.JUNIOR,
                modalidade=Modalidade.REMOTO,
                localizacao="Recife, PE",
                publicada_em=data(20),
            ),
            vaga(
                3,
                "Dev Python 100%",
                acme,
                area=backend,
                nivel=Nivel.SENIOR,
                modalidade=Modalidade.HIBRIDO,
                publicada_em=data(15),
            ),
            vaga(4, "Estágio em TI", globex),
        ]
    )
    banco.commit()
    return {"dados": dados.id, "backend": backend.id, "mobile": mobile.id}


def titulos(resposta) -> list[str]:
    return [vaga["titulo"] for vaga in resposta.json()["itens"]]


def test_areas_trazem_total_de_vagas_em_ordem_alfabetica(vagas):
    resposta = client.get("/areas")

    assert resposta.status_code == 200
    assert resposta.json() == [
        {"id": vagas["backend"], "nome": "Backend", "total_vagas": 1},
        {"id": vagas["dados"], "nome": "Dados", "total_vagas": 2},
        {"id": vagas["mobile"], "nome": "Mobile", "total_vagas": 0},
    ]


def test_areas_com_banco_vazio(banco):
    resposta = client.get("/areas")

    assert resposta.status_code == 200
    assert resposta.json() == []


def test_vagas_sem_filtro_vem_mais_recentes_primeiro_e_sem_data_por_ultimo(vagas):
    resposta = client.get("/vagas")

    assert resposta.status_code == 200
    assert titulos(resposta) == [
        "Analista de Dados",
        "Dev Python 100%",
        "Engenheiro de Dados",
        "Estágio em TI",
    ]
    corpo = resposta.json()
    assert (corpo["total"], corpo["pagina"], corpo["por_pagina"]) == (4, 1, 20)


def test_vaga_na_listagem_traz_empresa_e_area_mas_nao_a_descricao(vagas):
    vaga = client.get("/vagas", params={"area_id": vagas["backend"]}).json()["itens"][0]

    assert vaga["empresa"]["nome"] == "Acme"
    assert vaga["area"] == {"id": vagas["backend"], "nome": "Backend"}
    assert "descricao" not in vaga


@pytest.mark.parametrize(
    ("filtros", "esperados"),
    [
        ({"nivel": "senior"}, ["Dev Python 100%", "Engenheiro de Dados"]),
        ({"modalidade": "remoto"}, ["Analista de Dados", "Engenheiro de Dados"]),
        ({"nivel": "senior", "modalidade": "remoto"}, ["Engenheiro de Dados"]),
        ({"busca": "ENGENHEIRO"}, ["Engenheiro de Dados"]),
        ({"busca": "globex"}, ["Analista de Dados", "Estágio em TI"]),
        ({"busca": "recife"}, ["Analista de Dados"]),
        ({"busca": "dados", "nivel": "junior"}, ["Analista de Dados"]),
        # % é texto comum na busca, não curinga do LIKE
        ({"busca": "100%"}, ["Dev Python 100%"]),
    ],
)
def test_filtros_de_vagas_sao_combinaveis(vagas, filtros, esperados):
    resposta = client.get("/vagas", params=filtros)

    assert resposta.status_code == 200
    assert titulos(resposta) == esperados
    assert resposta.json()["total"] == len(esperados)


def test_filtro_por_area_combinado_com_nivel(vagas):
    resposta = client.get("/vagas", params={"area_id": vagas["dados"], "nivel": "junior"})

    assert titulos(resposta) == ["Analista de Dados"]


@pytest.mark.parametrize(
    "filtros",
    [
        {"busca": "cobol"},
        {"nivel": "estagio"},
        {"area_id": 9999},
        {"nivel": "senior", "modalidade": "presencial"},
    ],
)
def test_filtro_sem_resultado_devolve_lista_vazia(vagas, filtros):
    resposta = client.get("/vagas", params=filtros)

    assert resposta.status_code == 200
    assert resposta.json() == {"itens": [], "total": 0, "pagina": 1, "por_pagina": 20}


@pytest.mark.parametrize("busca", ["", "   "])
def test_busca_em_branco_nao_filtra(vagas, busca):
    assert client.get("/vagas", params={"busca": busca}).json()["total"] == 4


def test_vagas_com_banco_vazio(banco):
    resposta = client.get("/vagas")

    assert resposta.status_code == 200
    assert resposta.json()["itens"] == []


def test_paginacao_percorre_todas_as_vagas_sem_repetir(vagas):
    paginas = [client.get("/vagas", params={"pagina": n, "por_pagina": 3}) for n in (1, 2)]

    assert [len(p.json()["itens"]) for p in paginas] == [3, 1]
    assert len({v["id"] for p in paginas for v in p.json()["itens"]}) == 4
    assert all(p.json()["total"] == 4 for p in paginas)


def test_pagina_depois_da_ultima_vem_vazia_com_o_total(vagas):
    corpo = client.get("/vagas", params={"pagina": 99}).json()

    assert corpo["itens"] == []
    assert corpo["total"] == 4


def test_total_conta_o_filtro_e_nao_so_a_pagina(vagas):
    corpo = client.get("/vagas", params={"nivel": "senior", "por_pagina": 1}).json()

    assert len(corpo["itens"]) == 1
    assert corpo["total"] == 2


@pytest.mark.parametrize(
    "parametros",
    [
        {"pagina": 0},
        {"por_pagina": 0},
        {"por_pagina": 101},
        {"nivel": "estagiario"},
        {"nivel": ""},
        {"modalidade": "online"},
        {"area_id": "dados"},
    ],
)
def test_parametro_invalido_retorna_422(vagas, parametros):
    assert client.get("/vagas", params=parametros).status_code == 422


def test_detalhe_da_vaga_traz_todos_os_campos(vagas, banco):
    listada = client.get("/vagas", params={"busca": "engenheiro"}).json()["itens"][0]

    resposta = client.get(f"/vagas/{listada['id']}")

    assert resposta.status_code == 200
    vaga = resposta.json()
    assert vaga["titulo"] == "Engenheiro de Dados"
    assert vaga["descricao"] == "Pipelines em Python"
    assert vaga["salario_min"] == 8000.5
    assert vaga["salario_max"] == 12000.0
    assert vaga["empresa"] == {
        "id": vaga["empresa"]["id"],
        "nome": "Acme",
        "site": "https://acme.example",
    }
    assert vaga["area"]["nome"] == "Dados"
    assert vaga["coleta_id"] is None
    assert vaga["coletada_em"] is not None


def test_detalhe_de_vaga_sem_area(vagas):
    listada = client.get("/vagas", params={"busca": "estágio"}).json()["itens"][0]

    assert client.get(f"/vagas/{listada['id']}").json()["area"] is None


def test_vaga_inexistente_retorna_404(vagas):
    resposta = client.get("/vagas/9999")

    assert resposta.status_code == 404
    assert resposta.json() == {"detail": "Vaga não encontrada"}


def test_id_de_vaga_que_nao_e_numero_retorna_422(vagas):
    assert client.get("/vagas/abc").status_code == 422


def test_coletas_vem_da_mais_recente_para_a_mais_antiga(banco):
    banco.add(Coleta(fonte="linkedin", status=StatusColeta.CONCLUIDA, total_vagas=60))
    banco.commit()
    banco.add(Coleta(fonte="linkedin", status=StatusColeta.FALHOU, erro="HTTPError: 429"))
    banco.commit()

    resposta = client.get("/coletas")

    assert resposta.status_code == 200
    recente, antiga = resposta.json()
    assert (recente["status"], recente["erro"], recente["total_vagas"]) == (
        "falhou",
        "HTTPError: 429",
        0,
    )
    assert (antiga["status"], antiga["erro"], antiga["total_vagas"]) == ("concluida", None, 60)
    assert antiga["finalizada_em"] is None
    assert antiga["iniciada_em"] is not None


def test_coletas_com_banco_vazio(banco):
    resposta = client.get("/coletas")

    assert resposta.status_code == 200
    assert resposta.json() == []


def test_endpoints_aparecem_na_documentacao():
    caminhos = client.get("/openapi.json").json()["paths"]

    assert {"/areas", "/vagas", "/vagas/{vaga_id}", "/coletas"} <= set(caminhos)
    assert client.get("/docs").status_code == 200
