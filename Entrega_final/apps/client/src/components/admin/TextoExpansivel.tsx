'use client';

import { useEffect, useId, useRef, useState } from 'react';

/** Altura do texto recolhido, em px (28rem) */
const ALTURA_RECOLHIDA = 448;

/**
 * Mostra só o começo de um texto longo, com um degradê e um botão para abrir o resto.
 * Textos curtos aparecem inteiros, sem botão.
 */
export function TextoExpansivel({ children }: { children: React.ReactNode }) {
  const id = useId();
  const conteudo = useRef<HTMLDivElement>(null);
  const [longo, setLongo] = useState(false);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    const elemento = conteudo.current;
    if (elemento) setLongo(elemento.scrollHeight > ALTURA_RECOLHIDA + 80);
  }, []);

  const recolhido = longo && !aberto;

  return (
    <div>
      <div
        id={id}
        ref={conteudo}
        className={`relative scroll-mt-24 ${recolhido ? 'max-h-[28rem] overflow-hidden' : ''}`}
      >
        {children}
        {recolhido && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-white to-transparent dark:from-zinc-900"
          />
        )}
      </div>
      {longo && (
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls={id}
          onClick={() => {
            setAberto(!aberto);
            // Ao recolher, volta para o começo da descrição em vez de deixar a tela no meio do nada
            if (aberto) conteudo.current?.scrollIntoView({ block: 'start' });
          }}
          className="mt-3 inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-blue-600 transition-colors outline-none hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400 dark:hover:bg-blue-500/10"
        >
          {aberto ? 'Mostrar menos' : 'Ler a descrição completa'}
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className={`size-4 transition-transform ${aberto ? 'rotate-180' : ''}`}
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
        </button>
      )}
    </div>
  );
}
