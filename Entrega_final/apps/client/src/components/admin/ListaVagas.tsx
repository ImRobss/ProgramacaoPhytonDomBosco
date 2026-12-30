'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AREA_NAO_ESPECIFICADA,
  FILTROS_INICIAIS,
  filtrarVagas,
  filtrosDaUrl,
  filtrosParaUrl,
  formatarData,
  type Filtros,
  type Modalidade,
  type Nivel,
  NOME_AREA_NAO_ESPECIFICADA,
  NOMES_MODALIDADE,
  NOMES_NIVEL,
  NOMES_ORDEM,
  type Ordem,
  type Retrato,
  temFiltroAtivo,
  type Vaga,
} from '../../lib/vagas';
import { CHAVE_ULTIMA_LISTA, CHAVE_VEIO_DA_LISTA } from './BotaoVoltar';
import { FiltroData } from './FiltroData';
import { Seletor } from './Seletor';
import {
  IconeBusca,
  IconeLupaVazia,
  IconeOrdenar,
  IconeSeta,
  IconeTopo,
  IconeX,
} from './icones';
import {
  BOTAO_SECUNDARIO,
  CAMPO,
  CARTAO,
  Destaque,
  EtiquetasDaVaga,
  Monograma,
} from './ui';

export const TAMANHO_DA_PAGINA = 20;

const CHAVE_QUANTIDADE = 'lista-vagas:quantidade:';

