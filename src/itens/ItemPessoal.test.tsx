// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ItemPessoal } from "./ItemPessoal";

afterEach(cleanup);
const montar = (catalogo?: "opcional" | "obrigatorio") => {
  const onSalvar = vi.fn();
  render(<ItemPessoal nomeSugerido="Lente" moedas={["gp"]} rotuloSalvar="Selecionar" catalogo={catalogo} onSalvar={onSalvar} onFechar={() => {}}/>);
  return onSalvar;
};
const opcao = () => screen.queryByRole("checkbox", { name: "Salvar também no catálogo da campanha" }) as HTMLInputElement | null;
const salvar = () => fireEvent.click(screen.getByRole("button", { name: "Selecionar" }));

it("jogador não recebe a opção do catálogo", () => {
  const onSalvar = montar(); expect(opcao()).toBeNull(); salvar();
  expect(onSalvar.mock.calls[0][0]).not.toHaveProperty("noCatalogo");
});
it("mestre: desmarcada por padrão; marcada pede a criação no catálogo; arma não cabe no formulário curto", () => {
  const onSalvar = montar("opcional"); expect(opcao()!.checked).toBe(false);
  fireEvent.click(opcao()!); salvar();
  expect(onSalvar.mock.calls[0][0]).toMatchObject({ noCatalogo: true, customName: "Lente" });
  fireEvent.change(screen.getByLabelText("Categoria"), { target: { value: "arma" } });
  expect((screen.getByRole("button", { name: "Selecionar" }) as HTMLButtonElement).disabled).toBe(true);
});
it("onde o inventário não guarda item pessoal, a opção vem marcada e fixa", () => {
  montar("obrigatorio"); expect(opcao()!.checked && opcao()!.disabled).toBe(true);
});
