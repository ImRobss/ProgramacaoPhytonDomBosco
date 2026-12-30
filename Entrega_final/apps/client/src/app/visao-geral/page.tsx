import {
  IconeArquivo,
  IconeCheck,
  IconeEtiqueta,
  IconeExterno,
  IconeMaleta,
} from '../../components/admin/icones';
import {
  CabecalhoPagina,
  CARTAO,
  FOCO,
  GraficoBarras,
  Indicador,
  Monograma,
  TituloSecao,
} from '../../components/admin/ui';
import { carregarRetrato, formatarGeradoEm } from '../../lib/dados';
import {
  AREA_NAO_ESPECIFICADA,
  contarPor,
  filtrosParaUrl,
  formatarData,
  FILTROS_INICIAIS,
  type Filtros,
  type Modalidade,
  type Nivel,
  NOME_AREA_NAO_ESPECIFICADA,
  NOMES_MODALIDADE,
  NOMES_NIVEL,
  type Vaga,
  vagasDescartadas,
} from '../../lib/vagas';

export const metadata = { title: 'Visão geral · Admin' };

function linkDaLista(parcial: Partial<Filtros>): string {
  const query = filtrosParaUrl({ ...FILTROS_INICIAIS, ...parcial });
  return query ? `/?${query}` : '/';
}

export default async function VisaoGeral() {
  const retrato = await carregarRetrato();
  const geradoEm = formatarGeradoEm(retrato);
  const vagas = retrato.vagas;
  const deTi = vagas.filter((v) => v.ti);
  const descartadas = vagas.length - deTi.length;
  const porcentagem = (parte: number, todo: number) =>
    todo === 0 ? '0%' : `${Math.round((parte / todo) * 100)}%`;

  const porArea = contarPor(deTi, [...retrato.areas, null], (v) => v.area);
  const niveis = [...(Object.keys(NOMES_NIVEL) as Nivel[]), null];
  const porNivel = contarPor(deTi, niveis, (v) => v.nivel);
  const modalidades = [
    ...(Object.keys(NOMES_MODALIDADE) as Modalidade[]),
    null,
  ];
  const porModalidade = contarPor(deTi, modalidades, (v) => v.modalidade);
  // Vagas sem termo registrado (coletadas antes da migration 0004) ficam fora deste gráfico
  const porTermo = contarPor(vagas, retrato.termos, (v) => v.termo ?? '');
  const comNivel = deTi.filter((v) => v.nivel !== null).length;
  const comDescricao = vagas.filter((v) => v.detalhe).length;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 sm:gap-6">
      <CabecalhoPagina
        titulo="Visão geral"
        descricao={`Números da coleta de ${geradoEm}. Toque numa barra para ver as vagas na lista.`}
      />

      <section
        aria-label="Indicadores"
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        <Indicador
          rotulo="Vagas coletadas"
          icone={<IconeMaleta className="size-4" />}
          valor={vagas.length}
          detalhe={`${comDescricao} com descrição completa · ${retrato.termos.length} termos`}
        />
        <Indicador
          rotulo="De TI"
          icone={<IconeCheck className="size-4" />}
          valor={deTi.length}
          proporcao={vagas.length ? deTi.length / vagas.length : 0}
          detalhe={`${porcentagem(deTi.length, vagas.length)} do total`}
        />
        <Indicador
          rotulo="Descartadas"
          icone={<IconeArquivo className="size-4" />}
          valor={descartadas}
          proporcao={vagas.length ? descartadas / vagas.length : 0}
          detalhe={`${porcentagem(descartadas, vagas.length)} do total`}
        />
        <Indicador
          rotulo="Com nível identificado"
          icone={<IconeEtiqueta className="size-4" />}
          valor={porcentagem(comNivel, deTi.length)}
          proporcao={deTi.length ? comNivel / deTi.length : 0}
          detalhe={`${comNivel} de ${deTi.length} vagas de TI`}
        />
      </section>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <GraficoBarras
          titulo="Vagas de TI por área"
          itens={porArea.map(({ valor, total }) => ({
            rotulo: valor ?? NOME_AREA_NAO_ESPECIFICADA,
            total,
            href: linkDaLista({ area: valor ?? AREA_NAO_ESPECIFICADA }),
          }))}
        />
        <GraficoBarras
          titulo="Vagas coletadas por termo de busca"
          descricao="Quantas vagas cada termo trouxe. As coletadas antes de a API guardar o termo ficam de fora."
          itens={porTermo.map(({ valor, total }) => ({
            rotulo: valor,
            total,
            // Termo que só trouxe descartadas não tem nada na lista de vagas: vai para a seção abaixo
            href: deTi.some((v) => v.termo === valor)
              ? linkDaLista({ termo: valor })
              : '#descartadas',
          }))}
        />
        <GraficoBarras
          titulo="Vagas de TI por nível"
          itens={porNivel.map(({ valor, total }) => ({
            rotulo: valor ? NOMES_NIVEL[valor] : 'Não identificado',
            total,
            href: valor ? linkDaLista({ nivel: valor }) : linkDaLista({}),
          }))}
        />
        <GraficoBarras
          titulo="Vagas de TI por modalidade"
          itens={porModalidade.map(({ valor, total }) => ({
            rotulo: valor ? NOMES_MODALIDADE[valor] : 'Não identificada',
            total,
            href: valor ? linkDaLista({ modalidade: valor }) : linkDaLista({}),
          }))}
        />
      </div>

      <Descartadas vagas={vagasDescartadas(vagas)} />
    </div>
  );
}

