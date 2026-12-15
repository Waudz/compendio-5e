// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Modal } from "./Modal";
import { consumirVoltar } from "../voltarInterno";

describe("Voltar do aparelho com uma janela aberta", () => {
  afterEach(cleanup);
  it("fecha a janela e consome o Voltar (a tela de baixo não é trocada)", () => {
    const fechar = vi.fn();
    render(<Modal titulo="Item" onFechar={fechar}><p>conteúdo</p></Modal>);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(consumirVoltar()).toBe(true);
    expect(fechar).toHaveBeenCalledTimes(1);
  });
  it("sem janela aberta, o Voltar segue para a tela", () => {
    const { unmount } = render(<Modal titulo="Item" onFechar={() => {}}><p>x</p></Modal>);
    unmount();
    expect(consumirVoltar()).toBe(false);
  });
});