export function ListaVagas({ retrato }: { retrato: Retrato }) {
  const router = useRouter();
  const params = useSearchParams();
  const filtros = useMemo(
    () => filtrosDaUrl(new URLSearchParams(params.toString())),
    [params],
  );
  const consulta = filtrosParaUrl(filtros);

  // A busca tem estado próprio para o campo não "engasgar" enquanto a URL atualiza
  const [busca, setBusca] = useState(filtros.busca);

  const irPara = (proxima: Filtros) => {
    const query = filtrosParaUrl(proxima);
    router.replace(query ? `/?${query}` : '/', { scroll: false });
  };
  const atualizar = (parcial: Partial<Filtros>) =>
    irPara({ ...filtros, ...parcial });

  const visiveis = useMemo(
    () => filtrarVagas(retrato.vagas, filtros),
    [retrato.vagas, filtros],
  );
  // Termos que só trouxeram vagas descartadas (vendedor...) não servem de filtro aqui
  const termosComVagas = useMemo(
    () =>
      retrato.termos.filter((termo) =>
        retrato.vagas.some((v) => v.termo === termo && v.ti),
      ),
    [retrato],
  );
  // Para o calendário: vagas por dia com os outros filtros, ignorando o de data
  const vagasPorDia = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const v of filtrarVagas(retrato.vagas, {
      ...filtros,
      de: null,
      ate: null,
    })) {
      if (v.data) mapa.set(v.data, (mapa.get(v.data) ?? 0) + 1);
    }
    return mapa;
  }, [retrato.vagas, filtros]);
  const limitesDatas = useMemo(() => {
    const datas = retrato.vagas
      .map((v) => v.data)
      .filter((d): d is string => d !== null)
      .sort();
    // O dia da coleta no horário de Brasília, que é de onde a coleta é feita
    const coleta = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
    }).format(retrato.gerado_em ? new Date(retrato.gerado_em) : new Date());
    const maisRecente = datas.at(-1) ?? coleta;
    return {
      minimo: datas[0] ?? coleta,
      referencia: maisRecente > coleta ? maisRecente : coleta,
    };
  }, [retrato]);
  const contar = (parcial: Partial<Filtros>) =>
    filtrarVagas(retrato.vagas, { ...filtros, ...parcial }).length;
  const quantidade = useQuantidadeCarregada(consulta);
  const exibidas = visiveis.slice(0, quantidade.valor);
  const temMais = exibidas.length < visiveis.length;
  const campoBusca = useAtalhoDeBusca();
  const sentinela = useRolagemInfinita(
    temMais,
    exibidas.length,
    quantidade.carregarMais,
  );

  // O detalhe usa isso para voltar para esta mesma lista (veja BotaoVoltar)
  useEffect(() => {
    try {
      sessionStorage.setItem(
        CHAVE_ULTIMA_LISTA,
        consulta ? `/?${consulta}` : '/',
      );
    } catch {
      // Sem sessionStorage: o detalhe volta para "/"
    }
  }, [consulta]);

  const limparTudo = () => {
    setBusca('');
    irPara({
      ...FILTROS_INICIAIS,
      ordem: filtros.ordem,
      naDescricao: filtros.naDescricao,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className={`${CARTAO} flex flex-col gap-3 p-3 sm:p-4`}>
        <div className="flex flex-col gap-2">
          <div className="relative">
            <IconeBusca className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-zinc-400" />
            <input
              ref={campoBusca}
              type="search"
              placeholder="Buscar por título, empresa ou local"
              aria-label="Buscar vagas"
              aria-keyshortcuts="/"
              enterKeyHint="search"
              autoComplete="off"
              value={busca}
              onChange={(e) => {
                setBusca(e.target.value);
                atualizar({ busca: e.target.value });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && busca) {
                  e.preventDefault();
                  setBusca('');
                  atualizar({ busca: '' });
                }
              }}
              className={`${CAMPO} w-full pr-11 pl-10 [&::-webkit-search-cancel-button]:hidden`}
            />
            {busca ? (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => {
                  setBusca('');
                  atualizar({ busca: '' });
                  campoBusca.current?.focus();
                }}
                className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <IconeX className="size-4" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-zinc-200 bg-zinc-50 px-1.5 font-sans text-xs text-zinc-400 sm:block dark:border-zinc-700 dark:bg-zinc-800"
              >
                /
              </kbd>
            )}
          </div>
          <label className="flex w-fit cursor-pointer items-center gap-2 px-1 py-1 text-sm text-zinc-600 select-none sm:text-xs dark:text-zinc-400">
            <input
              type="checkbox"
              checked={filtros.naDescricao}
              onChange={(e) => atualizar({ naDescricao: e.target.checked })}
              className="size-4 rounded accent-blue-600 sm:size-3.5"
            />
            Buscar também na descrição completa
          </label>
        </div>

        {/* No celular os filtros rolam de lado; do tablet em diante quebram em linhas */}
        <div className="-mx-3 flex items-center gap-2 overflow-x-auto border-t border-zinc-100 px-3 pt-3 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 dark:border-zinc-800 [&::-webkit-scrollbar]:hidden">
          <Seletor
            rotulo="Área"
            valor={filtros.area}
            opcoes={{
              ...Object.fromEntries(retrato.areas.map((a) => [a, a])),
              [AREA_NAO_ESPECIFICADA]: NOME_AREA_NAO_ESPECIFICADA,
            }}
            vazio="Todas as áreas"
            contagem={(v) => contar({ area: v })}
            aoMudar={(v) => atualizar({ area: v })}
          />
          <Seletor
            rotulo="Nível"
            valor={filtros.nivel}
            opcoes={NOMES_NIVEL}
            vazio="Todos os níveis"
            contagem={(v) => contar({ nivel: v as Nivel | null })}
            aoMudar={(v) => atualizar({ nivel: v as Nivel | null })}
          />
          <Seletor
            rotulo="Modalidade"
            valor={filtros.modalidade}
            opcoes={NOMES_MODALIDADE}
            vazio="Todas as modalidades"
            contagem={(v) => contar({ modalidade: v as Modalidade | null })}
            aoMudar={(v) => atualizar({ modalidade: v as Modalidade | null })}
          />
          <Seletor
            rotulo="Termo de busca"
            valor={filtros.termo}
            opcoes={Object.fromEntries(termosComVagas.map((t) => [t, t]))}
            vazio="Todos os termos"
            contagem={(v) => contar({ termo: v })}
            aoMudar={(v) => atualizar({ termo: v })}
          />
          <FiltroData
            de={filtros.de}
            ate={filtros.ate}
            aoMudar={(de, ate) => atualizar({ de, ate })}
            vagasPorDia={vagasPorDia}
            referencia={limitesDatas.referencia}
            minimo={limitesDatas.minimo}
          />
          {temFiltroAtivo(filtros) && (
            <button
              type="button"
              onClick={limparTudo}
              className="h-10 shrink-0 rounded-xl px-3 text-sm font-medium whitespace-nowrap text-blue-600 hover:bg-blue-50 sm:ml-auto dark:text-blue-400 dark:hover:bg-blue-500/10"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p
          aria-live="polite"
          className="text-sm text-zinc-500 dark:text-zinc-400"
        >
          {visiveis.length === 1
            ? '1 vaga encontrada'
            : `${visiveis.length} vagas encontradas`}
          {visiveis.length > 0 && ` · mostrando ${exibidas.length}`}
        </p>
        <Seletor
          rotulo="Ordenar"
          valor={filtros.ordem}
          opcoes={NOMES_ORDEM}
          alinhar="direita"
          icone={<IconeOrdenar className="size-4 text-zinc-400 sm:hidden" />}
          aoMudar={(v) =>
            atualizar({ ordem: (v ?? FILTROS_INICIAIS.ordem) as Ordem })
          }
        />
      </div>

      <div className={`${CARTAO} overflow-hidden`}>
        {visiveis.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center sm:py-20">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500">
              <IconeLupaVazia className="size-7" />
            </span>
            <p className="mt-4 font-medium text-zinc-900 dark:text-zinc-100">
              Nenhuma vaga com esses filtros.
            </p>
            <p className="mt-1 max-w-sm text-sm text-pretty text-zinc-500 dark:text-zinc-400">
              {filtros.busca && !filtros.naDescricao
                ? 'Tente outra palavra, ou marque "Buscar também na descrição completa".'
                : 'Tente remover algum filtro ou buscar por outra palavra.'}
            </p>
            {temFiltroAtivo(filtros) && (
              <button
                type="button"
                onClick={limparTudo}
                className={`${BOTAO_SECUNDARIO} mt-5`}
              >
                Limpar busca e filtros
              </button>
            )}
          </div>
        ) : (
          <ul
            aria-label="Vagas"
            className="divide-y divide-zinc-100 dark:divide-zinc-800"
          >
            {exibidas.map((vaga) => (
              <LinhaVaga
                key={vaga.linkedin_id}
                vaga={vaga}
                busca={filtros.busca}
              />
            ))}
          </ul>
        )}

        {temMais && (
          <div
            ref={sentinela}
            className="border-t border-zinc-100 p-3 text-center dark:border-zinc-800"
          >
            <button
              type="button"
              onClick={quantidade.carregarMais}
              className="h-10 w-full rounded-xl px-4 text-sm font-medium text-zinc-600 hover:bg-zinc-50 sm:w-auto dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              Carregar mais vagas
            </button>
          </div>
        )}
      </div>

      <BotaoTopo />
    </div>
  );
}

