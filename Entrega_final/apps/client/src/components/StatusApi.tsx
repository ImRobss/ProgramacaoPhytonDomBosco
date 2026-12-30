'use client';

import { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000';

type Status = 'carregando' | 'online' | 'offline';

const COR_DO_PONTO: Record<Status, string> = {
  carregando: 'bg-zinc-400 motion-safe:animate-pulse',
  online: 'bg-emerald-500',
  offline: 'bg-red-500',
};

const DICA: Record<Status, string> = {
  carregando: 'Verificando a API…',
  online: 'A API respondeu ao /health',
  offline: `A API não respondeu em ${API_URL}/health`,
};

export function StatusApi() {
  const [status, setStatus] = useState<Status>('carregando');

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((res) => setStatus(res.ok ? 'online' : 'offline'))
      .catch(() => setStatus('offline'));
  }, []);

  return (
    <p
      title={DICA[status]}
      className="inline-flex shrink-0 items-center gap-2 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-600 sm:px-3 sm:text-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
    >
      <span className="relative flex size-2" aria-hidden="true">
        {status === 'online' && (
          <span className="absolute inset-0 rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping [animation-iteration-count:2]" />
        )}
        <span
          className={`relative size-2 rounded-full ${COR_DO_PONTO[status]}`}
        />
      </span>
      <span>
        API<span className="hidden sm:inline">:</span>{' '}
        <strong
          data-testid="api-status"
          className="font-semibold text-zinc-900 dark:text-zinc-100"
        >
          {status}
        </strong>
      </span>
    </p>
  );
}
