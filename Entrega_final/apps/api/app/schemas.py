from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from app.models import Modalidade, Nivel, StatusColeta


class Schema(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class AreaResumo(Schema):
    id: int
    nome: str


class AreaComTotal(AreaResumo):
    total_vagas: int


class EmpresaResumo(Schema):
    id: int
    nome: str
    site: str | None


class VagaResumo(Schema):
    id: int
    linkedin_id: str
    titulo: str
    url: str
    localizacao: str | None
    nivel: Nivel | None
    modalidade: Modalidade | None
    publicada_em: datetime | None
    empresa: EmpresaResumo
    area: AreaResumo | None


class VagaDetalhe(VagaResumo):
    descricao: str | None
    # float porque Decimal sairia como texto no JSON
    salario_min: float | None
    salario_max: float | None
    coletada_em: datetime
    coleta_id: int | None


class PaginaVagas(Schema):
    itens: list[VagaResumo]
    total: int
    pagina: int
    por_pagina: int


class ColetaResumo(Schema):
    id: int
    fonte: str
    status: StatusColeta
    iniciada_em: datetime
    finalizada_em: datetime | None
    total_vagas: int
    erro: str | None


# Formato do painel do client (apps/client/src/lib/vagas.ts), o mesmo do antigo vagas.json


class DetalhePainel(BaseModel):
    descricao_html: str
    descricao_texto: str
    criterios: list[dict[str, str]]
    candidatos: str | None
    publicada_ha: str | None


class VagaPainel(BaseModel):
    linkedin_id: str
    titulo: str
    empresa: str | None
    local: str | None
    data: date | None
    link: str
    termo: str | None
    ti: bool
    area: str | None
    nivel: Nivel | None
    modalidade: Modalidade | None
    detalhe: DetalhePainel | None


class ResumoPainel(BaseModel):
    """O que o cabeçalho e os filtros do painel precisam, sem as vagas."""

    gerado_em: datetime | None
    local: str
    total_vagas: int
    termos: list[str]
    areas: list[str]
    data_minima: date | None
    data_maxima: date | None


class ContagensPainel(BaseModel):
    """Vagas por opção de cada filtro, com os outros filtros aplicados. "" = sem valor."""

    area: dict[str, int]
    nivel: dict[str, int]
    modalidade: dict[str, int]
    termo: dict[str, int]
    dias: dict[date, int]


class PaginaPainel(BaseModel):
    vagas: list[VagaPainel]
    total: int
    pagina: int
    por_pagina: int
    # Só na primeira página: as contagens não mudam ao carregar mais vagas
    contagens: ContagensPainel | None


class RetratoPainel(BaseModel):
    gerado_em: datetime | None
    local: str
    termos: list[str]
    areas: list[str]
    vagas: list[VagaPainel]
