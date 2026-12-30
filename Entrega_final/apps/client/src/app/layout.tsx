import './global.css';
import Link from 'next/link';
import { MenuLateral } from '../components/admin/MenuLateral';
import { StatusApi } from '../components/StatusApi';
import { geradoEm, retrato } from '../lib/dados';

export const metadata = {
  title: 'Admin · Vagas de TI',
  description:
    'Painel de controle das vagas coletadas pelo scraper do LinkedIn',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
};

function Marca({ compacta = false }: { compacta?: boolean }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-lg bg-linear-to-br from-blue-500 to-blue-700 text-sm font-bold text-white shadow-sm shadow-blue-600/30"
      >
        TI
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight">
          Vagas de TI
        </span>
        {!compacta && (
          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
            Painel do scraper
          </span>
        )}
      </span>
    </Link>
  );
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const totalVagas = retrato.vagas.length;

  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-zinc-50 text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-100">
        <a
          href="#conteudo"
          className="sr-only z-50 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Pular para o conteúdo
        </a>

        <div className="lg:grid lg:min-h-dvh lg:grid-cols-[16rem_minmax(0,1fr)]">
          {/* Desktop: barra lateral com a marca, o menu e os dados da coleta */}
          <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-zinc-200 bg-zinc-100/60 px-4 py-6 lg:flex dark:border-zinc-800 dark:bg-zinc-900/40">
            <div className="px-2">
              <Marca />
            </div>
            <MenuLateral variante="lateral" />
            <p className="mt-auto px-3 text-xs text-pretty text-zinc-400 dark:text-zinc-500">
              Dados estáticos da última coleta do scraper. Rode o exportador
              para atualizar.
            </p>
          </aside>

          <div className="flex min-w-0 flex-col">
            <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/80 pt-[env(safe-area-inset-top)] backdrop-blur-lg supports-[backdrop-filter]:bg-white/70 dark:border-zinc-800/80 dark:bg-zinc-950/80 dark:supports-[backdrop-filter]:bg-zinc-950/70">
              <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:h-16 lg:px-10">
                <div className="flex min-w-0 items-center gap-4 lg:hidden">
                  <Marca compacta />
                  <div className="hidden md:block">
                    <MenuLateral variante="topo" />
                  </div>
                </div>
                <p className="hidden min-w-0 truncate text-sm text-zinc-500 lg:block dark:text-zinc-400">
                  Coleta do LinkedIn ({retrato.local}) em{' '}
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {geradoEm}
                  </span>
                  {' · '}
                  {totalVagas} vagas
                </p>
                <StatusApi />
              </div>
            </header>

            <main
              id="conteudo"
              className="flex-1 px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-8 md:pb-12 lg:px-10 lg:pt-10"
            >
              {children}
            </main>
          </div>
        </div>

        {/* Celular: navegação fixa embaixo */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden dark:border-zinc-800 dark:bg-zinc-950/90">
          <MenuLateral variante="inferior" />
        </div>
      </body>
    </html>
  );
}
