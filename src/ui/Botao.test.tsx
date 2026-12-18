// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Botao } from "./Botao";
import { Campo } from "./Campo";

afterEach(cleanup);
describe("Botao e Campo", () => {
  it("o botão nasce com type=button e a variante certa", () => {
    render(<><Botao>Padrão</Botao><Botao variante="primario" className="x">Salvar</Botao><Botao variante="perigo" type="submit">Excluir</Botao></>);
    expect(screen.getByText("Padrão").getAttribute("type")).toBe("button");
    expect(screen.getByText("Padrão").className).toBe("btn-secondary");
    expect(screen.getByText("Salvar").className).toBe("btn-primary x");
    expect(screen.getByText("Excluir").className).toBe("btn-secondary danger");
    expect(screen.getByText("Excluir").getAttribute("type")).toBe("submit");
  });
  it("o campo liga o rótulo ao controle e anuncia o erro", () => {
    render(<Campo rotulo="Nome" erro="Obrigatório"><input/></Campo>);
    expect(screen.getByLabelText(/Nome/)).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Obrigatório");
  });
});
