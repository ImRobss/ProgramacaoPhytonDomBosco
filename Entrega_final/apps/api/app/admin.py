import secrets

from fastapi import FastAPI
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request

from app.config import get_settings
from app.database import SessionLocal
from app.models import Area, Coleta, Empresa, Vaga


class LoginPorEnv(AuthenticationBackend):
    """Confere o login com um único usuário e senha definidos na configuração."""

    def __init__(self, usuario: str, senha: str, chave_secreta: str) -> None:
        super().__init__(secret_key=chave_secreta)
        self.usuario = usuario
        self.senha = senha

    async def login(self, request: Request) -> bool:
        # Sem credenciais configuradas, nem um formulário em branco pode entrar
        if not self.usuario or not self.senha:
            return False
        formulario = await request.form()
        usuario_ok = _iguais(formulario.get("username"), self.usuario)
        senha_ok = _iguais(formulario.get("password"), self.senha)
        if not (usuario_ok and senha_ok):
            return False
        request.session["user_id"] = self.usuario
        return True

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        return "user_id" in request.session


def _iguais(recebido: object, esperado: str) -> bool:
    # compare_digest não revela pelo tempo de resposta quantos caracteres estão certos
    return isinstance(recebido, str) and secrets.compare_digest(
        recebido.encode(), esperado.encode()
    )


# As telas só deixam editar o que é preciso corrigir à mão. O resto vem do seed e da coleta:
# os nomes das áreas estão ligados aos termos de busca de scraper/coletar.py e apagar uma
# empresa levaria as vagas dela junto.
class AreaAdmin(ModelView, model=Area):
    name = "Área"
    name_plural = "Áreas"
    icon = "fa-solid fa-layer-group"
    can_create = False
    can_delete = False
    column_list = [Area.id, Area.nome]
    column_details_list = [Area.id, Area.nome, Area.palavras_chave]
    column_searchable_list = [Area.nome]
    column_default_sort = "nome"
    column_labels = {Area.nome: "Nome", Area.palavras_chave: "Palavras-chave"}
    form_columns = [Area.palavras_chave]
    form_widget_args = {"palavras_chave": {"rows": 15}}


class EmpresaAdmin(ModelView, model=Empresa):
    name = "Empresa"
    name_plural = "Empresas"
    icon = "fa-solid fa-building"
    can_create = False
    can_delete = False
    column_list = [Empresa.id, Empresa.nome, Empresa.site]
    column_details_list = [Empresa.id, Empresa.nome, Empresa.site]
    column_searchable_list = [Empresa.nome]
    column_default_sort = "nome"
    column_labels = {Empresa.nome: "Nome"}
    form_columns = [Empresa.nome, Empresa.site]


class VagaAdmin(ModelView, model=Vaga):
    name = "Vaga"
    name_plural = "Vagas"
    icon = "fa-solid fa-briefcase"
    can_create = False
    can_delete = False
    column_list = [Vaga.id, Vaga.titulo, Vaga.empresa, Vaga.area, Vaga.nivel, Vaga.publicada_em]
    column_details_list = [
        Vaga.id,
        Vaga.linkedin_id,
        Vaga.titulo,
        Vaga.empresa,
        Vaga.area,
        Vaga.nivel,
        Vaga.modalidade,
        Vaga.localizacao,
        Vaga.url,
        Vaga.publicada_em,
        Vaga.coletada_em,
        Vaga.coleta,
        Vaga.descricao,
    ]
    column_searchable_list = [Vaga.titulo]
    column_sortable_list = [Vaga.id, Vaga.titulo, Vaga.publicada_em]
    column_default_sort = ("id", True)
    column_labels = {
        Vaga.titulo: "Título",
        Vaga.empresa: "Empresa",
        Vaga.area: "Área",
        Vaga.nivel: "Nível",
        Vaga.publicada_em: "Publicada em",
    }
    form_columns = [Vaga.area]


class ColetaAdmin(ModelView, model=Coleta):
    name = "Coleta"
    name_plural = "Coletas"
    icon = "fa-solid fa-clock-rotate-left"
    can_create = False
    can_edit = False
    can_delete = False
    column_list = [
        Coleta.id,
        Coleta.fonte,
        Coleta.status,
        Coleta.iniciada_em,
        Coleta.finalizada_em,
        Coleta.total_vagas,
    ]
    column_details_list = [*column_list, Coleta.erro]
    column_default_sort = ("id", True)


def criar_admin(
    app: FastAPI,
    session_maker: sessionmaker = SessionLocal,
    autenticacao: AuthenticationBackend | None = None,
) -> Admin:
    if autenticacao is None:
        settings = get_settings()
        autenticacao = LoginPorEnv(
            settings.admin_usuario,
            settings.admin_senha.get_secret_value(),
            settings.admin_secret_key.get_secret_value(),
        )
    admin = Admin(
        app,
        session_maker=session_maker,
        title="Painel de vagas",
        authentication_backend=autenticacao,
    )
    for tela in (AreaAdmin, EmpresaAdmin, VagaAdmin, ColetaAdmin):
        admin.add_view(tela)
    return admin
