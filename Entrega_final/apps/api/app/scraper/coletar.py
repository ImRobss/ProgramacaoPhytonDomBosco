"""Busca vagas no LinkedIn, classifica e salva no banco, registrando a execução em Coleta.

Uso (dentro de apps/api):
    uv run python -m app.scraper.coletar --area dados --paginas 2
        coleta só uma área (o slug vem do nome: "DevOps e Cloud" vira devops-e-cloud)
    uv run python -m app.scraper.coletar
        coleta todas as áreas

Vaga com linkedin_id que já está no banco é ignorada, então rodar de novo não duplica.
"""

import argparse
import re
import sys
import time
from collections.abc import Callable
from datetime import UTC, datetime
from datetime import time as horario

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Area, Coleta, Empresa, StatusColeta, Vaga
from app.scraper.classificador import (
    PALAVRAS_CHAVE_POR_AREA,
    classificar,
    compilar_areas,
    normalizar,
    separar_palavras_chave,
)
from app.scraper.linkedin import buscar_vagas
from app.scraper.parser import VagaLinkedin

FONTE = "linkedin"
LOCAL = "Brazil"
PAUSA_ENTRE_TERMOS = 3.0

# Recall: a busca por relevância devolve quase sempre os mesmos cards, que já estão no banco.
# Por isso cada área passa por etapas, das vagas mais novas para as mais antigas, e só segue
# para a próxima etapa enquanto não juntou META_POR_AREA vagas novas.
# Os valores são o filtro f_TPR do LinkedIn (None = sem filtro de data).
ETAPAS_DE_BUSCA: list[str | None] = ["r86400", "r604800", None]
META_POR_AREA = 15
# A função na Vercel tem 120s; passado este tempo não começa termo novo
PRAZO_SEGUNDOS = 90.0

# O que se digita na busca do LinkedIn para cada área. As palavras-chave do classificador
# não servem direto aqui: termos soltos como "bi", "ui" ou "c#" trazem resultado demais.
# Os nomes são os mesmos de seeds/areas.json.
TERMOS_DE_BUSCA: dict[str, list[str]] = {
    "Backend": ["desenvolvedor backend", "desenvolvedor python", "desenvolvedor java"],
    "Frontend": ["desenvolvedor frontend", "desenvolvedor react"],
    "Full Stack": ["desenvolvedor full stack"],
    "Mobile": ["desenvolvedor mobile", "desenvolvedor flutter"],
    "Dados": ["engenheiro de dados", "cientista de dados", "analista de dados"],
    "DevOps e Cloud": ["devops", "engenheiro de cloud", "sre"],
    "Qualidade (QA)": ["analista de qa", "analista de testes"],
    "Segurança da Informação": ["segurança da informação", "analista de segurança cibernética"],
    "UX/UI Design": ["ux ui designer", "product designer"],
}

BuscarVagas = Callable[..., list[VagaLinkedin]]


def slug(nome: str) -> str:
    """ "Qualidade (QA)" vira "qualidade-qa" e "UX/UI Design" vira "ux-ui-design"."""
    return re.sub(r"[^a-z0-9]+", "-", normalizar(nome)).strip("-")


