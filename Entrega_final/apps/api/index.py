"""Entrada da API na Vercel, que procura um objeto `app` neste arquivo."""

from app.main import app

__all__ = ["app"]
