import { cache } from 'react';
import type { Retrato } from './vagas';

// Chamado só no servidor (Server Components), por isso não precisa de NEXT_PUBLIC_
const API_URL = process.env.API_URL ?? 'http://localhost:8000';

const DEZ_MINUTOS = 600;

/**
 * Busca as vagas do banco em GET /painel. Em produção as páginas ficam prontas em cache e são
 * refeitas em segundo plano no máximo a cada 10 minutos (a coleta roda de hora em hora). Se a
 * API cair, continua no ar a última versão boa. Em desenvolvimento busca sempre, porque lá o
 * Next dá erro ao guardar respostas de mais de 2 MB. O cache() do React faz o layout e a
 * página dividirem a mesma requisição.
 */
export const carregarRetrato = cache(async (): Promise<Retrato> => {
  const resposta = await fetch(
    `${API_URL}/painel`,
    process.env.NODE_ENV === 'development'
      ? { cache: 'no-store' }
      : { next: { revalidate: DEZ_MINUTOS } },
  );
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
