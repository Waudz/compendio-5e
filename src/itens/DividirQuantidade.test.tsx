// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DividirQuantidade } from "./DividirQuantidade";

const alvos = ["Ana", "Beto", "Caio"].map(n => ({ id: n.toLowerCase(), nome: n }));
afterEach(cleanup);
describe("DividirQuantidade", () => {
  it("divide entre os marcados de uma vez", () => {
    const ok = vi.fn();
    render(<DividirQuantidade nome="Tocha" quantidade={10} alvos={alvos} onConfirmar={ok} onFechar={() => {}}/>);
    fireEvent.click(screen.getByRole("button", { name: "Marcar todos" }));
    expect(screen.getByRole("status").textContent).toContain("3 partes: 1 fica com 4, as outras com 3");
    fireEvent.click(screen.getByRole("button", { name: "Dividir" }));
    expect(ok).toHaveBeenCalledWith(["ana", "beto", "caio"]);
  });
  it("limita os marcados à quantidade", () => {
    render(<DividirQuantidade nome="Tocha" quantidade={2} alvos={alvos} onConfirmar={() => {}} onFechar={() => {}}/>);
    fireEvent.click(screen.getByLabelText("Ana")); fireEvent.click(screen.getByLabelText("Beto"));
    expect((screen.getByLabelText("Caio") as HTMLInputElement).disabled).toBe(true);
  });
  it("sem marcar ninguém, divide só em partes", () => {
    const ok = vi.fn();
    render(<DividirQuantidade nome="Tocha" quantidade={4} alvos={alvos} onConfirmar={ok} onFechar={() => {}}/>);
    fireEvent.click(screen.getByRole("button", { name: "Dividir" }));
    expect(ok).toHaveBeenCalledWith(["", ""]);
  });
});
