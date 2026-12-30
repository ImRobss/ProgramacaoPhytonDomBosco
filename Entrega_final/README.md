# Entrega Final

Projeto final da disciplina de Programação em Python. Monorepo [Nx](https://nx.dev) com:

| Projeto | Pasta | Stack | Porta |
|---------|-------|-------|-------|
| `@entrega-final/client` | [apps/client](apps/client/) | Next.js (App Router) + React + TypeScript | 3000 |
| `@entrega-final/api` | [apps/api](apps/api/) | Python 3.12 + FastAPI, gerenciado com [uv](https://docs.astral.sh/uv/) | 8000 |

## Pré-requisitos

- Node.js 20+ e [pnpm](https://pnpm.io)
- [uv](https://docs.astral.sh/uv/getting-started/installation/), que instala o Python 3.12 e cria o `.venv` da API

## Primeiros passos

```bash
cp apps/api/.env.example apps/api/.env   # configuração da API
pnpm install          # dependências JS
pnpm nx install @entrega-final/api   # dependências Python (uv sync)
pnpm nx run @entrega-final/api:migrate   # cria as tabelas (precisa do Postgres do DATABASE_URL)
pnpm nx seed @entrega-final/api      # carrega as 9 áreas de apps/api/seeds/areas.json
pnpm dev              # sobe client e api juntos
```

O client lê as vagas da API (`API_URL`). A lista carrega 20 por vez de `GET /painel/vagas`, que também filtra, ordena e conta; no navegador ela passa por `/api/vagas`, um rewrite do Next. O cabeçalho usa `GET /painel/resumo`; o detalhe da vaga e a visão geral usam o `GET /painel` completo. Em produção as páginas ficam em cache por 10 minutos e as respostas da API por 5 na CDN, então uma coleta nova demora alguns minutos para aparecer. O `pnpm build` do client também busca na API: a API precisa estar no ar.

> `pnpm nx migrate` (sem `run`) é o comando do próprio Nx para atualizar pacotes e não chama o target da API; use `pnpm nx run @entrega-final/api:migrate`.

## Comandos

| Comando | O que faz |
|---------|-----------|
| `pnpm dev` | roda os dois projetos em modo desenvolvimento |
| `pnpm test` | testes (Jest no client, pytest na API) |
| `pnpm lint` | lint (ESLint no client, Ruff na API) |
| `pnpm build` | build de produção do client |
| `pnpm nx dev @entrega-final/api` | roda só a API |
| `pnpm nx run @entrega-final/api:migrate` | aplica as migrations do Alembic (`alembic upgrade head`) |
| `pnpm nx seed @entrega-final/api` | carrega as áreas no banco (pode rodar mais de uma vez) |
| `uv run python -m app.scraper.exportar ../client/src/data/vagas.json` (em `apps/api`) | busca as vagas no LinkedIn, classifica e baixa a descrição de cada uma para o painel do client |
| `uv run python -m app.scraper.exportar ../client/src/data/vagas.json --so-detalhes` (em `apps/api`) | só completa as descrições que faltam, sem refazer a busca (use depois de um 429) |
| `uv run python -m app.scraper.coletar --area dados --paginas 2` (em `apps/api`) | busca as vagas de uma área no LinkedIn, classifica e salva no banco sem duplicar (sem `--area`, coleta todas); cada execução vira um registro em `coletas` |
| `/admin` (com a API no ar) | painel para editar as palavras-chave das áreas e corrigir a área de uma vaga; o login vem de `ADMIN_USUARIO` e `ADMIN_SENHA` no `.env` de `apps/api` |
| `pnpm nx format @entrega-final/api` | formata o código Python com Ruff |
| `pnpm nx graph` | mostra o grafo de projetos |

## Deploy da API na Vercel

A API está publicada em https://entrega-final-api.vercel.app (o client continua local).

- `apps/api/index.py` é a entrada que a Vercel procura; `apps/api/vercel.json` define a região (`gru1`, São Paulo, perto do banco), o tempo máximo da função e os crons; `apps/api/.vercelignore` deixa `.env`, `.venv` e testes fora do deploy.
- O projeto da Vercel está ligado ao repositório do GitHub com **Root Directory** = `Entrega_final/apps/api` e faz o deploy sozinho a cada push:
  - push na `main` publica em produção;
  - push em qualquer outro branch (ex.: `dev`) gera um deploy de preview.
- `npx vercel@latest deploy` rodado dentro de `apps/api` não funciona mais: com o Root Directory definido, a CLI procura `Entrega_final/apps/api` dentro da pasta atual e falha.
- Os previews não têm as variáveis de ambiente (só Production tem), então sobem sem banco e o `/health` responde `database: offline`. É esperado.

- As variáveis de produção (`DATABASE_URL`, `CORS_ORIGINS`, `ADMIN_USUARIO`, `ADMIN_SENHA`, `ADMIN_SECRET_KEY`, `CRON_SECRET`) ficam no painel da Vercel (`npx vercel@latest env ls`).

### Coleta automática

Um Vercel Cron chama `GET /coletas/executar?area=<slug>` uma vez por dia para cada área, das 6h às 14h (horário de Brasília), uma área por hora. A rota só aceita `Authorization: Bearer <CRON_SECRET>`; sem `CRON_SECRET` configurado ela responde 503. O resultado de cada execução aparece em `GET /coletas` e no `/admin`.

Para disparar na mão (em `apps/api`):

```bash
curl -H "Authorization: Bearer $(grep ^CRON_SECRET= .env | cut -d= -f2)" \
  "https://entrega-final-api.vercel.app/coletas/executar?area=dados"
```

## Estrutura

```
apps/
├── client/          # Next.js
│   ├── src/app/     # rotas (App Router)
│   └── specs/       # testes Jest
└── api/             # FastAPI
    ├── app/main.py  # aplicação e rotas
    ├── app/routers/ # endpoints /areas, /vagas e /coletas
    ├── app/scraper/ # coleta e classificação das vagas do LinkedIn
    ├── app/models.py # tabelas do SQLAlchemy
    ├── migrations/  # migrations do Alembic
    ├── seeds/       # dados iniciais (areas.json)
    ├── tests/       # testes pytest
    ├── index.py     # entrada da Vercel
    ├── vercel.json  # crons e config da função na Vercel
    ├── pyproject.toml
    └── project.json # targets Nx (install, dev, start, migrate, seed, test, lint, format)
```

A API não tem plugin Nx próprio: os targets em `apps/api/project.json` usam `nx:run-commands` para chamar o `uv`. Assim, o Nx orquestra e faz cache dos testes e do lint do Python, como já faz com o client.
