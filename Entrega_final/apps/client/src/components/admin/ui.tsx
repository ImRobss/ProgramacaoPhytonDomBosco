import Link from 'next/link';
import {
  NOMES_MODALIDADE,
  NOMES_NIVEL,
  partesDestacadas,
  type Modalidade,
  type Vaga,
} from '../../lib/vagas';

export const CARTAO =
  'rounded-2xl border border-zinc-200/80 bg-white shadow-xs shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none';

export const CAMPO =
  'h-11 rounded-xl border border-zinc-300 bg-white px-3 text-base text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 hover:border-zinc-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15 sm:h-10 sm:text-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:hover:border-zinc-600';

/** Anel de foco para links e botões navegados pelo teclado */
export const FOCO =
  'outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-900';

export const BOTAO_PRIMARIO = `inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm shadow-blue-600/20 transition-colors hover:bg-blue-700 active:bg-blue-800 sm:h-10 dark:bg-blue-500 dark:hover:bg-blue-400 dark:active:bg-blue-600 ${FOCO}`;

export const BOTAO_SECUNDARIO = `inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-900 active:bg-zinc-100 sm:h-10 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 ${FOCO}`;

const BASE_ETIQUETA =
  'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap';

/** Área da vaga de TI; sem área definida mostra "TI geral". */
export function EtiquetaArea({ area }: { area: string | null }) {
  return area ? (
    <span
      className={`${BASE_ETIQUETA} bg-blue-50 text-blue-700 ring-1 ring-blue-600/10 ring-inset dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-400/20`}
    >
      {area}
    </span>
  ) : (
    <span
      title="É de TI, mas o título não diz a área"
      className={`${BASE_ETIQUETA} border border-dashed border-blue-300 text-blue-700 dark:border-blue-800 dark:text-blue-300`}
    >
      TI geral
    </span>
  );
}

export function Etiqueta({ children }: { children: React.ReactNode }) {
  return (
    <span
      className={`${BASE_ETIQUETA} bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300`}
    >
      {children}
    </span>
  );
}

const COR_MODALIDADE: Record<Modalidade, string> = {
  remoto: 'bg-emerald-500',
  hibrido: 'bg-amber-500',
  presencial: 'bg-zinc-400 dark:bg-zinc-500',
};

/** Modalidade com um ponto de cor, para bater o olho e achar as remotas. */
export function EtiquetaModalidade({ modalidade }: { modalidade: Modalidade }) {
  return (
    <Etiqueta>
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${COR_MODALIDADE[modalidade]}`}
      />
      {NOMES_MODALIDADE[modalidade]}
    </Etiqueta>
  );
}

/** Etiquetas de área, nível e modalidade de uma vaga, só as que existem. */
export function EtiquetasDaVaga({ vaga }: { vaga: Vaga }) {
  const nivel = nomeNivel(vaga);
  return (
    <>
      <EtiquetaArea area={vaga.area} />
      {nivel && <Etiqueta>{nivel}</Etiqueta>}
      {vaga.modalidade && <EtiquetaModalidade modalidade={vaga.modalidade} />}
    </>
  );
}

export function nomeNivel(vaga: Vaga): string | null {
  return vaga.nivel ? NOMES_NIVEL[vaga.nivel] : null;
}

export function nomeModalidade(vaga: Vaga): string | null {
  return vaga.modalidade ? NOMES_MODALIDADE[vaga.modalidade] : null;
}

const CORES_MONOGRAMA = [
  'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300',
  'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/15 dark:text-fuchsia-300',
  'bg-lime-100 text-lime-800 dark:bg-lime-500/15 dark:text-lime-300',
];

function iniciais(nome: string): string {
  const palavras = nome
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((p) => p.length > 1 || /\p{N}/u.test(p));
  const letras = (
    palavras.length > 1
      ? palavras[0][0] + palavras[1][0]
      : (palavras[0] ?? nome).slice(0, 2)
  ).toUpperCase();
  return letras || '?';
}

/** Quadrado com as iniciais da empresa; a cor vem do nome, então a mesma empresa repete a cor. */
export function Monograma({
  nome,
  grande = false,
}: {
  nome: string;
  grande?: boolean;
}) {
  let hash = 0;
  for (const letra of nome) hash = (hash * 31 + letra.charCodeAt(0)) >>> 0;
  const cor = CORES_MONOGRAMA[hash % CORES_MONOGRAMA.length];

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center font-semibold tracking-tight ${cor} ${
        grande
          ? 'size-14 rounded-2xl text-lg sm:size-16 sm:text-xl'
          : 'size-10 rounded-xl text-sm sm:size-11'
      }`}
    >
      {iniciais(nome)}
    </span>
  );
}

