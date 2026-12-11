// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { JanelaDeBase } from './SeletorBase';

describe('seletor de equipamento base', () => {
  it('pesquisa e filtra só entre as bases compatíveis e devolve a escolhida', () => {
    const escolher = vi.fn();
    render(<JanelaDeBase itemId="weapon-1" onEscolher={escolher} onFechar={() => {}}/>);
    const lista = () => within(screen.getByRole('list', { name: 'Bases compatíveis' })).queryAllByRole('listitem').length;
    const todas = lista();
    fireEvent.change(screen.getByLabelText('Tipo de dano'), { target: { value: 'slashing' } });
    expect(lista()).toBeLessThan(todas);
    expect(screen.queryByLabelText('Tipo de armadura')).toBeNull();
    fireEvent.change(screen.getByLabelText('Pesquisar equipamento base'), { target: { value: 'cimitarra' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cimitarra' }));
    expect(escolher).toHaveBeenCalledWith('scimitar');
  });
});
