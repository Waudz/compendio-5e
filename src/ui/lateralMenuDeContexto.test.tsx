// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LateralDeGrupos } from "./ExploradorDeRegistros";
import { AbrirEmAbaContext } from "../abrirEmAba";

afterEach(cleanup);

describe("lateral: botão direito", () => {
  it("o menu do item traz as opções do cartão depois de Abrir", () => {
    const mostrar = vi.fn(), acao = vi.fn();
    const ctx = { abrir: vi.fn(), mostrar } as never;
    render(<AbrirEmAbaContext.Provider value={ctx}>
      <LateralDeGrupos titulo="Personagens" aberto={undefined} abrir={() => {}} grupos={[{ titulo: "Companheiros", itens: [{ id: "s", nome: "Sett", spec: { kind: "npc", ref: "s", title: "Sett" }, acoes: [{ rotulo: "Remover de companheiros", icone: (() => null) as never, acao }] }] }]}/>
    </AbrirEmAbaContext.Provider>);
    fireEvent.contextMenu(screen.getByRole("button", { name: "Na lista: Sett" }));
    expect(mostrar).toHaveBeenCalledTimes(1);
    const extras = mostrar.mock.calls[0][4] as unknown[];
    expect(extras[0]).toBe("-");
    expect((extras[1] as { label: string }).label).toBe("Remover de companheiros");
    (extras[1] as { onSelect: () => void }).onSelect(); expect(acao).toHaveBeenCalled();
  });
});
