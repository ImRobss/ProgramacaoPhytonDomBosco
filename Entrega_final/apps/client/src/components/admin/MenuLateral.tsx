'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconeGrafico, IconeMaleta } from './icones';

const ITENS = [
  {
    href: '/',
    rotulo: 'Vagas',
    Icone: IconeMaleta,
    ativo: (rota: string) => rota === '/' || rota.startsWith('/vagas'),
  },
  {
    href: '/visao-geral',
    rotulo: 'Visão geral',
    Icone: IconeGrafico,
    ativo: (rota: string) => rota === '/visao-geral',
  },
];

type Variante = 'lateral' | 'topo' | 'inferior';

const ESTILOS: Record<
  Variante,
  { nav: string; link: string; ativo: string; inativo: string; icone: string }
> = {
  // Desktop: lista vertical na barra lateral
  lateral: {
    nav: 'flex flex-col gap-1',
    link: 'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
    ativo:
      'bg-white text-zinc-950 shadow-xs ring-1 ring-zinc-200 dark:bg-zinc-800 dark:text-white dark:ring-zinc-700',
    inativo:
      'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100',
    icone: 'size-[1.125rem]',
  },
  // Tablet: abas no cabeçalho
  topo: {
    nav: 'flex items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800/70',
    link: 'flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
    ativo: 'bg-white text-zinc-950 shadow-xs dark:bg-zinc-700 dark:text-white',
    inativo:
      'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100',
    icone: 'size-4',
  },
  // Celular: barra fixa embaixo, ao alcance do polegar
  inferior: {
    nav: 'grid grid-cols-2',
    link: 'flex flex-col items-center justify-center gap-1 py-2 text-[0.6875rem] font-medium transition-colors',
    ativo: 'text-blue-600 dark:text-blue-400',
    inativo:
      'text-zinc-500 active:text-zinc-900 dark:text-zinc-400 dark:active:text-zinc-100',
    icone: 'size-6',
  },
};

export function MenuLateral({ variante = 'lateral' }: { variante?: Variante }) {
  const rota = usePathname() ?? '/';
  const estilo = ESTILOS[variante];

  return (
    <nav aria-label="Menu principal" className={estilo.nav}>
      {ITENS.map(({ href, rotulo, Icone, ativo: estaAtivo }) => {
        const ativo = estaAtivo(rota);
        return (
          <Link
            key={href}
            href={href}
            aria-current={ativo ? 'page' : undefined}
            className={`${estilo.link} ${ativo ? estilo.ativo : estilo.inativo} outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}
          >
            {variante === 'inferior' ? (
              <span
                className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  ativo ? 'bg-blue-50 dark:bg-blue-500/15' : ''
                }`}
              >
                <Icone className={estilo.icone} />
              </span>
            ) : (
              <Icone className={estilo.icone} />
            )}
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
