import html
import unicodedata
from collections import Counter
from datetime import UTC, date, datetime, time, timedelta
from enum import StrEnum
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session, defer, joinedload

from app.database import get_db
from app.models import Area, Coleta, Empresa, Modalidade, Nivel, StatusColeta, Vaga
from app.schemas import (
    ContagensPainel,
    DetalhePainel,
    PaginaPainel,
    ResumoPainel,
    RetratoPainel,
    VagaPainel,
)
from app.scraper.coletar import LOCAL, TERMOS_DE_BUSCA

router = APIRouter(prefix="/painel", tags=["painel"])

# Ordem dos termos no filtro do painel: a mesma em que a coleta busca
ORDEM_DOS_TERMOS = [termo for termos in TERMOS_DE_BUSCA.values() for termo in termos]


# Só a CDN da Vercel guarda a resposta (5 min); o navegador não, e respostas de erro também não
CACHE_NA_CDN = "max-age=300"


@router.get("")
def retrato_do_painel(db: Annotated[Session, Depends(get_db)], response: Response) -> RetratoPainel:
    """Todas as vagas do banco no formato que o painel do client usa."""
    response.headers["Vercel-CDN-Cache-Control"] = CACHE_NA_CDN
    vagas = db.scalars(
        select(Vaga)
        .options(joinedload(Vaga.empresa), joinedload(Vaga.area))
        .order_by(Vaga.publicada_em.desc().nulls_last(), Vaga.id.desc())
    ).all()
    return RetratoPainel(
        gerado_em=_gerado_em(db),
        local=LOCAL,
        termos=_termos_em_ordem({vaga.termo for vaga in vagas if vaga.termo}),
        areas=_nomes_das_areas(db),
        vagas=[_vaga_do_painel(vaga, _detalhe(vaga.descricao)) for vaga in vagas],
    )


@router.get("/resumo")
def resumo_do_painel(db: Annotated[Session, Depends(get_db)], response: Response) -> ResumoPainel:
    """Data da coleta, total e opções dos filtros, sem trazer as vagas."""
    response.headers["Vercel-CDN-Cache-Control"] = CACHE_NA_CDN
    total, minima, maxima = db.execute(
        select(func.count(Vaga.id), func.min(Vaga.publicada_em), func.max(Vaga.publicada_em))
    ).one()
    termos = db.scalars(select(Vaga.termo).where(Vaga.termo.is_not(None)).distinct())
    return ResumoPainel(
        gerado_em=_gerado_em(db),
        local=LOCAL,
        total_vagas=total,
        termos=_termos_em_ordem({termo for termo in termos if termo}),
        areas=_nomes_das_areas(db),
        data_minima=minima.date() if minima else None,
        data_maxima=maxima.date() if maxima else None,
    )


class Ordem(StrEnum):
    RECENTES = "recentes"
    ANTIGAS = "antigas"
    TITULO = "titulo"


# Valor do filtro de área para as vagas de TI sem área definida (o mesmo do client)
AREA_NAO_ESPECIFICADA = "nao-especificada"


