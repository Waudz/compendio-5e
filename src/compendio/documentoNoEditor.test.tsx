// @vitest-environment jsdom
// Pedido de 11/12: a imagem pronta escolhida aparece na caixa de imagem.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SeletorRetrato } from '../ui/SeletorRetrato';

afterEach(cleanup);

describe('caixa de imagem', () => {
  const comum = { rotulo: 'Imagem', rotuloDoArquivo: 'arquivo', accept: 'image/png', onArquivo: () => {}, imagem: <img src="data:," alt="capa escolhida"/> };
  it('mostra a capa escolhida mesmo sem foto própria, sem oferecer enquadrar ou remover', () => {
    render(<SeletorRetrato {...comum} temImagem={false} mostrarPrevia/>);
    expect(screen.getByAltText('capa escolhida')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Remover imagem' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('sem o pedido de prévia, continua no espaço vazio', () => {
    render(<SeletorRetrato {...comum} temImagem={false}/>);
    expect(screen.queryByAltText('capa escolhida')).toBeNull();
  });
});