/** As vagas que o classificador não reconheceu como TI. Só aparecem aqui, nunca em Vagas. */
function Descartadas({ vagas }: { vagas: Vaga[] }) {
  return (
    <section
      id="descartadas"
      className={`${CARTAO} scroll-mt-24 overflow-hidden`}
    >
      <div className="p-4 sm:p-6">
        <TituloSecao
          icone={<IconeArquivo className="size-4" />}
          titulo={
            <>
              Vagas descartadas{' '}
              <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 align-middle text-xs font-medium text-amber-800 tabular-nums ring-1 ring-amber-600/15 ring-inset dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20">
                {vagas.length}
              </span>
            </>
          }
          descricao="O classificador não achou nenhum sinal de TI no título (nem área, nem termos como TI, tecnologia, desenvolvedor ou software). Elas ficam de fora da página Vagas e aparecem só aqui, para conferir se o descarte foi certo."
        />
      </div>

      {vagas.length === 0 ? (
        <p className="border-t border-zinc-100 px-4 py-10 text-center text-sm text-zinc-500 sm:px-6 dark:border-zinc-800 dark:text-zinc-400">
          Nenhuma vaga foi descartada nesta coleta.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-100 border-t border-zinc-100 dark:divide-zinc-800 dark:border-zinc-800">
          {vagas.map((vaga) => (
            <li
              key={vaga.linkedin_id}
              className="flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6"
            >
              <Monograma nome={vaga.empresa ?? vaga.titulo} />
              <span className="grid min-w-0 flex-1 gap-x-4 gap-y-0.5 md:grid-cols-[minmax(0,1fr)_12rem_5.5rem] md:items-center">
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {vaga.titulo}
                  </span>
                  <span className="block truncate text-sm text-zinc-500 dark:text-zinc-400">
                    {[vaga.empresa, vaga.local].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="truncate text-xs text-zinc-500 md:text-sm dark:text-zinc-400">
                  <span className="md:hidden">Busca: </span>
                  <span className="text-zinc-700 md:text-zinc-600 dark:text-zinc-300 md:dark:text-zinc-400">
                    {vaga.termo ?? '—'}
                  </span>
                  {vaga.data && (
                    <span className="md:hidden">
                      {' '}
                      · {formatarData(vaga.data)}
                    </span>
                  )}
                </span>
                <span className="hidden text-sm text-zinc-500 tabular-nums md:block dark:text-zinc-400">
                  {formatarData(vaga.data)}
                </span>
              </span>
              <a
                href={vaga.link}
                target="_blank"
                rel="noreferrer"
                aria-label={`Abrir “${vaga.titulo}” no LinkedIn`}
                className={`flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-blue-600 hover:bg-blue-50 sm:w-auto sm:px-3 dark:text-blue-400 dark:hover:bg-blue-500/10 ${FOCO}`}
              >
                <span className="hidden sm:inline">LinkedIn</span>
                <IconeExterno className="size-4" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
