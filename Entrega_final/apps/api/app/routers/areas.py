from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Area, Vaga
from app.schemas import AreaComTotal

router = APIRouter(prefix="/areas", tags=["áreas"])


@router.get("")
def listar_areas(db: Annotated[Session, Depends(get_db)]) -> list[AreaComTotal]:
    """Lista as áreas em ordem alfabética, incluindo as que estão sem vagas."""
    linhas = db.execute(
        select(Area.id, Area.nome, func.count(Vaga.id).label("total_vagas"))
        .outerjoin(Vaga, Vaga.area_id == Area.id)
        .group_by(Area.id, Area.nome)
        .order_by(Area.nome)
    )
    return [AreaComTotal.model_validate(linha) for linha in linhas]
