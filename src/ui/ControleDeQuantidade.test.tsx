// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ControleDeQuantidade } from './ControleDeQuantidade';

beforeEach(() => vi.useFakeTimers());
afterEach(() => { cleanup(); vi.useRealTimers(); });

const montar = (props: Partial<Parameters<typeof ControleDeQuantidade>[0]> = {}) => {
  const onAjustar = vi.fn(), onZerar = vi.fn();
  const r = render(<ControleDeQuantidade valor={5} max={99} rotulo="Tocha" onAjustar={onAjustar} onZerar={onZerar} {...props}/>);
  return { onAjustar, onZerar, ...r, campo: screen.getByLabelText('Quantidade: Tocha') as HTMLInputElement };
};

it('cliques seguidos viram um único ajuste', () => {
  const { onAjustar, campo } = montar();
  for (let n = 0; n < 3; n++) fireEvent.click(screen.getByLabelText('Aumentar Tocha'));
  expect(campo.value).toBe('8');
  expect(onAjustar).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(700); });
  expect(onAjustar.mock.calls).toEqual([[3]]);
});

it('digitar define o valor; zero pede confirmação em vez de descartar', () => {
  const { onAjustar, onZerar, campo } = montar();
  fireEvent.change(campo, { target: { value: '12' } }); fireEvent.blur(campo);
  expect(onAjustar).toHaveBeenLastCalledWith(7);
  fireEvent.change(campo, { target: { value: '0' } }); fireEvent.blur(campo);
  expect(onZerar).toHaveBeenCalledTimes(1);
  expect(onAjustar).toHaveBeenCalledTimes(1);
});

it('não passa do mínimo nem do máximo, e o ajuste em espera é gravado ao sair', () => {
  const { onAjustar, unmount } = montar({ valor: 1, max: 1 });
  expect((screen.getByLabelText('Diminuir Tocha') as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByLabelText('Aumentar Tocha') as HTMLButtonElement).disabled).toBe(true);
  unmount(); expect(onAjustar).not.toHaveBeenCalled();
  const outro = montar();
  fireEvent.click(screen.getByLabelText('Diminuir Tocha')); outro.unmount();
  expect(outro.onAjustar).toHaveBeenCalledWith(-1);
});