/** Marca no texto os trechos que batem com a busca (sem diferenciar acentos e maiúsculas). */
export function Destaque({ texto, busca }: { texto: string; busca: string }) {
  const partes = partesDestacadas(texto, busca);
  if (partes.length === 1 && !partes[0].destaque) return texto;
  return (
    <>
      {partes.map((parte, i) =>
        parte.destaque ? (
          <mark
            key={i}
            className="rounded-sm bg-amber-200/70 px-0.5 text-inherit dark:bg-amber-400/25"
          >
            {parte.texto}
          </mark>
        ) : (
          parte.texto
        ),
      )}
    </>
  );
}

/** Título e subtítulo de uma página do painel. */
export function CabecalhoPagina({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {titulo}
        </h1>
        {descricao && (
          <p className="mt-1.5 max-w-2xl text-sm text-pretty text-zinc-500 sm:text-base dark:text-zinc-400">
            {descricao}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

/** Título de um cartão, com ícone opcional e descrição. */
export function TituloSecao({
  titulo,
  descricao,
  icone,
  extra,
}: {
  titulo: React.ReactNode;
  descricao?: React.ReactNode;
  icone?: React.ReactNode;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      {icone && (
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
          {icone}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold">{titulo}</h2>
        {descricao && (
          <p className="mt-0.5 text-sm text-pretty text-zinc-500 dark:text-zinc-400">
            {descricao}
          </p>
        )}
      </div>
      {extra}
    </div>
  );
}

export function Indicador({
  rotulo,
  valor,
  detalhe,
  icone,
  proporcao,
}: {
  rotulo: string;
  valor: number | string;
  detalhe?: string;
  icone?: React.ReactNode;
  /** 0 a 1: desenha uma barrinha de progresso embaixo do número */
  proporcao?: number;
}) {
  return (
    <div className={`${CARTAO} flex flex-col p-4 sm:p-5`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
          {rotulo}
        </p>
        {icone && (
          <span className="hidden size-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 sm:flex dark:bg-zinc-800 dark:text-zinc-400">
            {icone}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
        {valor}
      </p>
      {proporcao !== undefined && (
        <div
          aria-hidden="true"
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"
        >
          <div
            className="h-full rounded-full bg-blue-600 dark:bg-blue-500"
            style={{ width: `${Math.round(proporcao * 100)}%` }}
          />
        </div>
      )}
      {detalhe && (
        <p className="mt-2 text-xs text-pretty text-zinc-500 dark:text-zinc-400">
          {detalhe}
        </p>
      )}
    </div>
  );
}

/** Barras horizontais de uma série só; cada barra é um link para a lista já filtrada. */
export function GraficoBarras({
  titulo,
  descricao,
  itens,
}: {
  titulo: string;
  descricao?: string;
  itens: { rotulo: string; total: number; href: string }[];
}) {
  const maximo = Math.max(1, ...itens.map((i) => i.total));
  const soma = itens.reduce((acc, i) => acc + i.total, 0);

  return (
    <section className={`${CARTAO} p-4 sm:p-6`}>
      <TituloSecao titulo={titulo} descricao={descricao} />
      <ul className="-mx-2 mt-4 flex flex-col">
        {itens.map(({ rotulo, total, href }) => (
          <li key={rotulo}>
            <Link
              href={href}
              title={`${rotulo}: ${total} vaga${total === 1 ? '' : 's'}. Ver na lista.`}
              className={`group grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg px-2 py-1.5 transition-colors sm:py-2 hover:bg-zinc-50 sm:grid-cols-[minmax(7rem,11rem)_1fr_auto] dark:hover:bg-zinc-800/60 ${FOCO}`}
            >
              <span className="truncate text-sm text-zinc-700 group-hover:text-zinc-950 dark:text-zinc-300 dark:group-hover:text-white">
                {rotulo}
              </span>
              <span className="col-span-2 row-start-2 h-2 overflow-hidden sm:h-2.5 rounded-full bg-zinc-100 sm:col-span-1 sm:row-start-1 sm:col-start-2 dark:bg-zinc-800">
                <span
                  className="block h-full rounded-full bg-[#2a78d6] transition-[filter] group-hover:brightness-110 dark:bg-[#3987e5]"
                  style={{ width: `${(total / maximo) * 100}%` }}
                />
              </span>
              <span className="text-right text-sm whitespace-nowrap tabular-nums">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {total}
                </span>
                <span className="ml-1.5 inline-block w-9 text-xs text-zinc-400 dark:text-zinc-500">
                  {soma ? `${Math.round((total / soma) * 100)}%` : '0%'}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
