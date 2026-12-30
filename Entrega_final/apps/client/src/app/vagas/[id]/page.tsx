import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BotaoVoltar } from '../../../components/admin/BotaoVoltar';
import {
  IconeCalendario,
  IconeCodigo,
  IconeEtiqueta,
  IconeExterno,
  IconeLocal,
  IconePessoas,
  IconeSeta,
  IconeBusca,
} from '../../../components/admin/icones';
import { TextoExpansivel } from '../../../components/admin/TextoExpansivel';
import {
  BOTAO_PRIMARIO,
  CARTAO,
  EtiquetasDaVaga,
  FOCO,
  Monograma,
  nomeModalidade,
  nomeNivel,
  TituloSecao,
} from '../../../components/admin/ui';
import { carregarRetrato } from '../../../lib/dados';
import { buscarVaga, formatarData, type Vaga } from '../../../lib/vagas';

// Nenhuma vaga é gerada no build: cada página é criada no primeiro acesso e fica em cache
export function generateStaticParams() {
  return [];
}

// Descartadas e ids desconhecidos dão 404; as descartadas aparecem só na visão geral
async function carregarVagasDeTi() {
  const retrato = await carregarRetrato();
  return {
    retrato,
    vagasDeTi: retrato.vagas.filter((vaga) => vaga.ti),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { vagasDeTi } = await carregarVagasDeTi();
  const vaga = buscarVaga(vagasDeTi, (await params).id);
  return { title: vaga ? `${vaga.titulo} · Admin` : 'Vaga não encontrada' };
}

export default async function PaginaVaga({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { retrato, vagasDeTi } = await carregarVagasDeTi();
  const vaga = buscarVaga(vagasDeTi, (await params).id);
  if (!vaga) notFound();

  const parecidas = vagasDeTi
    .filter(
      (outra) =>
        outra.linkedin_id !== vaga.linkedin_id && outra.area === vaga.area,
    )
    .slice(0, 6);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 sm:gap-6">
      <BotaoVoltar />

      <Cabecalho vaga={vaga} />

      <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* No celular a ordem é descrição → informações → dados técnicos; no desktop as
            informações viram uma coluna lateral que ocupa as duas linhas */}
        <div className="min-w-0 lg:col-start-1">
          <SobreAVaga vaga={vaga} />
        </div>

        <aside className="flex flex-col gap-5 sm:gap-6 md:grid md:grid-cols-2 md:items-start lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:flex lg:items-stretch">
          <InformacoesLinkedin vaga={vaga} />
          <section className={`${CARTAO} p-5`}>
            <TituloSecao
              titulo="Classificação"
              descricao="Calculada a partir do título e do local."
              icone={<IconeEtiqueta className="size-4" />}
            />
            <dl className="mt-4">
              <Campo rotulo="Área" lateral>
                {vaga.area ?? (
                  <span className="text-zinc-500 dark:text-zinc-400">
                    Não especificada (é de TI, mas o título não diz a área)
                  </span>
                )}
              </Campo>
              <Campo rotulo="Nível" lateral>
                {nomeNivel(vaga) ?? <NaoIdentificado />}
              </Campo>
              <Campo rotulo="Modalidade" lateral>
                {nomeModalidade(vaga) ?? <NaoIdentificado />}
              </Campo>
            </dl>
          </section>

          <section
            className={`${CARTAO} p-5 ${vaga.detalhe ? 'md:col-span-2 lg:col-span-1' : ''}`}
          >
            <TituloSecao
              titulo="Coleta"
              descricao="Como esta vaga chegou até aqui."
              icone={<IconeBusca className="size-4" />}
            />
            <dl className="mt-4">
              <Campo rotulo="Termo de busca" lateral>
                {vaga.termo ? (
                  <Link
                    href={`/?termo=${encodeURIComponent(vaga.termo)}`}
                    className={`rounded-sm font-medium text-blue-600 hover:underline dark:text-blue-400 ${FOCO}`}
                  >
                    “{vaga.termo}”
                  </Link>
                ) : (
                  <span className="text-zinc-400 dark:text-zinc-500">
                    Não registrado (coletada antes de a API guardar o termo)
                  </span>
                )}
              </Campo>
              <Campo rotulo="Local da busca" lateral>
                {retrato.local}
              </Campo>
              <Campo rotulo="ID no LinkedIn" lateral>
                <code className="font-mono text-sm">{vaga.linkedin_id}</code>
              </Campo>
            </dl>
          </section>
        </aside>

        <div className="min-w-0 lg:col-start-1">
          <DadosDoScraper vaga={vaga} />
        </div>
      </div>

      {parecidas.length > 0 && (
        <section aria-labelledby="parecidas" className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <h2 id="parecidas" className="text-lg font-semibold tracking-tight">
              {vaga.area
                ? `Outras vagas de ${vaga.area}`
                : 'Outras vagas de TI sem área definida'}
            </h2>
            {vaga.area && (
              <Link
                href={`/?area=${encodeURIComponent(vaga.area)}`}
                className={`shrink-0 rounded-sm text-sm font-medium text-blue-600 hover:underline dark:text-blue-400 ${FOCO}`}
              >
                Ver todas
              </Link>
            )}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {parecidas.map((outra) => (
              <ItemParecida key={outra.linkedin_id} vaga={outra} />
            ))}
          </ul>
        </section>
      )}

      {/* Celular: o botão principal fica sempre à mão, logo acima do menu */}
      <div className="h-16 sm:hidden" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur-lg sm:hidden dark:border-zinc-800 dark:bg-zinc-950/90">
        <a
          href={vaga.link}
          target="_blank"
          rel="noreferrer"
          className={`${BOTAO_PRIMARIO} w-full`}
        >
          Abrir no LinkedIn
          <IconeExterno className="size-4" />
        </a>
      </div>
    </div>
  );
}

