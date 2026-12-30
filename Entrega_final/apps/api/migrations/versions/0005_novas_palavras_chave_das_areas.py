"""novas palavras-chave para DevOps e Cloud e Segurança da Informação

Vagas como "Engenheiro Cloud", "Senior Reliability Engineer" e "Analista de Cybersegurança"
eram descartadas como fora de TI. O seed só vale para áreas novas, então esta migração
acrescenta as palavras que faltam nas áreas que já existem, sem mexer no que foi editado
no /admin.

Revision ID: 0005
Revises: 0004
Create Date: 2026-11-17 18:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NOVAS: dict[str, list[str]] = {
    "DevOps e Cloud": ["cloud", "terraform", "reliability engineer", "infrastructure engineer"],
    "Segurança da Informação": [
        "cybersegurança",
        "ciber segurança",
        "cyber segurança",
        "segurança de redes",
        "segurança ofensiva",
        "red team",
        "blue team",
    ],
}

areas = sa.table(
    "areas",
    sa.column("nome", sa.String),
    sa.column("palavras_chave", sa.Text),
)


def _palavras(texto: str | None) -> list[str]:
    return [p.strip() for p in (texto or "").splitlines() if p.strip()]


def upgrade() -> None:
    conexao = op.get_bind()
    for nome, novas in NOVAS.items():
        linha = conexao.execute(
            sa.select(areas.c.palavras_chave).where(areas.c.nome == nome)
        ).first()
        if linha is None:
            continue
        palavras = _palavras(linha.palavras_chave)
        faltando = [p for p in novas if p not in palavras]
        if faltando:
            conexao.execute(
                areas.update()
                .where(areas.c.nome == nome)
                .values(palavras_chave="\n".join(palavras + faltando))
            )


def downgrade() -> None:
    conexao = op.get_bind()
    for nome, novas in NOVAS.items():
        atual = conexao.execute(
            sa.select(areas.c.palavras_chave).where(areas.c.nome == nome)
        ).scalar_one_or_none()
        palavras = [p for p in _palavras(atual) if p not in novas]
        conexao.execute(
            areas.update().where(areas.c.nome == nome).values(palavras_chave="\n".join(palavras))
        )
