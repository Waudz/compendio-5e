// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PrecoNaLinha } from "./Comercio";

afterEach(cleanup);

it("toque no preço edita na própria linha e grava com Enter", () => {
  const onSalvar = vi.fn();
  render(<PrecoNaLinha nome="Adaga" preco={{ v: 5, u: "gp" }} onSalvar={onSalvar}/>);
  fireEvent.click(screen.getByRole("button", { name: /Editar preço de Adaga/ }));
  const campo = screen.getByRole("spinbutton", { name: "Preço de Adaga" }) as HTMLInputElement;
  expect(campo.value).toBe("5");
  fireEvent.change(campo, { target: { value: "8" } });
  fireEvent.keyDown(campo, { key: "Enter" });
  expect(onSalvar).toHaveBeenCalledWith({ v: 8, u: "gp" });
  expect(screen.queryByRole("spinbutton")).toBeNull();
});
it("Esc cancela, valor igual não grava e vazio vira 'A negociar'", () => {
  const onSalvar = vi.fn();
  render(<PrecoNaLinha nome="Adaga" preco={{ v: 5, u: "gp" }} onSalvar={onSalvar}/>);
  fireEvent.click(screen.getByRole("button", { name: /Editar preço/ }));
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "9" } });
  fireEvent.keyDown(screen.getByRole("spinbutton"), { key: "Escape" });
  expect(onSalvar).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Editar preço/ }));
  fireEvent.keyDown(screen.getByRole("spinbutton"), { key: "Enter" });   // sem mudança
  expect(onSalvar).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Editar preço/ }));
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "" } });
  fireEvent.keyDown(screen.getByRole("spinbutton"), { key: "Enter" });
  expect(onSalvar).toHaveBeenCalledWith(null);
});
