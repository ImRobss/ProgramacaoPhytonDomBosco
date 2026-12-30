import html
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Area, Coleta, StatusColeta, Vaga
from app.schemas import DetalhePainel, RetratoPainel, VagaPainel
from app.scraper.coletar import LOCAL, TERMOS_DE_BUSCA

router = APIRouter(prefix="/painel", tags=["painel"])

# Ordem dos termos no filtro do painel: a mesma em que a coleta busca
ORDEM_DOS_TERMOS = [termo for termos in TERMOS_DE_BUSCA.values() for termo in termos]


# Só a CDN da Vercel guarda a resposta (5 min); o navegador não, e respostas de erro também não
CACHE_NA_CDN = "max-age=300"


@router.get("")
def retrato_do_painel(
    db: Annotated[Session, Depends(get_db)], response: Response
) -> RetratoPainel:
    """Todas as vagas do banco no formato que o painel do client usa."""
    response.headers["Vercel-CDN-Cache-Control"] = CACHE_NA_CDN
    vagas = db.scalars(
        select(Vaga)
        .options(joinedload(Vaga.empresa), joinedload(Vaga.area))
        .order_by(Vaga.publicada_em.desc().nulls_last(), Vaga.id.desc())
    ).all()
    gerado_em = db.scalar(
        select(func.max(Coleta.finalizada_em)).where(Coleta.status == StatusColeta.CONCLUIDA)
    )
    termos_usados = {vaga.termo for vaga in vagas if vaga.termo}
    termos = [t for t in ORDEM_DOS_TERMOS if t in termos_usados]
    termos += sorted(termos_usados - set(termos))

    return RetratoPainel(
        gerado_em=gerado_em,
        local=LOCAL,
        termos=termos,
        areas=list(db.scalars(select(Area.nome).order_by(Area.id))),
        vagas=[_vaga_do_painel(vaga) for vaga in vagas],
    )


def _vaga_do_painel(vaga: Vaga) -> VagaPainel:
    return VagaPainel(
        linkedin_id=vaga.linkedin_id,
        titulo=vaga.titulo,
        empresa=vaga.empresa.nome,
        local=vaga.localizacao,
        data=vaga.publicada_em.date() if vaga.publicada_em else None,
        link=vaga.url,
        termo=vaga.termo,
        # A coleta só grava o que o classificador reconheceu como TI
        ti=True,
        area=vaga.area.nome if vaga.area else None,
        nivel=vaga.nivel,
        modalidade=vaga.modalidade,
        detalhe=_detalhe(vaga.descricao),
    )


def _detalhe(descricao: str | None) -> DetalhePainel | None:
    if not descricao or not descricao.strip():
        return None
    # A descrição é texto puro: vira parágrafos escapados, sem HTML vindo do banco
    paragrafos = [p.strip() for p in descricao.split("\n\n") if p.strip()]
    descricao_html = "".join(
        f"<p>{html.escape(p).replace(chr(10), '<br>')}</p>" for p in paragrafos
    )
    return DetalhePainel(
        descricao_html=descricao_html,
        descricao_texto=descricao.strip(),
        criterios=[],
        candidatos=None,
        publicada_ha=None,
    )
