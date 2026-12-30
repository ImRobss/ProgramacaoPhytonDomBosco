from app.config import Settings


def test_cors_origins_aceita_lista_separada_por_virgula(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:3000, http://127.0.0.1:3000")

    settings = Settings(_env_file=None)

    assert settings.cors_origins == ["http://localhost:3000", "http://127.0.0.1:3000"]


def test_admin_vem_do_ambiente(monkeypatch):
    monkeypatch.setenv("ADMIN_USUARIO", "gestora")
    monkeypatch.setenv("ADMIN_SENHA", "segredo")
    monkeypatch.setenv("ADMIN_SECRET_KEY", "chave")

    settings = Settings(_env_file=None)

    assert settings.admin_usuario == "gestora"
    assert settings.admin_senha.get_secret_value() == "segredo"
    assert settings.admin_secret_key.get_secret_value() == "chave"
    assert "segredo" not in repr(settings)


def test_admin_sem_configuracao_nao_tem_senha_padrao(monkeypatch):
    for nome in ("ADMIN_USUARIO", "ADMIN_SENHA", "ADMIN_SECRET_KEY"):
        monkeypatch.delenv(nome, raising=False)

    settings = Settings(_env_file=None)

    assert settings.admin_usuario == ""
    assert settings.admin_senha.get_secret_value() == ""
    assert settings.admin_secret_key.get_secret_value() != ""
