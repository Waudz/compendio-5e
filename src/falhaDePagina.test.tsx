// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FalhaDePagina } from "./FalhaDePagina";

afterEach(() => { cleanup(); sessionStorage.clear(); vi.restoreAllMocks(); });
const Quebra = ({ erro }: { erro: string }): never => { throw new Error(erro); };

describe("falha ao desenhar uma página", () => {
  it("arquivo de uma versão antiga: recarrega sozinho uma única vez", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const recarregar = vi.fn();
    const abrir = () => render(<FalhaDePagina recarregar={recarregar}><Quebra erro="Failed to fetch dynamically imported module: FichaJogo.js"/></FalhaDePagina>);
    abrir(); cleanup(); abrir();
    expect(recarregar).toHaveBeenCalledTimes(1);
  });
  it("outro erro: mostra a causa e não recarrega sozinho", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const recarregar = vi.fn();
    render(<FalhaDePagina recarregar={recarregar}><Quebra erro="x is undefined"/></FalhaDePagina>);
    expect(screen.getByRole("alert").textContent).toContain("Detalhe: x is undefined");
    expect(recarregar).not.toHaveBeenCalled();
  });
});
