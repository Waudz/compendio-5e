// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EditorDefinicao, definicaoEmBranco } from "./EditorDefinicao";

describe("criação rápida de item", () => {
  it("abre com nome, categoria e descrição; Mais campos mostra o formulário completo", () => {
    render(<EditorDefinicao inicial={definicaoEmBranco("item")} titulo="Novo item" onFechar={() => {}} onSalvo={() => {}}/>);
    expect(screen.getByRole("combobox", { name: "Categoria" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Descrição e efeitos" })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Nome original" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mais campos" }));
    expect(screen.getByRole("textbox", { name: "Nome original" })).toBeTruthy();
    expect(screen.getAllByRole("combobox", { name: "Categoria" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Menos campos" })).toBeTruthy();
  });
});
