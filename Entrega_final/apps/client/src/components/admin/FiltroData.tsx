'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { IconeCalendario, IconeSeta, IconeVoltar, IconeX } from './icones';

// Datas sempre como texto AAAA-MM-DD e contas em UTC: assim o fuso do navegador nunca
// empurra um dia para o anterior.

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const SEMANA_NOME = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
];

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (ano: number, mes: number, dia: number) =>
  `${ano}-${pad(mes + 1)}-${pad(dia)}`;

function partes(data: string) {
  const [ano, mes, dia] = data.split('-').map(Number);
  return { ano, mes: mes - 1, dia };
}

function somarDias(data: string, dias: number): string {
  const { ano, mes, dia } = partes(data);
  const d = new Date(Date.UTC(ano, mes, dia + dias));
  return iso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

function curta(data: string, comAno: boolean) {
  const { ano, mes, dia } = partes(data);
  return comAno
    ? `${pad(dia)}/${pad(mes + 1)}/${ano}`
    : `${pad(dia)}/${pad(mes + 1)}`;
}

/** "26/10/2026" para um dia; "01/10 – 26/10/2026" para um intervalo. */
export function descreverPeriodo(de: string, ate: string): string {
  if (de === ate) return curta(de, true);
  const mesmoAno = de.slice(0, 4) === ate.slice(0, 4);
  return `${curta(de, !mesmoAno)} – ${curta(ate, true)}`;
}

type Mes = { ano: number; mes: number };
const chaveMes = ({ ano, mes }: Mes) => ano * 12 + mes;
const deChave = (chave: number): Mes => ({
  ano: Math.floor(chave / 12),
  mes: chave % 12,
});

/**
 * Filtro por data de publicação com um calendário. Um toque escolhe um dia só; um segundo
 * toque em outro dia transforma a escolha num intervalo. O filtro já vale a cada toque.
 */
export function FiltroData({
  de,
  ate,
  aoMudar,
  vagasPorDia,
  referencia,
  minimo,
}: {
  de: string | null;
  ate: string | null;
  aoMudar: (de: string | null, ate: string | null) => void;
  /** Quantas vagas cada dia traria, com os outros filtros mantidos */
  vagasPorDia: Map<string, number>;
  /** Dia em que a coleta foi feita: base dos atalhos ("últimos 7 dias") */
  referencia: string;
  /** Data da vaga mais antiga, para não navegar para meses vazios */
  minimo: string;
}) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [alinharDireita, setAlinharDireita] = useState(false);
  const [mesVisivel, setMesVisivel] = useState<Mes>(() =>
    partes(ate ?? referencia),
  );
  const [foco, setFoco] = useState(ate ?? referencia);
  const [passando, setPassando] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const grade = useRef<HTMLDivElement>(null);

  const filtrando = de !== null && ate !== null;
  const umDiaEscolhido = filtrando && de === ate;

  function abrir() {
    const alvo = ate ?? referencia;
    setMesVisivel(partes(alvo));
    setFoco(alvo);
    // Perto da borda direita da tela, o calendário abre para a esquerda
    const caixa = raiz.current?.getBoundingClientRect();
    setAlinharDireita(
      Boolean(caixa && caixa.left + 344 > window.innerWidth - 16),
    );
    setAberto(true);
  }

  function fechar(devolverFoco = true) {
    setAberto(false);
    setPassando(null);
    if (devolverFoco) botao.current?.focus();
  }

  function escolherDia(dia: string) {
    setFoco(dia);
    if (umDiaEscolhido && dia !== de) {
      // Segundo toque: vira intervalo, na ordem certa mesmo que o dia seja anterior
      aoMudar(dia < de ? dia : de, dia < de ? de : dia);
    } else {
      aoMudar(dia, dia);
    }
  }

  function atalho(inicio: string, fim: string) {
    aoMudar(inicio, fim);
    setMesVisivel(partes(fim));
    setFoco(fim);
  }

  // Fecha ao clicar fora; foca o dia ativo ao abrir
  useEffect(() => {
    if (!aberto) return;
    grade.current
      ?.querySelector<HTMLButtonElement>('[tabindex="0"]')
      ?.focus({ preventScroll: true });
    const aoClicarFora = (e: MouseEvent) => {
      if (!raiz.current?.contains(e.target as Node)) fechar(false);
    };
    document.addEventListener('mousedown', aoClicarFora);
    return () => document.removeEventListener('mousedown', aoClicarFora);
  }, [aberto]);

  // Setas mudam o dia em foco; o foco do DOM acompanha
  useEffect(() => {
    if (!aberto) return;
    grade.current
      ?.querySelector<HTMLButtonElement>(`[data-dia="${foco}"]`)
      ?.focus({ preventScroll: true });
  }, [aberto, foco, mesVisivel]);

  // No celular o calendário sobe de baixo: trava a rolagem da página atrás dele
  useEffect(() => {
    if (!aberto || typeof window.matchMedia !== 'function') return;
    if (!window.matchMedia('(max-width: 639px)').matches) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [aberto]);

  function aoTeclarNaGrade(e: React.KeyboardEvent) {
    const passos: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    if (e.key in passos) {
      e.preventDefault();
      const novo = somarDias(foco, passos[e.key]);
      setFoco(novo);
      setMesVisivel(partes(novo));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      fechar();
    }
  }

  const minimoMes = chaveMes(partes(minimo));
  const maximoMes = chaveMes(partes(referencia));
  const atual = chaveMes(mesVisivel);
  const mudarMes = (delta: number) => {
    const novo = deChave(atual + delta);
    setMesVisivel(novo);
    setFoco(iso(novo.ano, novo.mes, 1));
  };

  // Intervalo desenhado: o escolhido, ou a prévia enquanto o mouse passa sobre um 2º dia
  let inicio = de;
  let fim = ate;
  if (umDiaEscolhido && passando && passando !== de) {
    [inicio, fim] = passando < de ? [passando, de] : [de, passando];
  }

  const totalNoPeriodo = filtrando
    ? [...vagasPorDia].reduce(
        (soma, [dia, n]) => (dia >= de && dia <= ate ? soma + n : soma),
        0,
      )
    : 0;

  const { ano, mes } = mesVisivel;
  const diasNoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  const vazios = new Date(Date.UTC(ano, mes, 1)).getUTCDay();
  const primeiroDoMes = iso(partes(referencia).ano, partes(referencia).mes, 1);
  const mesPassado = partes(somarDias(primeiroDoMes, -1));

  const ATALHOS: { rotulo: string; de: string; ate: string }[] = [
    { rotulo: 'Dia da coleta', de: referencia, ate: referencia },
    {
      rotulo: 'Últimos 7 dias',
      de: somarDias(referencia, -6),
      ate: referencia,
    },
    {
      rotulo: 'Últimos 30 dias',
      de: somarDias(referencia, -29),
      ate: referencia,
    },
    { rotulo: 'Este mês', de: primeiroDoMes, ate: referencia },
    {
      rotulo: 'Mês passado',
      de: iso(mesPassado.ano, mesPassado.mes, 1),
      ate: somarDias(primeiroDoMes, -1),
    },
  ];

  return (
    <div ref={raiz} className="relative shrink-0">
      <div
        className={`flex h-10 items-center rounded-xl border text-sm whitespace-nowrap transition-colors ${
          filtrando
            ? 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-500/10 dark:text-blue-200'
            : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-900'
        } ${aberto ? 'ring-4 ring-blue-500/15' : ''}`}
      >
        <button
          ref={botao}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={aberto}
          aria-controls={`${id}-calendario`}
          aria-label={`Data de publicação: ${filtrando ? descreverPeriodo(de, ate) : 'qualquer data'}`}
          onClick={() => (aberto ? fechar() : abrir())}
          className="flex h-full items-center gap-1.5 rounded-xl pr-2.5 pl-3 outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <IconeCalendario
            className={`size-4 ${filtrando ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400'}`}
          />
          <span
            className={
              filtrando
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }
          >
            Publicação{filtrando && ':'}
          </span>
          {filtrando && (
            <span className="font-medium tabular-nums">
              {descreverPeriodo(de, ate)}
            </span>
          )}
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            className={`size-4 opacity-60 transition-transform ${aberto ? 'rotate-180' : ''}`}
          >
            <path
              d="M4 6l4 4 4-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {filtrando && (
          <button
            type="button"
            aria-label="Limpar filtro de data"
            onClick={() => aoMudar(null, null)}
            className="mr-1 -ml-1 flex size-7 items-center justify-center rounded-lg text-blue-500 outline-none hover:bg-blue-100 hover:text-blue-800 focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400 dark:hover:bg-blue-900 dark:hover:text-blue-100"
          >
            <IconeX className="size-4" />
          </button>
        )}
      </div>

      {aberto && (
        <>
          <div
            aria-hidden="true"
            onClick={() => fechar(false)}
            className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-[2px] transition-opacity duration-150 starting:opacity-0 sm:hidden"
          />
          <div
            id={`${id}-calendario`}
            role="dialog"
            aria-label="Filtrar por data de publicação"
            className={`fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-auto overscroll-contain rounded-t-3xl border border-zinc-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl transition-transform duration-200 ease-out starting:translate-y-full sm:absolute sm:inset-x-auto sm:bottom-auto sm:z-30 sm:mt-1.5 sm:w-[21.5rem] sm:max-h-none sm:overflow-visible sm:rounded-2xl sm:pb-0 sm:shadow-lg sm:shadow-zinc-900/10 sm:transition-none sm:starting:translate-y-0 dark:border-zinc-700 dark:bg-zinc-900 dark:shadow-black/40 ${
              alinharDireita ? 'sm:right-0' : 'sm:left-0'
            }`}
          >
            <span
              aria-hidden="true"
              className="mx-auto mt-2 block h-1 w-10 rounded-full bg-zinc-300 sm:hidden dark:bg-zinc-700"
            />

            {/* Atalhos */}
            <div className="flex gap-1.5 overflow-x-auto px-4 pt-3 pb-1 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
              {ATALHOS.map((a) => {
                const ativo = de === a.de && ate === a.ate;
                return (
                  <button
                    key={a.rotulo}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => atalho(a.de, a.ate)}
                    className={`h-8 shrink-0 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      ativo
                        ? 'bg-blue-600 text-white dark:bg-blue-500'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {a.rotulo}
                  </button>
                );
              })}
            </div>

            {/* Mês */}
            <div className="flex items-center justify-between px-4 pt-3">
              <button
                type="button"
                aria-label="Mês anterior"
                disabled={atual <= minimoMes}
                onClick={() => mudarMes(-1)}
                className="flex size-9 items-center justify-center rounded-lg text-zinc-600 outline-none hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-30 disabled:hover:bg-transparent dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <IconeVoltar className="size-4" />
              </button>
              <p
                aria-live="polite"
                className="text-sm font-semibold capitalize"
              >
                {MESES[mes]} {ano}
              </p>
              <button
                type="button"
                aria-label="Próximo mês"
                disabled={atual >= maximoMes}
                onClick={() => mudarMes(1)}
                className="flex size-9 items-center justify-center rounded-lg text-zinc-600 outline-none hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-30 disabled:hover:bg-transparent dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <IconeSeta className="size-4" />
              </button>
            </div>

            {/* Dias */}
            <div className="px-3 pt-2 pb-1">
              <div
                aria-hidden="true"
                className="grid grid-cols-7 text-center text-[0.6875rem] font-medium text-zinc-400 dark:text-zinc-500"
              >
                {SEMANA.map((d, i) => (
                  <span key={i} className="py-1">
                    {d}
                  </span>
                ))}
              </div>
              <div
                ref={grade}
                role="group"
                aria-label={`Dias de ${MESES[mes]} de ${ano}`}
                onKeyDown={aoTeclarNaGrade}
                onMouseLeave={() => setPassando(null)}
                className="grid grid-cols-7 gap-y-1"
              >
                {Array.from({ length: vazios }, (_, i) => (
                  <span key={`v${i}`} />
                ))}
                {Array.from({ length: diasNoMes }, (_, i) => {
                  const dia = iso(ano, mes, i + 1);
                  const total = vagasPorDia.get(dia) ?? 0;
                  const ponta = dia === inicio || dia === fim;
                  const dentro =
                    inicio !== null &&
                    fim !== null &&
                    dia > inicio &&
                    dia < fim;
                  const intervalo = inicio !== fim;
                  const semana = new Date(
                    Date.UTC(ano, mes, i + 1),
                  ).getUTCDay();
                  const depoisDaColeta = dia > referencia;
                  return (
                    <div
                      key={dia}
                      className={`relative flex justify-center ${
                        dentro ? 'bg-blue-50 dark:bg-blue-500/10' : ''
                      } ${
                        intervalo && dia === inicio
                          ? 'bg-linear-to-r from-transparent from-50% to-blue-50 to-50% dark:to-blue-500/10'
                          : ''
                      } ${
                        intervalo && dia === fim
                          ? 'bg-linear-to-l from-transparent from-50% to-blue-50 to-50% dark:to-blue-500/10'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        data-dia={dia}
                        tabIndex={dia === foco ? 0 : -1}
                        disabled={depoisDaColeta}
                        aria-pressed={ponta || dentro}
                        aria-label={`${i + 1} de ${MESES[mes]} de ${ano}, ${SEMANA_NOME[semana]}: ${
                          total === 1 ? '1 vaga' : `${total} vagas`
                        }`}
                        onClick={() => escolherDia(dia)}
                        onMouseEnter={() => setPassando(dia)}
                        className={`relative flex size-10 flex-col items-center justify-center rounded-full text-sm tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-25 sm:size-9 ${
                          ponta
                            ? 'bg-blue-600 font-semibold text-white dark:bg-blue-500'
                            : total > 0
                              ? 'font-medium text-zinc-900 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800'
                              : 'text-zinc-400 hover:bg-zinc-100 dark:text-zinc-600 dark:hover:bg-zinc-800'
                        } ${dia === referencia && !ponta ? 'ring-1 ring-zinc-300 ring-inset dark:ring-zinc-600' : ''}`}
                      >
                        {i + 1}
                        {/* Ponto embaixo do número: há vagas publicadas neste dia */}
                        {total > 0 && (
                          <span
                            aria-hidden="true"
                            className={`absolute bottom-1 size-1 rounded-full ${
                              ponta ? 'bg-white/80' : 'bg-blue-500'
                            }`}
                          />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Resumo */}
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-zinc-100 px-4 py-3 dark:border-zinc-800">
              <p className="min-w-0 text-xs text-zinc-500 dark:text-zinc-400">
                {filtrando ? (
                  <>
                    <span className="font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
                      {totalNoPeriodo === 1
                        ? '1 vaga'
                        : `${totalNoPeriodo} vagas`}
                    </span>
                    {umDiaEscolhido
                      ? ' neste dia · toque em outro dia para escolher um período'
                      : ` de ${descreverPeriodo(de, ate)}`}
                  </>
                ) : (
                  'Toque num dia, ou em dois para escolher um período'
                )}
              </p>
              <div className="flex shrink-0 gap-1">
                {filtrando && (
                  <button
                    type="button"
                    onClick={() => aoMudar(null, null)}
                    className="h-9 rounded-lg px-3 text-sm font-medium text-zinc-600 outline-none hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Limpar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fechar()}
                  className="h-9 rounded-lg bg-zinc-900 px-3 text-sm font-medium text-white outline-none hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  Pronto
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
