'use client';

import { useEffect, useId, useRef, useState } from 'react';

interface Opcao {
  valor: string | null;
  nome: string;
}

/**
 * Dropdown de filtro no lugar do <select> nativo, cuja lista aberta não aceita estilo.
 * Segue o padrão ARIA "listbox": setas, Home/End, Enter, Esc e digitar a inicial de uma opção.
 */
export function Seletor({
  rotulo,
  valor,
  opcoes,
  vazio,
  contagem,
  aoMudar,
  alinhar = 'esquerda',
  icone,
}: {
  rotulo: string;
  valor: string | null;
  opcoes: Record<string, string>;
  /** Texto da opção "sem filtro"; sem ele o campo sempre tem um valor escolhido */
  vazio?: string;
  /** Quantas vagas cada opção mostraria, com os outros filtros mantidos */
  contagem?: (valor: string | null) => number;
  aoMudar: (valor: string | null) => void;
  /** Lado em que a lista abre no desktop; use 'direita' para seletores no canto direito */
  alinhar?: 'esquerda' | 'direita';
  icone?: React.ReactNode;
}) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);

  const itens: Opcao[] = [
    ...(vazio ? [{ valor: null, nome: vazio }] : []),
    ...Object.entries(opcoes).map(([chave, nome]) => ({ valor: chave, nome })),
  ];
  const selecionada = itens.find((item) => item.valor === valor);
  const filtrando = Boolean(vazio) && valor !== null;

  function abrir() {
    setAtiva(
      Math.max(
        0,
        itens.findIndex((item) => item.valor === valor),
      ),
    );
    setAberto(true);
  }

  function fechar(devolverFoco = true) {
    setAberto(false);
    if (devolverFoco) botao.current?.focus();
  }

  function escolher(item: Opcao) {
    aoMudar(item.valor);
    fechar();
  }

  // Abriu: foca a lista para as setas funcionarem. Fecha ao clicar fora.
  useEffect(() => {
    if (!aberto) return;
    lista.current?.focus();
    const aoClicarFora = (e: MouseEvent) => {
      if (!raiz.current?.contains(e.target as Node)) fechar(false);
    };
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto]);

  // No celular a lista vira uma folha que sobe de baixo: trava a rolagem da página atrás dela
  useEffect(() => {
    if (!aberto || typeof window.matchMedia !== 'function') return;
    if (!window.matchMedia('(max-width: 639px)').matches) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [aberto]);

  // Mantém a opção ativa visível quando a lista tem rolagem
  useEffect(() => {
    if (aberto)
      document
        .getElementById(`${id}-${ativa}`)
        ?.scrollIntoView?.({ block: 'nearest' });
  }, [aberto, ativa, id]);

  function aoTeclarNaLista(e: React.KeyboardEvent) {
    const ultima = itens.length - 1;
    const mover: Record<string, number> = {
      ArrowDown: Math.min(ultima, ativa + 1),
      ArrowUp: Math.max(0, ativa - 1),
      Home: 0,
      End: ultima,
    };
    if (e.key in mover) {
      e.preventDefault();
      setAtiva(mover[e.key]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      escolher(itens[ativa]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      fechar();
    } else if (e.key === 'Tab') {
      fechar(false);
    } else if (e.key.length === 1) {
      // Pula para a próxima opção que começa com a letra digitada
      const letra = e.key.toLowerCase();
      const ordem = [...itens.slice(ativa + 1), ...itens.slice(0, ativa + 1)];
      const achada = ordem.find((item) =>
        item.nome.toLowerCase().startsWith(letra),
      );
      if (achada) setAtiva(itens.indexOf(achada));
    }
  }

  return (
    <div ref={raiz} className="relative">
      <div
        className={`flex h-10 items-center rounded-xl border text-sm whitespace-nowrap transition-colors ${
          filtrando
            ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-500/10 dark:text-blue-200'
            : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-900'
        } ${aberto ? 'ring-4 ring-blue-500/15' : ''}`}
      >
        <button
          ref={botao}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={aberto}
          aria-controls={`${id}-lista`}
          aria-label={`${rotulo}: ${selecionada?.nome ?? ''}`}
          onClick={() => (aberto ? fechar() : abrir())}
          onKeyDown={(e) => {
            if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
              e.preventDefault();
              abrir();
            }
          }}
          className="flex h-full items-center gap-1.5 rounded-xl pr-2.5 pl-3 outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {icone}
          <span
            className={`${
              filtrando
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            } ${icone ? 'max-sm:sr-only' : ''}`}
          >
            {rotulo}
            {(filtrando || !vazio) && ':'}
          </span>
          {(filtrando || !vazio) && (
            <span className="max-w-40 truncate font-medium">
              {selecionada?.nome}
            </span>
          )}
          <Chevron aberto={aberto} />
        </button>
        {filtrando && (
          <button
            type="button"
            aria-label={`Limpar filtro de ${rotulo.toLowerCase()}`}
            onClick={() => aoMudar(null)}
            className="mr-1 -ml-1 flex size-7 items-center justify-center rounded-lg text-blue-500 outline-none hover:bg-blue-100 hover:text-blue-800 focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400 dark:hover:bg-blue-900 dark:hover:text-blue-100"
          >
            <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </div>

      {aberto && (
        <>
          {/* Fundo escuro só no celular; tocar nele fecha a folha */}
          <div
            aria-hidden="true"
            onClick={() => fechar(false)}
            className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-[2px] transition-opacity duration-150 starting:opacity-0 sm:hidden"
          />
          <div
            className={`fixed inset-x-0 bottom-0 z-50 flex max-h-[75dvh] flex-col rounded-t-3xl border border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full sm:starting:translate-y-0 sm:absolute sm:inset-x-auto sm:bottom-auto sm:z-30 sm:mt-1.5 sm:max-h-80 sm:min-w-60 sm:rounded-xl sm:pb-0 sm:shadow-lg sm:shadow-zinc-900/10 sm:transition-none dark:border-zinc-700 dark:bg-zinc-900 dark:shadow-black/40 ${
              alinhar === 'direita' ? 'sm:right-0' : 'sm:left-0'
            }`}
          >
            <div className="flex items-center justify-between gap-4 border-b border-zinc-100 px-5 pt-3 pb-3 sm:hidden dark:border-zinc-800">
              <span
                aria-hidden="true"
                className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-zinc-300 dark:bg-zinc-700"
              />
              <span className="pt-2 text-base font-semibold">{rotulo}</span>
              <button
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => fechar()}
                className="mt-2 flex size-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                <svg viewBox="0 0 16 16" className="size-4">
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <ul
              ref={lista}
              id={`${id}-lista`}
              role="listbox"
              tabIndex={-1}
              aria-label={rotulo}
              aria-activedescendant={`${id}-${ativa}`}
              onKeyDown={aoTeclarNaLista}
              className="rolagem-flutuante overflow-auto overscroll-contain p-2 outline-none sm:p-1"
            >
              {itens.map((item, indice) => {
                const escolhida = item.valor === valor;
                const total = contagem?.(item.valor);
                return (
                  <li
                    key={item.valor ?? ''}
                    id={`${id}-${indice}`}
                    role="option"
                    aria-selected={escolhida}
                    onMouseEnter={() => setAtiva(indice)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => escolher(item)}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-base sm:gap-2 sm:rounded-lg sm:px-2.5 sm:py-2 sm:text-sm ${
                      indice === ativa ? 'bg-zinc-100 dark:bg-zinc-800' : ''
                    } ${
                      escolhida
                        ? 'font-medium text-blue-700 dark:text-blue-300'
                        : 'text-zinc-700 dark:text-zinc-300'
                    } ${total === 0 && !escolhida ? 'opacity-50' : ''}`}
                  >
                    <span
                      className="flex w-4 justify-center"
                      aria-hidden="true"
                    >
                      {escolhida && (
                        <svg viewBox="0 0 16 16" className="size-4">
                          <path
                            d="M3.5 8.5l3 3 6-7"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </span>
                    <span className="flex-1 sm:whitespace-nowrap">
                      {item.nome}
                    </span>
                    {total !== undefined && (
                      <span className="ml-4 min-w-7 rounded-full bg-zinc-100 px-1.5 py-0.5 text-center text-xs text-zinc-500 tabular-nums dark:bg-zinc-800 dark:text-zinc-400">
                        {total}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

function Chevron({ aberto }: { aberto: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`size-4 opacity-60 transition-transform ${aberto ? 'rotate-180' : ''}`}
    >
      <path
        d="M4 6l4 4 4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