@router.get("/vagas")
def listar_vagas_do_painel(
    db: Annotated[Session, Depends(get_db)],
    response: Response,
    busca: Annotated[str, Query(description="Título, empresa ou local, sem ligar p/ acento")] = "",
    na_descricao: Annotated[bool, Query(alias="naDescricao")] = False,
    area: Annotated[str | None, Query(description='nome da área ou "nao-especificada"')] = None,
    nivel: Nivel | None = None,
    modalidade: Modalidade | None = None,
    termo: str | None = None,
    de: Annotated[date | None, Query(description="publicada a partir deste dia")] = None,
    ate: Annotated[date | None, Query(description="publicada até este dia, inclusive")] = None,
    ordem: Ordem = Ordem.RECENTES,
    pagina: Annotated[int, Query(ge=1)] = 1,
    por_pagina: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginaPainel:
    """Uma página da lista de vagas. Os parâmetros são os mesmos da URL da lista no client."""
    response.headers["Vercel-CDN-Cache-Control"] = CACHE_NA_CDN

    # Por nome, para a contagem de cada filtro poder ignorar só ele mesmo
    filtros: dict[str, list[ColumnElement[bool]]] = {}
    if area == AREA_NAO_ESPECIFICADA:
        filtros["area"] = [Vaga.area_id.is_(None)]
    elif area:
        filtros["area"] = [Area.nome == area]
    if nivel:
        filtros["nivel"] = [Vaga.nivel == nivel]
    if modalidade:
        filtros["modalidade"] = [Vaga.modalidade == modalidade]
    if termo:
        filtros["termo"] = [Vaga.termo == termo]
    if de:
        filtros["dias"] = [Vaga.publicada_em >= _inicio_do_dia(de)]
    if ate and ate < date.max:
        fim = _inicio_do_dia(ate + timedelta(days=1))
        filtros["dias"] = [*filtros.get("dias", []), Vaga.publicada_em < fim]
    if texto := _sem_acentos(busca.strip()):
        campos = Vaga.titulo + " " + Empresa.nome + " " + func.coalesce(Vaga.localizacao, "")
        if na_descricao:
            campos = campos + " " + func.coalesce(Vaga.descricao, "")
        filtros["busca"] = [_sql_sem_acentos(campos).contains(texto, autoescape=True)]

    def filtrar(consulta, ignorar: str | None = None):
        condicoes = [c for nome, cs in filtros.items() if nome != ignorar for c in cs]
        return consulta.join(Vaga.empresa).outerjoin(Vaga.area).where(*condicoes)

    def contar(coluna, nome: str) -> list[tuple]:
        consulta = select(coluna, func.count()).select_from(Vaga)
        return db.execute(filtrar(consulta, ignorar=nome).group_by(coluna)).all()

    contagens = None
    if pagina == 1:
        dias: Counter[date] = Counter()
        for publicada_em, total_do_dia in contar(Vaga.publicada_em, "dias"):
            if publicada_em:
                dias[publicada_em.date()] += total_do_dia
        contagens = ContagensPainel(
            area={nome or "": n for nome, n in contar(Area.nome, "area")},
            nivel={valor or "": n for valor, n in contar(Vaga.nivel, "nivel")},
            modalidade={valor or "": n for valor, n in contar(Vaga.modalidade, "modalidade")},
            termo={valor or "": n for valor, n in contar(Vaga.termo, "termo")},
            dias=dias,
        )

    # O id desempata, para a mesma vaga não repetir entre páginas
    ordenacao = {
        Ordem.RECENTES: Vaga.publicada_em.desc().nulls_last(),
        Ordem.ANTIGAS: Vaga.publicada_em.asc().nulls_last(),
        Ordem.TITULO: _sql_sem_acentos(Vaga.titulo),
    }[ordem]
    vagas = db.scalars(
        filtrar(select(Vaga))
        .options(joinedload(Vaga.empresa), joinedload(Vaga.area), defer(Vaga.descricao))
        .order_by(ordenacao, Vaga.id.desc())
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    return PaginaPainel(
        # A lista não mostra a descrição; ela só pesaria na resposta
        vagas=[_vaga_do_painel(vaga, detalhe=None) for vaga in vagas],
        total=db.scalar(filtrar(select(func.count()).select_from(Vaga))),
        pagina=pagina,
        por_pagina=por_pagina,
        contagens=contagens,
    )


def _inicio_do_dia(dia: date) -> datetime:
    # O scraper grava a data de publicação como meia-noite em UTC
    return datetime.combine(dia, time.min, tzinfo=UTC)


COM_ACENTO = "áàâãäåéèêëíìîïóòôõöúùûüçñýÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑÝ"
SEM_ACENTO = "aaaaaaeeeeiiiiooooouuuucnyAAAAAAEEEEIIIIOOOOOUUUUCNY"
# Acentos soltos (texto em NFD): sem par em SEM_ACENTO, o translate do Postgres os apaga
ACENTOS_SOLTOS = "\u0300\u0301\u0302\u0303\u0308\u0327"


def _sem_acentos(texto: str) -> str:
    decomposto = unicodedata.normalize("NFD", texto)
    return "".join(c for c in decomposto if not unicodedata.combining(c)).lower()


def _sql_sem_acentos(coluna) -> ColumnElement[str]:
    """O mesmo que _sem_acentos, no banco e sem precisar da extensão unaccent."""
    return func.lower(func.translate(coluna, COM_ACENTO + ACENTOS_SOLTOS, SEM_ACENTO))


def _gerado_em(db: Session) -> datetime | None:
    return db.scalar(
        select(func.max(Coleta.finalizada_em)).where(Coleta.status == StatusColeta.CONCLUIDA)
    )


def _nomes_das_areas(db: Session) -> list[str]:
    return list(db.scalars(select(Area.nome).order_by(Area.id)))


def _termos_em_ordem(usados: set[str]) -> list[str]:
    termos = [t for t in ORDEM_DOS_TERMOS if t in usados]
    return termos + sorted(usados - set(termos))


def _vaga_do_painel(vaga: Vaga, detalhe: DetalhePainel | None) -> VagaPainel:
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
        detalhe=detalhe,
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
