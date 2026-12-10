// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({ instalado: false, aplicar: null as null | (() => void), conferencia: null as null | string }));
vi.mock("./pwa", () => ({
  aoMudarInstalacao: () => () => {}, instalacaoDisponivel: () => null, instalado: () => estado.instalado,
  atualizacaoDisponivel: () => estado.aplicar, verificarAtualizacao: async () => estado.conferencia,
}));
import { AplicativoNoPerfil } from "./AplicativoNoPerfil";

afterEach(() => { cleanup(); estado.instalado = false; estado.aplicar = null; estado.conferencia = null; });

describe("Perfil > Aplicativo", () => {
  it("sem prompt nativo, explica como instalar", () => {
    render(<AplicativoNoPerfil/>);
    fireEvent.click(screen.getByRole("button", { name: "Instalar aplicativo" }));
    expect(screen.getByText(/Adicionar à Tela de Início/)).toBeTruthy();
    expect(screen.queryByText("Aplicativo atualizado")).toBeNull();   // não foi possível conferir
  });
  it("instalado: sem opção de instalar; só diz que está atualizado quando conferiu", async () => {
    estado.instalado = true; estado.conferencia = "atualizado";
    render(<AplicativoNoPerfil/>);
    expect(await screen.findByText("Aplicativo atualizado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Instalar aplicativo" })).toBeNull();
  });
  it("versão esperando (mesmo depois de \"Depois\"): botão Atualizar aplica", () => {
    const aplicar = vi.fn(); estado.aplicar = aplicar;
    render(<AplicativoNoPerfil/>);
    expect(screen.getByText("Atualização disponível")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar" }));
    expect(aplicar).toHaveBeenCalledTimes(1);
  });
});
