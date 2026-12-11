// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { BarraDeFiltros } from "./BarraDeFiltros";

function Exemplo() {
  const [ficha, setFicha] = useState("todos"), [q, setQ] = useState(""), [visao, setVisao] = useState<"lista" | "grade">("lista"), [ordem, setOrdem] = useState("nome");
  return <BarraDeFiltros busca={q} aoBuscar={setQ} rotuloBusca="Pesquisar" ordem={ordem} aoOrdenar={setOrdem} visao={visao} aoVisao={setVisao}
    filtros={[{ id: "ficha", rotulo: "Ficha", valor: ficha, padrao: "todos", opcoes: [["todos", "Todas"], ["com", "Com ficha"]], aoMudar: setFicha }]}/>;
}

describe("BarraDeFiltros", () => {
  afterEach(cleanup);
  it("conta filtros ativos, mostra chips removíveis e limpa tudo", () => {
    render(<Exemplo/>);
    expect(screen.queryByRole("list", { name: "Filtros ativos" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
    fireEvent.change(screen.getByLabelText("Filtrar por ficha"), { target: { value: "com" } });
    expect(screen.getByRole("button", { name: "Filtros (1 ativos)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remover filtro Ficha: Com ficha" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Limpar tudo" }));
    expect(screen.queryByRole("list", { name: "Filtros ativos" })).toBeNull();
    expect(screen.getByRole("button", { name: "Filtros" })).toBeTruthy();
  });
  it("alterna a visão", () => {
    render(<Exemplo/>);
    fireEvent.click(screen.getByRole("button", { name: "Visualizar em grade" }));
    expect(screen.getByRole("button", { name: "Visualizar em lista" })).toBeTruthy();
  });
});
