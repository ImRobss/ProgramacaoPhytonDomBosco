from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Empresa, Modalidade, Nivel, Vaga
from app.schemas import PaginaVagas, VagaDetalhe

router = APIRouter(prefix="/vagas", tags=["vagas"])

CARREGAR_RELACOES = (joinedload(Vaga.empresa), joinedload(Vaga.area))


@router.get("")
def listar_vagas(
    db: Annotated[Session, Depends(get_db)],
    area_id: int | None = None,
    nivel: Nivel | None = None,
    modalidade: Modalidade | None = None,
    busca: Annotated[str | None, Query(description="Título, empresa ou localização")] = None,
    pagina: Annotated[int, Query(ge=1)] = 1,
    por_pagina: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginaVagas:
    """Lista as vagas mais recentes primeiro; os filtros informados valem juntos."""
    filtros = []
    if area_id is not None:
        filtros.append(Vaga.area_id == area_id)
    if nivel is not None:
        filtros.append(Vaga.nivel == nivel)
    if modalidade is not None:
        filtros.append(Vaga.modalidade == modalidade)
    if busca and (texto := busca.strip()):
        filtros.append(
            or_(
                Vaga.titulo.icontains(texto, autoescape=True),
                Vaga.localizacao.icontains(texto, autoescape=True),
                Vaga.empresa.has(Empresa.nome.icontains(texto, autoescape=True)),
            )
        )

    total = db.scalar(select(func.count()).select_from(Vaga).where(*filtros))
    # O id desempata vagas do mesmo dia, para a mesma vaga não repetir entre páginas
    vagas = db.scalars(
        select(Vaga)
        .options(*CARREGAR_RELACOES)
        .where(*filtros)
        .order_by(Vaga.publicada_em.desc().nulls_last(), Vaga.id.desc())
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    return PaginaVagas(itens=vagas.all(), total=total, pagina=pagina, por_pagina=por_pagina)


@router.get("/{vaga_id}", responses={404: {"description": "Vaga não encontrada"}})
def detalhar_vaga(vaga_id: int, db: Annotated[Session, Depends(get_db)]) -> VagaDetalhe:
    vaga = db.get(Vaga, vaga_id, options=CARREGAR_RELACOES)
    if vaga is None:
        raise HTTPException(status_code=404, detail="Vaga não encontrada")
    return vaga