function Cabecalho({ vaga }: { vaga: Vaga }) {
  const detalhe = vaga.detalhe;

  return (
    <header className={`${CARTAO} relative overflow-hidden`}>
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-blue-50 to-transparent dark:from-blue-500/10"
      />
      <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:gap-6 sm:p-8">
        <Monograma nome={vaga.empresa ?? vaga.titulo} grande />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            <EtiquetasDaVaga vaga={vaga} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              {vaga.titulo}
            </h1>
            {vaga.empresa && (
              <p className="mt-1 text-base font-medium text-zinc-700 dark:text-zinc-300">
                {vaga.empresa}
              </p>
            )}
          </div>
          <ul className="flex flex-col gap-2 text-sm text-zinc-600 sm:flex-row sm:flex-wrap sm:gap-x-5 dark:text-zinc-400">
            {vaga.local && (
              <li className="flex items-center gap-2">
                <IconeLocal className="size-4 shrink-0 text-zinc-400" />
                {vaga.local}
              </li>
            )}
            {vaga.data && (
              <li className="flex items-center gap-2">
                <IconeCalendario className="size-4 shrink-0 text-zinc-400" />
                <span>
                  Publicada em {formatarData(vaga.data)}
                  {detalhe?.publicada_ha &&
                    ` (${detalhe.publicada_ha.toLowerCase()})`}
                </span>
              </li>
            )}
            {detalhe?.candidatos && (
              <li className="flex items-center gap-2">
                <IconePessoas className="size-4 shrink-0 text-zinc-400" />
                {detalhe.candidatos}
              </li>
            )}
          </ul>
        </div>
        <div className="hidden shrink-0 sm:block">
          <a
            href={vaga.link}
            target="_blank"
            rel="noreferrer"
            className={BOTAO_PRIMARIO}
          >
            Abrir no LinkedIn
            <IconeExterno className="size-4" />
          </a>
        </div>
      </div>
    </header>
  );
}

function SobreAVaga({ vaga }: { vaga: Vaga }) {
  return (
    <section className={`${CARTAO} p-5 sm:p-8`}>
      <h2 className="text-lg font-semibold tracking-tight">Sobre a vaga</h2>
      {vaga.detalhe ? (
        <div className="mt-4">
          <TextoExpansivel>
            <div
              className="text-[0.9375rem] leading-7 text-pretty break-words text-zinc-700 dark:text-zinc-300 [&_li]:my-1.5 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-3 [&_strong]:font-semibold [&_strong]:text-zinc-900 dark:[&_strong]:text-zinc-100 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:marker:text-zinc-400"
              // O scraper já limpou este HTML: só tags de texto e listas, sem nenhum atributo
              // (veja limpar_descricao em apps/api/app/scraper/parser.py)
              dangerouslySetInnerHTML={{ __html: vaga.detalhe.descricao_html }}
            />
          </TextoExpansivel>
        </div>
      ) : (
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          A coleta guarda só os dados do card da busca, sem a descrição. Use o
          botão “Abrir no LinkedIn” para ler o texto completo.
        </p>
      )}
    </section>
  );
}