function LinhaVaga({ vaga, busca }: { vaga: Vaga; busca: string }) {
  const subtitulo = [vaga.empresa, vaga.local].filter(Boolean).join(' · ');
  const data = formatarData(vaga.data);

  return (
    <li>
      <Link
        href={`/vagas/${vaga.linkedin_id}`}
        onClick={() => marcarQueVeioDaLista(vaga.linkedin_id)}
        className="group flex gap-3 px-4 py-4 transition-colors outline-none hover:bg-zinc-50 focus-visible:bg-blue-50/60 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset sm:gap-4 sm:px-5 dark:hover:bg-zinc-800/50 dark:focus-visible:bg-blue-500/10"
      >
        <Monograma nome={vaga.empresa ?? vaga.titulo} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-start justify-between gap-3">
            <span className="line-clamp-2 font-medium text-zinc-900 group-hover:text-blue-700 dark:text-zinc-100 dark:group-hover:text-blue-300">
              <Destaque texto={vaga.titulo} busca={busca} />
            </span>
            {data && (
              <span className="mt-0.5 hidden shrink-0 text-xs text-zinc-500 tabular-nums sm:block dark:text-zinc-400">
                {data}
              </span>
            )}
          </span>
          {subtitulo && (
            <span className="truncate text-sm text-zinc-500 dark:text-zinc-400">
              <Destaque texto={subtitulo} busca={busca} />
            </span>
          )}
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <EtiquetasDaVaga vaga={vaga} />
            {/* No celular a data desce para cá, para o título ter a largura toda */}
            {data && (
              <span className="ml-auto pl-2 text-xs text-zinc-400 tabular-nums sm:hidden dark:text-zinc-500">
                {data}
              </span>
            )}
          </span>
        </span>
        <IconeSeta className="hidden size-5 shrink-0 self-center text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-500 sm:block dark:text-zinc-600 dark:group-hover:text-zinc-400" />
      </Link>
    </li>
  );
}

