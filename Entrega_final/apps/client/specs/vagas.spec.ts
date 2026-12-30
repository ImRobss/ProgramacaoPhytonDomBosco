import {
  buscarVaga,
  contarPor,
  FILTROS_INICIAIS,
  filtrosDaUrl,
  filtrosParaUrl,
  formatarData,
  normalizar,
  partesDestacadas,
  temFiltroAtivo,
  type Vaga,
  vagasDescartadas,
} from '../src/lib/vagas';

let proximoId = 1;

function vaga(parcial: Partial<Vaga>): Vaga {
  return {
    linkedin_id: String(proximoId++),
    titulo: 'Desenvolvedor',
    empresa: 'Acme',
    local: 'São Paulo, SP',
    data: '2026-10-22',
    link: 'https://br.linkedin.com/jobs/view/x-1',
    termo: 'dev',
    ti: true,
    area: 'Backend',
    nivel: null,
    modalidade: null,
    ...parcial,
  };
}

const VAGAS = [
  vaga({
    titulo: 'Desenvolvedor Python Sênior',
    nivel: 'senior',
    modalidade: 'remoto',
    data: '2026-10-01',
  }),
  vaga({
    titulo: 'Desenvolvedor React Pleno',
    area: 'Frontend',
    nivel: 'pleno',
    termo: 'front',
  }),
  vaga({
    titulo: 'Engenheiro de Dados',
    area: 'Dados',
    empresa: 'Dados SA',
    data: null,
  }),
  vaga({
    titulo: 'Analista Financeiro',
    ti: false,
    area: null,
    termo: 'financeiro',
    data: '2026-10-25',
  }),
];

const titulos = (vagas: Vaga[]) => vagas.map((v) => v.titulo);

it('as descartadas ficam separadas para a visão geral', () => {
  expect(titulos(vagasDescartadas(VAGAS))).toEqual(['Analista Financeiro']);
});

describe('busca na descrição', () => {
  it('vai e volta pela URL', () => {
    const filtros = { ...FILTROS_INICIAIS, busca: 'docker', naDescricao: true };

    expect(filtrosParaUrl(filtros)).toBe('busca=docker&naDescricao=1');
    expect(
      filtrosDaUrl(new URLSearchParams('busca=docker&naDescricao=1')),
    ).toEqual(filtros);
  });

  it('sozinha não conta como filtro ativo', () => {
    expect(temFiltroAtivo({ ...FILTROS_INICIAIS, naDescricao: true })).toBe(
      false,
    );
  });
});

describe('filtros na URL', () => {
  it('a URL fica vazia com os filtros padrão', () => {
    expect(filtrosParaUrl(FILTROS_INICIAIS)).toBe('');
  });

  it('ida e volta pela URL preserva os filtros', () => {
    const filtros = {
      ...FILTROS_INICIAIS,
      area: 'Segurança da Informação',
      nivel: 'senior' as const,
      busca: 'cyber',
      ordem: 'titulo' as const,
    };

    expect(filtrosDaUrl(new URLSearchParams(filtrosParaUrl(filtros)))).toEqual(
      filtros,
    );
  });

  it('ignora valores inválidos na URL', () => {
    const filtros = filtrosDaUrl(
      new URLSearchParams('nivel=chefe&situacao=x&ordem=y'),
    );

    expect(filtros).toEqual(FILTROS_INICIAIS);
  });

  it('ordem sozinha não conta como filtro ativo', () => {
    expect(temFiltroAtivo({ ...FILTROS_INICIAIS, ordem: 'titulo' })).toBe(
      false,
    );
    expect(temFiltroAtivo({ ...FILTROS_INICIAIS, area: 'Dados' })).toBe(true);
  });
});

describe('utilitários', () => {
  it('conta por um campo na ordem dada, incluindo valores sem vagas', () => {
    expect(
      contarPor(VAGAS, ['Backend', 'Mobile', null], (v) => v.area),
    ).toEqual([
      { valor: 'Backend', total: 1 },
      { valor: 'Mobile', total: 0 },
      { valor: null, total: 1 },
    ]);
  });

  it('busca uma vaga pelo id', () => {
    expect(buscarVaga(VAGAS, VAGAS[2].linkedin_id)?.titulo).toBe(
      'Engenheiro de Dados',
    );
    expect(buscarVaga(VAGAS, 'nao-existe')).toBeUndefined();
  });

  it('normaliza acentos e maiúsculas', () => {
    expect(normalizar('Sênior Híbrido')).toBe('senior hibrido');
  });

  it('formata a data no padrão brasileiro', () => {
    expect(formatarData('2026-10-22')).toBe('22/10/2026');
    expect(formatarData(null)).toBeNull();
  });
});

describe('partesDestacadas', () => {
  it('marca o trecho buscado ignorando acentos e maiúsculas', () => {
    expect(partesDestacadas('Desenvolvedor Sênior', 'senior')).toEqual([
      { texto: 'Desenvolvedor ', destaque: false },
      { texto: 'Sênior', destaque: true },
    ]);
  });

  it('marca todas as ocorrências', () => {
    expect(
      partesDestacadas('Dev Java / java', 'JAVA').filter((p) => p.destaque),
    ).toHaveLength(2);
  });

  it('sem busca ou sem achado devolve o texto inteiro', () => {
    expect(partesDestacadas('Backend', '  ')).toEqual([
      { texto: 'Backend', destaque: false },
    ]);
    expect(partesDestacadas('Backend', 'cobol')).toEqual([
      { texto: 'Backend', destaque: false },
    ]);
  });
});

describe('filtro por data de publicação', () => {
  it('vai e volta pela URL e corrige o intervalo invertido', () => {
    const filtros = filtrosDaUrl(
      new URLSearchParams('de=2026-10-26&ate=2026-10-01'),
    );
    expect([filtros.de, filtros.ate]).toEqual(['2026-10-01', '2026-10-26']);
    expect(filtrosParaUrl(filtros)).toBe('de=2026-10-01&ate=2026-10-26');
    expect(temFiltroAtivo(filtros)).toBe(true);
    expect(filtrosDaUrl(new URLSearchParams('de=ontem')).de).toBeNull();
    expect(filtrosDaUrl(new URLSearchParams('de=2026-02-31')).de).toBeNull();
    expect(filtrosDaUrl(new URLSearchParams('de=2026-13-01')).de).toBeNull();
  });
});
