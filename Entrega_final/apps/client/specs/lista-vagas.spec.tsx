import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ListaVagas } from '../src/components/admin/ListaVagas';
import { ESPERA_DA_BUSCA, esquecerListas } from '../src/lib/listaVagas';
import type { PaginaVagas, Resumo, Vaga } from '../src/lib/vagas';

// Simula a URL do Next: router.replace muda a query e useSearchParams re-renderiza
const mockNavegacao = { query: '', ouvintes: new Set<() => void>() };

jest.mock('next/navigation', () => {
  const { useMemo, useSyncExternalStore } = jest.requireActual('react');
  return {
    useRouter: () => ({
      replace: (url: string) => {
        mockNavegacao.query = url.split('?')[1] ?? '';
        mockNavegacao.ouvintes.forEach((avisar) => avisar());
      },
      back: jest.fn(),
    }),
    useSearchParams: () => {
      const query = useSyncExternalStore(
        (avisar: () => void) => {
          mockNavegacao.ouvintes.add(avisar);
          return () => mockNavegacao.ouvintes.delete(avisar);
        },
        () => mockNavegacao.query,
      );
      return useMemo(() => new URLSearchParams(query), [query]);
    },
    usePathname: () => '/',
  };
});

// O jsdom não tem IntersectionObserver; este guarda os observadores para o teste disparar
let observadores: {
  callback: IntersectionObserverCallback;
  elementos: Element[];
}[] = [];

class IntersectionObserverFalso {
  elementos: Element[] = [];
  constructor(public callback: IntersectionObserverCallback) {
    observadores.push(this);
  }
  observe(elemento: Element) {
    this.elementos.push(elemento);
  }
  disconnect() {
    observadores = observadores.filter((o) => o !== this);
  }
}

function rolarAteOFim() {
  act(() => {
    for (const o of [...observadores]) {
      o.callback(
        o.elementos.map((target) => ({
          isIntersecting: true,
          target,
        })) as IntersectionObserverEntry[],
        o as unknown as IntersectionObserver,
      );
    }
  });
}

function vaga(i: number, parcial: Partial<Vaga> = {}): Vaga {
  return {
    linkedin_id: String(1000 + i),
    titulo: `Desenvolvedor Python ${i}`,
    empresa: 'Acme',
    local: 'Recife, PE',
    // Datas decrescentes: a vaga 0 é a mais recente
    data: `2026-10-${String(28 - (i % 28)).padStart(2, '0')}`,
    link: `https://br.linkedin.com/jobs/view/x-${1000 + i}`,
    termo: 'dev',
    ti: true,
    area: 'Backend',
    nivel: null,
    modalidade: null,
    ...parcial,
  };
}

const VAGAS = [
  ...Array.from({ length: 22 }, (_, i) => vaga(i)),
  vaga(22, {
    titulo: 'Desenvolvedor React Sênior',
    area: 'Frontend',
    nivel: 'senior',
  }),
];

const RESUMO: Resumo = {
  gerado_em: '2026-10-26T16:00:00+00:00',
  local: 'Brazil',
  total_vagas: VAGAS.length,
  termos: ['dev'],
  areas: ['Backend', 'Frontend'],
  data_minima: '2026-10-01',
  data_maxima: '2026-10-28',
};

/** Faz o papel de GET /painel/vagas, só com os filtros que estes testes usam. */
function responder(query: string): PaginaVagas {
  const params = new URLSearchParams(query);
  const pagina = Number(params.get('pagina') ?? 1);
  const area = params.get('area');
  const busca = (params.get('busca') ?? '').toLowerCase();
  const achadas = VAGAS.filter(
    (v) => (!area || v.area === area) && v.titulo.toLowerCase().includes(busca),
  );
  return {
    vagas: achadas.slice((pagina - 1) * 20, pagina * 20),
    total: achadas.length,
    pagina,
    por_pagina: 20,
    contagens:
      pagina > 1
        ? null
        : {
            area: { Backend: 22, Frontend: 1 },
            nivel: { '': 22, senior: 1 },
            modalidade: { '': 23 },
            termo: { dev: 23 },
            dias: { '2026-10-28': 1 },
          },
  };
}

let foraDoAr = false;
const buscar = jest.fn(async (url: string, _opcoes?: RequestInit) => ({
  ok: !foraDoAr,
  status: foraDoAr ? 503 : 200,
  json: async () => responder(url.split('?')[1] ?? ''),
}));
const urls = () => buscar.mock.calls.map(([url]) => url);

const linhas = () =>
  within(screen.getByRole('list', { name: 'Vagas' })).getAllByRole('link');
const abrirLista = () =>
  render(<ListaVagas resumo={RESUMO} primeiraPagina={responder('')} />);
/** Deixa os timers e as respostas pendentes acontecerem */
const esperar = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const digitar = (value: string) =>
  fireEvent.change(screen.getByLabelText('Buscar vagas'), {
    target: { value },
  });

beforeEach(() => {
  jest.useFakeTimers();
  mockNavegacao.query = '';
  observadores = [];
  foraDoAr = false;
  buscar.mockClear();
  esquecerListas();
  sessionStorage.clear();
  global.fetch = buscar as unknown as typeof fetch;
  global.IntersectionObserver =
    IntersectionObserverFalso as unknown as typeof IntersectionObserver;
});
afterEach(() => jest.useRealTimers());

