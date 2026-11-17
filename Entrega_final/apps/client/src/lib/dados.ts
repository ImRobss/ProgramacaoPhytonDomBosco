import { cache } from 'react';
import type { Retrato } from './vagas';

// Chamado só no servidor (Server Components), por isso não precisa de NEXT_PUBLIC_
const API_URL = process.env.API_URL ?? 'http://localhost:8000';

/**
 * Busca as vagas do banco em GET /painel a cada acesso, para o painel mostrar o que a coleta
 * automática acabou de gravar. O cache() do React faz o layout e a página dividirem a mesma
 * requisição.
 */
export const carregarRetrato = cache(async (): Promise<Retrato> => {
  const resposta = await fetch(`${API_URL}/painel`, { cache: 'no-store' });
  if (!resposta.ok) {
    throw new Error(`A API respondeu ${resposta.status} em GET /painel`);
  }
  return resposta.json();
});

export function formatarGeradoEm(retrato: Retrato): string {
  if (!retrato.gerado_em) return 'nenhuma coleta concluída';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(retrato.gerado_em));
}
