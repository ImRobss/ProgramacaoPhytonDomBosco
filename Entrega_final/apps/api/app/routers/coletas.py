import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import Area, Coleta
from app.schemas import ColetaResumo
from app.scraper import coletar as coletor

router = APIRouter(prefix="/coletas", tags=["coletas"])


@router.get("")
def listar_coletas(db: Annotated[Session, Depends(get_db)]) -> list[ColetaResumo]:
    """Lista as execuções da coleta, da mais recente para a mais antiga."""
    return db.scalars(select(Coleta).order_by(Coleta.id.desc())).all()


def exigir_cron_secret(authorization: Annotated[str | None, Header()] = None) -> None:
    """Só deixa passar quem manda "Authorization: Bearer <CRON_SECRET>" (o Vercel Cron manda)."""
    segredo = get_settings().cron_secret.get_secret_value()
    if not segredo:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "CRON_SECRET não configurado")
    if not authorization or not secrets.compare_digest(
        authorization.encode(), f"Bearer {segredo}".encode()
    ):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Não autorizado")


# GET porque é o método que o Vercel Cron usa
@router.get("/executar", dependencies=[Depends(exigir_cron_secret)])
def executar_coleta(
    db: Annotated[Session, Depends(get_db)],
    area: Annotated[str | None, Query(description="slug da área; sem ela, coleta todas")] = None,
    paginas: Annotated[int, Query(ge=1, le=5, description="páginas por termo em cada etapa")] = 2,
    meta: Annotated[
        int, Query(ge=1, le=100, description="vagas novas por área antes de parar o recall")
    ] = coletor.META_POR_AREA,
) -> ColetaResumo:
    """Busca vagas no LinkedIn, classifica e salva as novas, registrando a execução."""
    areas = [
        a for a in db.scalars(select(Area).order_by(Area.id)) if a.nome in coletor.TERMOS_DE_BUSCA
    ]
    if area is not None:
        areas = [a for a in areas if coletor.slug(a.nome) == area]
    if not areas:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Nenhuma área para coletar: {area}")

    try:
        return coletor.coletar(db, areas, max_paginas=paginas, meta=meta)
    except Exception as erro:
        # A coleta já ficou registrada como falhou, com o erro
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, f"A coleta falhou: {erro}") from erro