/** Botão flutuante que aparece depois de rolar bastante a lista. */
function BotaoTopo() {
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    const aoRolar = () => setVisivel(window.scrollY > 1200);
    aoRolar();
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => window.removeEventListener('scroll', aoRolar);
  }, []);

  return (
    <button
      type="button"
      aria-label="Voltar ao topo"
      aria-hidden={!visivel}
      tabIndex={visivel ? 0 : -1}
      onClick={() => {
        const suave = !window.matchMedia?.('(prefers-reduced-motion: reduce)')
          .matches;
        window.scrollTo({ top: 0, behavior: suave ? 'smooth' : 'auto' });
      }}
      className={`fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex size-12 items-center justify-center rounded-full bg-zinc-900 text-white shadow-lg shadow-zinc-950/20 transition-all duration-200 hover:bg-zinc-700 md:right-6 md:bottom-6 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 ${
        visivel
          ? 'translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      <IconeTopo className="size-5" />
    </button>
  );
}

function marcarQueVeioDaLista(id: string) {
  try {
    sessionStorage.setItem(CHAVE_VEIO_DA_LISTA, id);
  } catch {
    // Sem sessionStorage: o botão de voltar só segue o link
  }
}

/**
 * Quantas vagas já foram carregadas na lista. Fica guardado na sessão por combinação de
 * filtros, para que ao voltar do detalhe a lista tenha o mesmo tamanho e o navegador consiga
 * restaurar a posição da rolagem.
 */
function useQuantidadeCarregada(consulta: string) {
  const [estado, setEstado] = useState({ consulta, valor: TAMANHO_DA_PAGINA });

  // Filtros mudaram: volta para a primeira página (ou para o que estava salvo na sessão)
  if (estado.consulta !== consulta) {
    setEstado({ consulta, valor: lerSessao(consulta) ?? TAMANHO_DA_PAGINA });
  }

  // Na montagem lê a sessão aqui, e não no useState, para o HTML do servidor bater com o do client
  useEffect(() => {
    const salvo = lerSessao(estado.consulta);
    if (salvo) setEstado((atual) => ({ ...atual, valor: salvo }));
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        CHAVE_QUANTIDADE + estado.consulta,
        String(estado.valor),
      );
    } catch {
      // Sem sessionStorage (modo privado, testes): só não lembra o tamanho da lista
    }
  }, [estado]);

  return {
    valor: estado.valor,
    carregarMais: () =>
      setEstado((atual) => ({
        ...atual,
        valor: atual.valor + TAMANHO_DA_PAGINA,
      })),
  };
}

function lerSessao(consulta: string): number | null {
  try {
    const salvo = Number(sessionStorage.getItem(CHAVE_QUANTIDADE + consulta));
    return salvo > 0 ? salvo : null;
  } catch {
    return null;
  }
}

/**
 * Chama carregarMais quando o fim da lista chega perto da tela (400px de folga).
 * O observador é recriado a cada lote: se o fim continuar visível depois de carregar,
 * ele dispara de novo e carrega o próximo.
 */
function useRolagemInfinita(
  ativo: boolean,
  carregadas: number,
  carregarMais: () => void,
) {
  const ref = useRef<HTMLDivElement>(null);
  const carregarMaisRef = useRef(carregarMais);

  useEffect(() => {
    carregarMaisRef.current = carregarMais;
  });

  useEffect(() => {
    const elemento = ref.current;
    if (!ativo || !elemento || typeof IntersectionObserver === 'undefined')
      return;

    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) carregarMaisRef.current();
      },
      { rootMargin: '400px' },
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [ativo, carregadas]);

  return ref;
}

/** "/" em qualquer lugar da página (fora de um campo) leva o foco para a busca. */
function useAtalhoDeBusca() {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo?.closest('input, textarea, select, [contenteditable="true"]'))
        return;
      e.preventDefault();
      ref.current?.focus();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);

  return ref;
}
