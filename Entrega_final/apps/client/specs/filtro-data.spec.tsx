import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  descreverPeriodo,
  FiltroData,
} from '../src/components/admin/FiltroData';

const VAGAS_POR_DIA = new Map([
  ['2026-10-10', 2],
  ['2026-10-20', 3],
  ['2026-10-26', 5],
]);

function FiltroControlado() {
  const [periodo, setPeriodo] = useState<[string | null, string | null]>([
    null,
    null,
  ]);
  return (
    <>
      <FiltroData
        de={periodo[0]}
        ate={periodo[1]}
        aoMudar={(de, ate) => setPeriodo([de, ate])}
        vagasPorDia={VAGAS_POR_DIA}
        referencia="2026-10-26"
        minimo="2026-01-05"
      />
      <p data-testid="periodo">{periodo.join(' a ')}</p>
    </>
  );
}

const abrir = () =>
  fireEvent.click(screen.getByRole('button', { name: /^Data de publicação/ }));
const dia = (n: number) =>
  screen.getByRole('button', { name: new RegExp(`^${n} de outubro de 2026`) });
const periodo = () => screen.getByTestId('periodo').textContent;

describe('FiltroData', () => {
  it('abre o calendário no mês da coleta', () => {
    render(<FiltroControlado />);
    abrir();

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('outubro 2026')).toBeTruthy();
    expect(dia(26).getAttribute('aria-label')).toContain('5 vagas');
  });

  it('um toque escolhe um dia; o segundo vira período', () => {
    render(<FiltroControlado />);
    abrir();

    fireEvent.click(dia(20));
    expect(periodo()).toBe('2026-10-20 a 2026-10-20');

    // Dia anterior ao primeiro: o período sai na ordem certa
    fireEvent.click(dia(10));
    expect(periodo()).toBe('2026-10-10 a 2026-10-20');
    expect(screen.getByText('5 vagas')).toBeTruthy();

    // Com o período completo, um novo toque recomeça com um dia só
    fireEvent.click(dia(26));
    expect(periodo()).toBe('2026-10-26 a 2026-10-26');
  });

  it('atalhos e o botão de limpar', () => {
    render(<FiltroControlado />);
    abrir();

    fireEvent.click(screen.getByRole('button', { name: 'Últimos 7 dias' }));
    expect(periodo()).toBe('2026-10-20 a 2026-10-26');

    fireEvent.click(
      screen.getByRole('button', { name: 'Limpar filtro de data' }),
    );
    expect(periodo()).toBe(' a ');
  });

  it('navega entre os meses, sem passar do mês da coleta', () => {
    render(<FiltroControlado />);
    abrir();

    expect(
      (screen.getByRole('button', { name: 'Próximo mês' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(screen.getByText('setembro 2026')).toBeTruthy();
  });

  it('Esc fecha o calendário', () => {
    render(<FiltroControlado />);
    abrir();

    fireEvent.keyDown(dia(26), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('descreve o período de forma curta', () => {
    expect(descreverPeriodo('2026-10-26', '2026-10-26')).toBe('26/10/2026');
    expect(descreverPeriodo('2026-10-01', '2026-10-26')).toBe(
      '01/10 – 26/10/2026',
    );
    expect(descreverPeriodo('2025-12-20', '2026-01-05')).toBe(
      '20/12/2025 – 05/01/2026',
    );
  });
});
