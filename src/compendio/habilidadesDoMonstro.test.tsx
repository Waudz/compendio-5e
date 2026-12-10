// @vitest-environment jsdom
// Habilidades de criatura na ficha: pesquisa por nome e filtro por tipo de ação, como nas dos personagens.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Monstro } from "../catalogue/sistemas/dnd5e-2014/esquemas";
import { HabilidadesDoMonstro } from "./DetalheMonstro";

const h = (n: string, grupo?: string) => ({ n, en: n, t: "texto", tr: true, ...(grupo ? { grupo } : {}) });
const monstro = { id: "aranha", nome: "Aranha", tracos: [h("Escalada")], acoes: [h("Mordida", "ACTION"), h("Salto", "BONUS_ACTION")] } as unknown as Monstro;
const nomes = () => ["Escalada", "Mordida", "Salto"].filter(n => screen.queryByRole("listitem", { name: n }));
afterEach(cleanup);

describe("habilidades de criatura", () => {
  it("filtra por tipo de ação e por nome", () => {
    render(<HabilidadesDoMonstro monstro={monstro} parte="resto"/>);
    expect(nomes()).toEqual(["Escalada", "Mordida", "Salto"]);
    fireEvent.click(screen.getByRole("button", { name: "Ação bônus" }));
    expect(nomes()).toEqual(["Salto"]);
    fireEvent.click(screen.getByRole("button", { name: "Todas" }));
    fireEvent.click(screen.getByRole("button", { name: "Pesquisar habilidades" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "mor" } });
    expect(nomes()).toEqual(["Mordida"]);
  });
  it("fora da ficha, a consulta não ganha controles", () => {
    render(<HabilidadesDoMonstro monstro={monstro}/>);
    expect(screen.queryByRole("button", { name: "Pesquisar habilidades" })).toBeNull();
  });
});
