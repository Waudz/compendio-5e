// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { IdentificarItem, SintonizarItem } from "./JanelasMagicas";

afterEach(cleanup);

describe("identificar e sintonizar", () => {
  it("identificar exige a confirmação do requisito (magia ou descanso curto), sem fila de aprovação", async () => {
    const identificar = vi.fn(async () => null), fechar = vi.fn();
    render(<IdentificarItem nome="Anel desconhecido" onIdentificar={identificar} onFechar={fechar}/>);
    expect(screen.getByRole("dialog").textContent).toMatch(/Identificação/);
    expect(screen.getByRole("dialog").textContent).toMatch(/descanso curto/);
    expect(screen.getByRole("dialog").textContent).not.toMatch(/descanso longo/);
    const botao = screen.getByRole("button", { name: "Identificar" }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(botao);
    await waitFor(() => expect(fechar).toHaveBeenCalled());
    expect(identificar).toHaveBeenCalledTimes(1);
  });
  it("sintonizar mostra o limite, pede descanso separado e mantém a janela quando o servidor recusa", async () => {
    const fechar = vi.fn();
    render(<SintonizarItem nome="Manto" ativos={3} onSintonizar={async () => "Limite de 3 itens sintonizados."} onFechar={fechar}/>);
    expect(screen.getByRole("dialog").textContent).toMatch(/diferente do usado para identificá-lo/);
    expect(screen.getByRole("dialog").textContent).toMatch(/3 de 3/);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Sintonizar" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Limite de 3/);
    expect(fechar).not.toHaveBeenCalled();
  });
});