describe('ListaVagas', () => {
  it('mostra a primeira página que veio do servidor, sem buscar nada', async () => {
    abrirLista();
    await esperar();

    expect(linhas()).toHaveLength(20);
    expect(
      screen.getByText('23 vagas encontradas · mostrando 20'),
    ).toBeTruthy();
    expect(linhas()[0].getAttribute('href')).toBe('/vagas/1000');
    expect(buscar).not.toHaveBeenCalled();
  });

  it('busca a próxima página ao rolar até o fim e para quando acabam', async () => {
    abrirLista();
    rolarAteOFim();
    await esperar();

    expect(urls()).toEqual(['/api/vagas?pagina=2']);
    expect(linhas()).toHaveLength(23);
    expect(
      screen.queryByRole('button', { name: 'Carregar mais vagas' }),
    ).toBeNull();
  });

  it('o botão carrega mais vagas, sem pedir a mesma página duas vezes', async () => {
    abrirLista();
    fireEvent.click(
      screen.getByRole('button', { name: 'Carregar mais vagas' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Carregando…' }));
    rolarAteOFim();
    await esperar();

    expect(linhas()).toHaveLength(23);
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it('não repete uma vaga que mudou de página por causa de uma coleta', async () => {
    abrirLista();
    buscar.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        ...responder('pagina=2'),
        vagas: [VAGAS[19], ...VAGAS.slice(20)],
      }),
    });
    rolarAteOFim();
    await esperar();

    expect(linhas()).toHaveLength(23);
  });

  it('filtrar põe o filtro na URL e busca na API', async () => {
    abrirLista();
    fireEvent.click(screen.getByRole('button', { name: /^Área/ }));
    fireEvent.click(screen.getByRole('option', { name: /Frontend/ }));

    // Enquanto não chega, a lista anterior continua na tela
    expect(screen.getByText('Buscando vagas…')).toBeTruthy();
    expect(linhas()).toHaveLength(20);
    await esperar();

    expect(mockNavegacao.query).toBe('area=Frontend');
    expect(urls()).toEqual(['/api/vagas?area=Frontend']);
    expect(linhas()).toHaveLength(1);
    expect(screen.getByText('Desenvolvedor React Sênior')).toBeTruthy();
  });

  it('página pedida antes de filtrar não entra na lista filtrada', async () => {
    abrirLista();
    rolarAteOFim();
    fireEvent.click(screen.getByRole('button', { name: /^Área/ }));
    fireEvent.click(screen.getByRole('option', { name: /Frontend/ }));
    await esperar();

    expect(linhas()).toHaveLength(1);
  });

  it('o dropdown mostra quantas vagas cada opção traria', () => {
    abrirLista();
    fireEvent.click(screen.getByRole('button', { name: /^Área/ }));

    expect(
      screen.getByRole('option', { name: 'Todas as áreas 23' }),
    ).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Backend 22' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Frontend 1' })).toBeTruthy();
  });

  it('o × do filtro limpa só aquele filtro', async () => {
    mockNavegacao.query = 'area=Frontend&nivel=senior';
    abrirLista();
    fireEvent.click(
      screen.getByRole('button', { name: 'Limpar filtro de nível' }),
    );
    await esperar();

    expect(mockNavegacao.query).toBe('area=Frontend');
  });

  it('abre já filtrada pela URL, sem mostrar antes a lista sem filtro', async () => {
    mockNavegacao.query = 'area=Frontend';
    abrirLista();

    expect(screen.queryByRole('list', { name: 'Vagas' })).toBeNull();
    await esperar();

    expect(linhas()).toHaveLength(1);
  });

  it('ao digitar, espera uma pausa e faz uma busca só', async () => {
    abrirLista();
    for (const texto of ['r', 're', 'react']) {
      digitar(texto);
      await esperar(50);
    }
    expect(buscar).not.toHaveBeenCalled();
    await esperar(ESPERA_DA_BUSCA);

    expect(urls()).toEqual(['/api/vagas?busca=react']);
    expect(linhas()).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(mockNavegacao.query).toBe('');
    expect(
      (screen.getByLabelText('Buscar vagas') as HTMLInputElement).value,
    ).toBe('');
    expect(linhas()).toHaveLength(20);
  });

  it('avisa quando nenhuma vaga bate com os filtros', async () => {
    abrirLista();
    digitar('cobol');
    await esperar(ESPERA_DA_BUSCA);

    expect(screen.getByText('Nenhuma vaga com esses filtros.')).toBeTruthy();
  });

  it('se a API falhar ao filtrar, avisa e deixa tentar de novo', async () => {
    foraDoAr = true;
    mockNavegacao.query = 'area=Frontend';
    abrirLista();
    await esperar();
    expect(screen.getByText('Não foi possível buscar as vagas.')).toBeTruthy();

    foraDoAr = false;
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await esperar();
    expect(linhas()).toHaveLength(1);
  });

  it('se a API falhar ao carregar mais, mantém a lista e não insiste sozinha', async () => {
    foraDoAr = true;
    abrirLista();
    rolarAteOFim();
    await esperar();
    rolarAteOFim();
    await esperar();

    expect(buscar).toHaveBeenCalledTimes(1);
    expect(linhas()).toHaveLength(20);

    foraDoAr = false;
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await esperar();
    expect(linhas()).toHaveLength(23);
  });

  it('lembra as vagas carregadas ao voltar do detalhe', async () => {
    const { unmount } = abrirLista();
    rolarAteOFim();
    await esperar();
    unmount();

    abrirLista();

    expect(linhas()).toHaveLength(23);
    expect(buscar).toHaveBeenCalledTimes(1);
  });
});
