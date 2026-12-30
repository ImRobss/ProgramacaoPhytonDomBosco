'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { IconeVoltar } from './icones';

// Gravadas pela ListaVagas: a última URL da lista e o id da vaga aberta a partir dela
export const CHAVE_VEIO_DA_LISTA = 'lista-vagas:veio-da-lista';
export const CHAVE_ULTIMA_LISTA = 'lista-vagas:ultima-url';

/**
 * Volta para a lista com os mesmos filtros. Se esta vaga foi aberta pela lista, usa o histórico
 * do navegador, que também devolve a posição da rolagem. Senão (link aberto direto, ou vindo de
 * outra vaga), vai para a última lista vista nesta aba, ou para "/".
 */
export function BotaoVoltar() {
  const router = useRouter();
  const idAtual = usePathname()?.split('/').pop();
  const [destino, setDestino] = useState('/');

  useEffect(() => {
    try {
      setDestino(sessionStorage.getItem(CHAVE_ULTIMA_LISTA) ?? '/');
    } catch {
      // Sem sessionStorage: volta para "/"
    }
  }, []);

  return (
    <Link
      href={destino}
      onClick={(e) => {
        let veioDaLista = false;
        try {
          veioDaLista = sessionStorage.getItem(CHAVE_VEIO_DA_LISTA) === idAtual;
          sessionStorage.removeItem(CHAVE_VEIO_DA_LISTA);
        } catch {
          // Sem sessionStorage: segue o link normalmente
        }
        if (veioDaLista) {
          e.preventDefault();
          router.back();
        }
      }}
      className="-ml-2 inline-flex h-10 w-fit items-center gap-2 rounded-xl px-2 text-sm font-medium text-zinc-600 transition-colors outline-none hover:bg-zinc-200/60 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
    >
      <IconeVoltar className="size-[1.125rem]" /> Voltar para a lista
    </Link>
  );
}