def coletar(
    session: Session,
    areas: list[Area],
    max_paginas: int = 2,
    local: str = LOCAL,
    buscar: BuscarVagas = buscar_vagas,
    *,
    meta: int = META_POR_AREA,
    etapas: list[str | None] = ETAPAS_DE_BUSCA,
    prazo: float = PRAZO_SEGUNDOS,
) -> Coleta:
    """Busca os termos de cada área, classifica e salva as vagas novas.

    Cada área percorre as etapas de busca (24h, semana, sem filtro) até juntar `meta` vagas
    novas ou acabarem as etapas. Passado o `prazo`, não busca mais nenhum termo.
    Cada área é gravada assim que termina. Se der erro, a área em andamento é descartada,
    a coleta fica como falhou (com o erro) e a exceção sobe para quem chamou.
    """
    coleta = Coleta(fonte=FONTE, status=StatusColeta.EM_ANDAMENTO)
    session.add(coleta)
    session.commit()

    try:
        ids_salvos = set(session.scalars(select(Vaga.linkedin_id)))
        empresas = {empresa.nome: empresa for empresa in session.scalars(select(Empresa))}
        areas_por_nome = {area.nome: area for area in session.scalars(select(Area))}
        padroes = _padroes_das_areas(list(areas_por_nome.values()))

        inicio = time.monotonic()
        primeira_busca = True
        for area in areas:
            novas_da_area = 0
            for periodo in etapas:
                for termo in TERMOS_DE_BUSCA[area.nome]:
                    if novas_da_area >= meta or time.monotonic() - inicio > prazo:
                        break
                    if not primeira_busca:
                        time.sleep(PAUSA_ENTRE_TERMOS)
                    primeira_busca = False

                    for card in buscar(termo, local, max_paginas=max_paginas, periodo=periodo):
                        if card["linkedin_id"] in ids_salvos or not card["empresa"]:
                            continue
                        classificacao = classificar(card["titulo"], card["local"], padroes)
                        # Não é de TI: o LinkedIn devolve de tudo para termos genéricos
                        if classificacao is None:
                            continue

                        empresa = empresas.get(card["empresa"])
                        if empresa is None:
                            empresa = empresas[card["empresa"]] = Empresa(nome=card["empresa"])
                        # O título manda; se ele não disser a área, fica a área que foi buscada
                        area_da_vaga = areas_por_nome.get(classificacao["area"], area)

                        session.add(
                            Vaga(
                                linkedin_id=card["linkedin_id"],
                                titulo=card["titulo"],
                                url=card["link"],
                                localizacao=card["local"],
                                termo=termo,
                                nivel=classificacao["nivel"],
                                modalidade=classificacao["modalidade"],
                                publicada_em=_publicada_em(card),
                                empresa=empresa,
                                area=area_da_vaga,
                                coleta=coleta,
                            )
                        )
                        ids_salvos.add(card["linkedin_id"])
                        coleta.total_vagas += 1
                        novas_da_area += 1
            session.commit()
    except Exception as erro:
        # O rollback recarrega total_vagas com o que já tinha sido gravado
        session.rollback()
        coleta.status = StatusColeta.FALHOU
        coleta.erro = f"{type(erro).__name__}: {erro}"
        raise
    else:
        coleta.status = StatusColeta.CONCLUIDA
    finally:
        coleta.finalizada_em = datetime.now(UTC)
        session.commit()

    return coleta


def _padroes_das_areas(areas: list[Area]) -> dict[str, re.Pattern[str]]:
    # As palavras-chave vêm do banco (editáveis no /admin); a ordem de prioridade fica no código
    prioridade = {nome: i for i, nome in enumerate(PALAVRAS_CHAVE_POR_AREA)}
    ordenadas = sorted(areas, key=lambda area: prioridade.get(area.nome, len(prioridade)))
    return compilar_areas({a.nome: separar_palavras_chave(a.palavras_chave) for a in ordenadas})


def _publicada_em(card: VagaLinkedin) -> datetime | None:
    # O card só traz o dia; a coluna guarda data e hora
    if card["data"] is None:
        return None
    return datetime.combine(card["data"], horario(), tzinfo=UTC)


def escolher_areas(session: Session, slug_da_area: str | None) -> list[Area]:
    """Devolve a área do slug, ou todas as do banco que têm termos de busca."""
    areas = [
        a for a in session.scalars(select(Area).order_by(Area.id)) if a.nome in TERMOS_DE_BUSCA
    ]
    if not areas:
        sys.exit("Nenhuma área no banco; rode o seed antes (pnpm nx seed @entrega-final/api).")
    if slug_da_area is None:
        return areas
    escolhidas = [area for area in areas if slug(area.nome) == slug_da_area]
    if not escolhidas:
        validos = ", ".join(slug(area.nome) for area in areas)
        sys.exit(f"Área '{slug_da_area}' não existe. Use uma destas: {validos}")
    return escolhidas


def main(argumentos: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Coleta vagas do LinkedIn e salva no banco.")
    parser.add_argument("--area", help="slug da área (sem ela, coleta todas)")
    parser.add_argument(
        "--paginas", type=int, default=2, help="páginas por termo em cada etapa (10 vagas cada)"
    )
    parser.add_argument(
        "--meta", type=int, default=META_POR_AREA, help="vagas novas por área antes de parar"
    )
    opcoes = parser.parse_args(argumentos)

    with SessionLocal() as session:
        areas = escolher_areas(session, opcoes.area)
        # Rodando local não tem o limite de tempo da Vercel
        coleta = coletar(
            session, areas, max_paginas=opcoes.paginas, meta=opcoes.meta, prazo=float("inf")
        )
    print(f"Coleta #{coleta.id} {coleta.status}: {coleta.total_vagas} vaga(s) nova(s).")


if __name__ == "__main__":
    main()
