'use client';

import { useEffect, useRef, useState } from 'react';
import type { Contagens, PaginaVagas, Vaga } from './vagas';

/** Tempo sem digitar até a busca ir para a API */
export const ESPERA_DA_BUSCA = 250;

interface Lista {
  consulta: string;
  vagas: Vaga[];
  total: number;
  /** Última página carregada */
  pagina: number;
  porPagina: number;
  contagens: Contagens | null;
}

/**
 * Listas já carregadas nesta aba, por combinação de filtros. É o que faz a volta do detalhe
 * mostrar a lista do mesmo tamanho na hora, para o navegador restaurar a rolagem. Só é
 * preenchida em efeitos, que não rodam no servidor.
 */
const carregadas = new Map<string, { lista: Lista; em: number }>();
const VALIDADE = 10 * 60 * 1000;

export function esquecerListas() {
  carregadas.clear();
}

function lembrada(consulta: string): Lista | null {
  const guardada = carregadas.get(consulta);
  return guardada && Date.now() - guardada.em < VALIDADE
    ? guardada.lista
    : null;
}

function daPagina(consulta: string, p: PaginaVagas): Lista {
  return {
    consulta,
    vagas: p.vagas,
    total: p.total,
    pagina: p.pagina,
    porPagina: p.por_pagina,
    contagens: p.contagens,
  };
}

async function buscarPagina(
  consulta: string,
  pagina: number,
  signal: AbortSignal,
): Promise<PaginaVagas> {
  const params = new URLSearchParams(consulta);
  if (pagina > 1) params.set('pagina', String(pagina));
  const query = params.toString();
  const resposta = await fetch(`/api/vagas${query ? `?${query}` : ''}`, {
    signal,
  });
  if (!resposta.ok) throw new Error(`A API respondeu ${resposta.status}`);
  return resposta.json();
}

/**
 * A lista de vagas de uma combinação de filtros (a query da URL), página por página.
 * Enquanto a próxima combinação carrega, continua devolvendo a anterior com `atualizando`.
 */
export function useListaVagas(consulta: string, primeiraPagina: PaginaVagas) {
  const pronta = (c: string) =>
    lembrada(c) ?? (c === '' ? daPagina('', primeiraPagina) : null);

  const [lista, setLista] = useState<Lista | null>(() => pronta(consulta));
  const [erro, setErro] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [consultaVista, setConsultaVista] = useState(consulta);
  const pedido = useRef<AbortController | null>(null);
  const buscaAnterior = useRef(new URLSearchParams(consulta).get('busca'));

  // Filtros mudaram: se a lista nova já está pronta, troca antes de desenhar
  if (consultaVista !== consulta) {
    setConsultaVista(consulta);
    setErro(false);
    setCarregandoMais(false);
    const nova = pronta(consulta);
    if (nova) setLista(nova);
  }

  const atualizada = lista?.consulta === consulta;

  useEffect(() => {
    const busca = new URLSearchParams(consulta).get('busca');
    const digitando = busca !== buscaAnterior.current;
    buscaAnterior.current = busca;
    if (atualizada) return;

    const controle = new AbortController();
    const relogio = setTimeout(
      () => {
        buscarPagina(consulta, 1, controle.signal).then(
          (p) => {
            if (!controle.signal.aborted) setLista(daPagina(consulta, p));
          },
          () => {
            if (!controle.signal.aborted) setErro(true);
          },
        );
      },
      digitando ? ESPERA_DA_BUSCA : 0,
    );
    return () => {
      clearTimeout(relogio);
      controle.abort();
    };
  }, [consulta, atualizada, tentativa]);

  // Uma página pedida para os filtros antigos não pode entrar na lista nova
  useEffect(() => () => pedido.current?.abort(), [consulta]);

  useEffect(() => {
    if (lista) carregadas.set(lista.consulta, { lista, em: Date.now() });
  }, [lista]);

  const temMais =
    atualizada &&
    lista !== null &&
    lista.pagina * lista.porPagina < lista.total;

  function carregarMais() {
    if (!temMais || !lista || carregandoMais) return;
    const controle = new AbortController();
    pedido.current = controle;
    setErro(false);
    setCarregandoMais(true);
    buscarPagina(consulta, lista.pagina + 1, controle.signal).then(
      (p) => {
        if (controle.signal.aborted) return;
        setCarregandoMais(false);
        setLista((atual) => {
          if (atual?.consulta !== consulta) return atual;
          // Uma coleta no meio da rolagem empurra vagas para a página seguinte
          const vistas = new Set(atual.vagas.map((v) => v.linkedin_id));
          return {
            ...atual,
            vagas: [
              ...atual.vagas,
              ...p.vagas.filter((v) => !vistas.has(v.linkedin_id)),
            ],
            total: p.total,
            pagina: p.pagina,
          };
        });
      },
      () => {
        if (controle.signal.aborted) return;
        setCarregandoMais(false);
        setErro(true);
      },
    );
  }

  return {
    vagas: lista?.vagas ?? [],
    total: lista?.total ?? 0,
    pagina: lista?.pagina ?? 0,
    contagens: lista?.contagens ?? null,
    /** Nada para mostrar ainda (link que já abre filtrado) */
    carregando: lista === null && !erro,
    /** Mostrando a lista dos filtros anteriores enquanto a nova não chega */
    atualizando: lista !== null && !atualizada && !erro,
    /** Os filtros mudaram e a lista nova não veio */
    falhou: erro && !atualizada,
    /** Só a página seguinte falhou */
    falhouMais: erro && atualizada,
    carregandoMais,
    temMais,
    carregarMais,
    tentarDeNovo: () => {
      setErro(false);
      setTentativa((n) => n + 1);
    },
  };
}