function InformacoesLinkedin({ vaga }: { vaga: Vaga }) {
  const detalhe = vaga.detalhe;
  if (!detalhe) return null;

  return (
    <section className={`${CARTAO} p-5`}>
      <TituloSecao
        titulo="Informações do LinkedIn"
        icone={<IconeExterno className="size-4" />}
      />
      {detalhe.criterios.length > 0 || detalhe.candidatos ? (
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-1">
          {detalhe.criterios.map((criterio) => (
            <div key={criterio.nome} className="min-w-0">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                {criterio.nome}
              </dt>
              <dd className="mt-0.5 text-sm font-medium break-words">
                {criterio.valor}
              </dd>
            </div>
          ))}
          {detalhe.candidatos && (
            <div className="min-w-0">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                Candidaturas
              </dt>
              <dd className="mt-0.5 text-sm font-medium">
                {detalhe.candidatos}
              </dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
          O LinkedIn não informou critérios para esta vaga.
        </p>
      )}
    </section>
  );
}

function DadosDoScraper({ vaga }: { vaga: Vaga }) {
  return (
    <section className={`${CARTAO} p-5 sm:p-6`}>
      <TituloSecao
        titulo="Dados do scraper"
        descricao="Os campos exatamente como o parser extraiu do HTML do LinkedIn."
        icone={<IconeCodigo className="size-4" />}
      />
      <dl className="mt-4">
        <Campo rotulo="linkedin_id" mono>
          {vaga.linkedin_id}
        </Campo>
        <Campo rotulo="titulo" mono>
          {vaga.titulo}
        </Campo>
        <Campo rotulo="empresa" mono>
          {vaga.empresa ?? <Vazio />}
        </Campo>
        <Campo rotulo="local" mono>
          {vaga.local ?? <Vazio />}
        </Campo>
        <Campo rotulo="data" mono>
          {vaga.data ?? <Vazio />}
        </Campo>
        <Campo rotulo="link" mono>
          <a
            href={vaga.link}
            target="_blank"
            rel="noreferrer"
            className={`rounded-sm break-all text-blue-600 hover:underline dark:text-blue-400 ${FOCO}`}
          >
            {decodeURI(vaga.link)}
          </a>
        </Campo>
        {vaga.detalhe && (
          <>
            <Campo rotulo="detalhe.candidatos" mono>
              {vaga.detalhe.candidatos ?? <Vazio />}
            </Campo>
            <Campo rotulo="detalhe.publicada_ha" mono>
              {vaga.detalhe.publicada_ha ?? <Vazio />}
            </Campo>
            <Campo rotulo="detalhe.criterios" mono>
              {vaga.detalhe.criterios.length} critério(s)
            </Campo>
            <Campo rotulo="detalhe.descricao" mono>
              {vaga.detalhe.descricao_texto.length.toLocaleString('pt-BR')}{' '}
              caracteres
            </Campo>
          </>
        )}
      </dl>

      <details className="group mt-4 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium select-none hover:bg-zinc-50 dark:hover:bg-zinc-800/50 [&::-webkit-details-marker]:hidden">
          Ver JSON completo
          <IconeSeta className="size-4 text-zinc-400 transition-transform group-open:rotate-90" />
        </summary>
        <pre className="max-h-[32rem] overflow-auto border-t border-zinc-200 bg-zinc-50 p-4 font-mono text-xs leading-relaxed dark:border-zinc-800 dark:bg-zinc-950">
          {JSON.stringify(vaga, null, 2)}
        </pre>
      </details>
    </section>
  );
}

function Campo({
  rotulo,
  mono = false,
  lateral = false,
  children,
}: {
  rotulo: string;
  mono?: boolean;
  /** Nos cartões da coluna lateral, que ficam estreitos do tablet em diante */
  lateral?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`grid gap-0.5 border-t border-zinc-100 py-2.5 first:border-t-0 first:pt-0 dark:border-zinc-800 ${
        lateral
          ? 'sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4 md:grid-cols-1 md:gap-0.5'
          : 'sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4'
      }`}
    >
      <dt
        className={`text-zinc-500 dark:text-zinc-400 ${mono ? 'font-mono text-xs sm:pt-0.5' : 'text-sm'}`}
      >
        {rotulo}
      </dt>
      <dd className="min-w-0 text-sm break-words">{children}</dd>
    </div>
  );
}

function NaoIdentificado() {
  return (
    <span className="text-zinc-400 dark:text-zinc-500">
      Não identificado no título
    </span>
  );
}

function Vazio() {
  return (
    <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
      null
    </span>
  );
}

function ItemParecida({ vaga }: { vaga: Vaga }) {
  return (
    <li className="flex">
      <Link
        href={`/vagas/${vaga.linkedin_id}`}
        className={`${CARTAO} group flex w-full gap-3 p-4 transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/50 ${FOCO}`}
      >
        <Monograma nome={vaga.empresa ?? vaga.titulo} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 text-sm font-medium group-hover:text-blue-700 dark:group-hover:text-blue-300">
            {vaga.titulo}
          </span>
          <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            {[vaga.empresa, vaga.local].filter(Boolean).join(' · ')}
          </span>
          {vaga.data && (
            <span className="mt-1 text-xs text-zinc-400 tabular-nums dark:text-zinc-500">
              {formatarData(vaga.data)}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
