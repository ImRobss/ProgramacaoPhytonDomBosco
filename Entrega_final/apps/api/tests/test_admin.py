import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.admin import LoginPorEnv, criar_admin
from app.database import Base
from app.main import app as app_real
from app.models import Area, Coleta, Empresa, StatusColeta, Vaga

USUARIO = "gestora"
SENHA = "senha-çerta"


@pytest.fixture
def fabrica():
    # StaticPool + check_same_thread=False: o TestClient roda a rota em outra thread
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, class_=Session, expire_on_commit=False)


def cliente_com_login(fabrica, usuario=USUARIO, senha=SENHA) -> TestClient:
    app = FastAPI()
    criar_admin(app, fabrica, LoginPorEnv(usuario, senha, "chave-de-teste"))
    return TestClient(app, follow_redirects=False)


@pytest.fixture
def anonimo(fabrica):
    return cliente_com_login(fabrica)


@pytest.fixture
def logado(anonimo):
    resposta = anonimo.post("/admin/login", data={"username": USUARIO, "password": SENHA})
    assert resposta.status_code == 302
    return anonimo


@pytest.fixture
def dados(fabrica):
    with fabrica() as session:
        dados = Area(nome="Dados", palavras_chave="dados\netl")
        backend = Area(nome="Backend", palavras_chave="python")
        vaga = Vaga(
            linkedin_id="1",
            titulo="Engenheiro de Dados",
            url="https://exemplo.com/vaga/1",
            empresa=Empresa(nome="Acme"),
            area=backend,
        )
        coleta = Coleta(fonte="linkedin", status=StatusColeta.FALHOU, erro="HTTPError: 429")
        session.add_all([dados, backend, vaga, coleta])
        session.commit()
        return {"dados": dados.id, "backend": backend.id, "vaga": vaga.id, "coleta": coleta.id}


def test_admin_da_api_exige_login():
    resposta = TestClient(app_real, follow_redirects=False).get("/admin/area/list")

    assert resposta.status_code == 302
    assert resposta.headers["location"].endswith("/admin/login")


def test_tela_de_login_abre(anonimo):
    resposta = anonimo.get("/admin/login")

    assert resposta.status_code == 200
    assert 'name="password"' in resposta.text


@pytest.mark.parametrize(
    "credenciais",
    [
        {"username": USUARIO, "password": "errada"},
        {"username": "outro", "password": SENHA},
        {"username": "", "password": ""},
        {},
    ],
)
def test_login_errado_nao_entra(anonimo, credenciais):
    assert anonimo.post("/admin/login", data=credenciais).status_code == 400
    assert anonimo.get("/admin/area/list").status_code == 302


@pytest.mark.parametrize("usuario, senha", [("", ""), (USUARIO, ""), ("", SENHA)])
def test_sem_credenciais_configuradas_ninguem_entra(fabrica, usuario, senha):
    cliente = cliente_com_login(fabrica, usuario, senha)

    resposta = cliente.post("/admin/login", data={"username": usuario, "password": senha})

    assert resposta.status_code == 400
    assert cliente.get("/admin/area/list").status_code == 302


def test_logout_encerra_a_sessao(logado):
    logado.get("/admin/logout")

    assert logado.get("/admin/area/list").status_code == 302


@pytest.mark.parametrize("tela", ["area", "empresa", "vaga", "coleta"])
def test_telas_abrem_para_quem_fez_login(logado, dados, tela):
    assert logado.get(f"/admin/{tela}/list").status_code == 200


def test_detalhes_abrem(logado, dados):
    assert "dados" in logado.get(f"/admin/area/details/{dados['dados']}").text
    assert "Engenheiro" in logado.get(f"/admin/vaga/details/{dados['vaga']}").text
    assert "HTTPError: 429" in logado.get(f"/admin/coleta/details/{dados['coleta']}").text


def test_editar_palavras_chave_da_area(logado, dados, fabrica):
    url = f"/admin/area/edit/{dados['dados']}"
    assert "etl" in logado.get(url).text

    resposta = logado.post(url, data={"palavras_chave": "dados\nspark"})

    assert resposta.status_code == 302
    with fabrica() as session:
        area = session.get(Area, dados["dados"])
        assert area.palavras_chave.split() == ["dados", "spark"]
        assert area.nome == "Dados"


def test_limpar_palavras_chave_da_area(logado, dados, fabrica):
    resposta = logado.post(f"/admin/area/edit/{dados['dados']}", data={"palavras_chave": ""})

    assert resposta.status_code == 302
    with fabrica() as session:
        assert session.get(Area, dados["dados"]).palavras_chave == ""


def test_formulario_nao_troca_o_nome_da_area(logado, dados, fabrica):
    logado.post(f"/admin/area/edit/{dados['dados']}", data={"palavras_chave": "x", "nome": "Outro"})

    with fabrica() as session:
        assert session.get(Area, dados["dados"]).nome == "Dados"


def test_corrigir_a_area_da_vaga(logado, dados, fabrica):
    url = f"/admin/vaga/edit/{dados['vaga']}"
    assert logado.get(url).status_code == 200

    resposta = logado.post(url, data={"area": str(dados["dados"])})

    assert resposta.status_code == 302
    with fabrica() as session:
        vaga = session.get(Vaga, dados["vaga"])
        assert vaga.area_id == dados["dados"]
        assert vaga.titulo == "Engenheiro de Dados"


def test_editar_sem_login_nao_altera_nada(anonimo, dados, fabrica):
    resposta = anonimo.post(f"/admin/area/edit/{dados['dados']}", data={"palavras_chave": "x"})

    assert resposta.status_code == 302
    with fabrica() as session:
        assert session.get(Area, dados["dados"]).palavras_chave == "dados\netl"


@pytest.mark.parametrize(
    "metodo, caminho",
    [
        ("get", "/admin/area/create"),
        ("get", "/admin/vaga/create"),
        ("get", "/admin/empresa/create"),
        ("get", "/admin/coleta/create"),
        ("get", "/admin/coleta/edit/1"),
        ("delete", "/admin/area/delete?pks=1"),
        ("delete", "/admin/empresa/delete?pks=1"),
        ("delete", "/admin/vaga/delete?pks=1"),
        ("delete", "/admin/coleta/delete?pks=1"),
    ],
)
def test_acoes_desligadas_sao_recusadas(logado, dados, fabrica, metodo, caminho):
    assert getattr(logado, metodo)(caminho).status_code == 403
    with fabrica() as session:
        assert len(session.scalars(select(Area)).all()) == 2
        assert len(session.scalars(select(Vaga)).all()) == 1
