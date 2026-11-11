"""adiciona palavras_chave em areas

Revision ID: 0003
Revises: 0002
Create Date: 2026-11-05 10:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Cópia das palavras-chave da época, para a migration não mudar quando o código mudar
PALAVRAS_CHAVE = {
    "Qualidade (QA)": "qa\n"
    "quality assurance\n"
    "quality analyst\n"
    "quality engineer\n"
    "qualidade de software\n"
    "teste\n"
    "testes\n"
    "tester\n"
    "testing",
    "Segurança da Informação": "segurança da informação\n"
    "segurança cibernética\n"
    "cibersegurança\n"
    "cyber\n"
    "cybersecurity\n"
    "security\n"
    "infosec\n"
    "soc\n"
    "pentest",
    "UX/UI Design": "ux\nui\nui/ux\nux/ui\nproduct designer\nuser experience",
    "Dados": "dados\n"
    "data\n"
    "bi\n"
    "business intelligence\n"
    "analytics\n"
    "databricks\n"
    "machine learning\n"
    "data scientist\n"
    "cientista de dados\n"
    "etl",
    "DevOps e Cloud": "devops\n"
    "sre\n"
    "site reliability\n"
    "cloud engineer\n"
    "engenheiro de cloud\n"
    "platform engineer\n"
    "infraestrutura\n"
    "kubernetes",
    "Full Stack": "full stack\nfullstack",
    "Mobile": "mobile\nandroid\nios\nflutter\nreact native\nkotlin\nswift",
    "Frontend": "front end\nfrontend\nreact\nangular\nvue\njavascript\ntypescript",
    "Backend": "back end\n"
    "backend\n"
    "python\n"
    "java\n"
    "node\n"
    "node.js\n"
    "c#\n"
    ".net\n"
    "php\n"
    "golang\n"
    "ruby\n"
    "django\n"
    "spring\n"
    "engenheiro de software\n"
    "engenheira de software\n"
    "engenheiro(a) de software\n"
    "engenharia de software\n"
    "software engineer\n"
    "software engineering\n"
    "software developer\n"
    "software development\n"
    "desenvolvimento de software\n"
    "desenvolvedor de software\n"
    "desenvolvedora de software\n"
    "desenvolvedor(a) de software\n"
    "programador",
}


def upgrade() -> None:
    op.add_column(
        "areas", sa.Column("palavras_chave", sa.Text(), server_default="", nullable=False)
    )
    areas = sa.table("areas", sa.column("nome", sa.String), sa.column("palavras_chave", sa.Text))
    for nome, palavras in PALAVRAS_CHAVE.items():
        op.execute(areas.update().where(areas.c.nome == nome).values(palavras_chave=palavras))


def downgrade() -> None:
    op.drop_column("areas", "palavras_chave")
