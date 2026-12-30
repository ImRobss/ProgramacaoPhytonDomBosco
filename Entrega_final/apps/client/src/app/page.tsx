import { Suspense } from 'react';
import { ListaVagas } from '../components/admin/ListaVagas';
import { CabecalhoPagina, CARTAO } from '../components/admin/ui';
import { carregarPrimeiraPagina, carregarResumo } from '../lib/dados';

export default async function Index() {
  const [resumo, primeiraPagina] = await Promise.all([
    carregarResumo(),
    carregarPrimeiraPagina(),
  ]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <CabecalhoPagina
        titulo="Vagas"
        descricao="Tudo o que o scraper coletou, já classificado por área, nível e modalidade. Toque numa vaga para ver os detalhes."
      />
      <Suspense fallback={<EsqueletoLista />}>
        <ListaVagas resumo={resumo} primeiraPagina={primeiraPagina} />
      </Suspense>
    </div>
  );
}

/** Silhueta da lista enquanto o JavaScript carrega, para a página não piscar vazia. */
function EsqueletoLista() {
  const bloco = 'rounded-md bg-zinc-200/70 dark:bg-zinc-800';
  return (
    <div
      aria-busy="true"
      aria-label="Carregando vagas"
      className="flex flex-col gap-4 motion-safe:animate-pulse"
    >
      <div className={`${CARTAO} flex flex-col gap-3 p-3 sm:p-4`}>
        <div className={`${bloco} h-11 rounded-xl sm:h-10`} />
        <div className={`${bloco} h-4 w-56`} />
        <div className="flex gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          {[16, 16, 28, 32].map((w) => (
            <div
              key={w}
              className={`${bloco} h-10 rounded-xl`}
              style={{ width: `${w * 0.25}rem` }}
            />
          ))}
        </div>
      </div>
      <div className={`${bloco} h-4 w-48`} />
      <div
        className={`${CARTAO} divide-y divide-zinc-100 dark:divide-zinc-800`}
      >
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex gap-3 px-4 py-4 sm:gap-4 sm:px-5">
            <div
              className={`${bloco} size-10 shrink-0 rounded-xl sm:size-11`}
            />
            <div className="flex flex-1 flex-col gap-2">
              <div className={`${bloco} h-4 w-3/4`} />
              <div className={`${bloco} h-3.5 w-1/2`} />
              <div className="flex gap-1.5">
                <div className={`${bloco} h-5 w-16`} />
                <div className={`${bloco} h-5 w-12`} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
