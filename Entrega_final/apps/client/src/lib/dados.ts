import { cache } from 'react';
import type { PaginaVagas, Resumo, Retrato } from './vagas';

// Chamado só no servidor (Server Components), por isso não precisa de NEXT_PUBLIC_
const API_URL = process.env.API_URL ?? 'http://localhost:8000';

const DEZ_MINUTOS = 600;

/**
 * GET na API a partir do servidor. Em produção as páginas ficam prontas em cache e são
 * refeitas em segundo plano no máximo a cada 10 minutos (a coleta roda de hora em hora). Se a
 * API cair, continua no ar a última versão boa. Em desenvolvimento busca sempre, porque lá o
 * Next dá erro ao guardar respostas de mais de 2 MB.
 */
async function buscarNaApi<T>(caminho: string): Promise<T> {
  const resposta = await fetch(
    `${API_URL}${caminho}`,
    process.env.NODE_ENV === 'development'
      ? { cache: 'no-store' }
      : { next: { revalidate: DEZ_MINUTOS } },
  );
  if (!resposta.ok) {
    throw new Error(`A API respondeu ${resposta.status} em GET ${caminho}`);
  }
  return resposta.json();
}

// O cache() do React faz o layout e a página dividirem a mesma requisição

/** Todas as vagas de uma vez: pesado, só para as páginas que fazem as contas no servidor. */
export const carregarRetrato = cache(() => buscarNaApi<Retrato>('/painel'));

/** Data da coleta, total e opções dos filtros, sem as vagas. */
export const carregarResumo = cache(() =>
  buscarNaApi<Resumo>('/painel/resumo'),
);

/** A primeira página da lista sem filtros; as outras o navegador busca (lib/listaVagas.ts). */
export const carregarPrimeiraPagina = cache(() =>
  buscarNaApi<PaginaVagas>('/painel/vagas'),
);

export function formatarGeradoEm({
  gerado_em,
}: Pick<Retrato, 'gerado_em'>): string {
  if (!gerado_em) return 'nenhuma coleta concluída';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(gerado_em));
}
