'use client';

// Aparece quando GET /painel falha (API fora do ar, banco offline...)
export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-red-200 bg-white p-6 dark:border-red-900 dark:bg-zinc-900">
      <h1 className="text-lg font-semibold">
        Não foi possível carregar as vagas
      </h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        O painel busca os dados na API. Confira se ela está no ar (
        <code>pnpm dev</code> sobe as duas) e se <code>API_URL</code> aponta
        para ela.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        Tentar de novo
      </button>
    </div>
  );
}
