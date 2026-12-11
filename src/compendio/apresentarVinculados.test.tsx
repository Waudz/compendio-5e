// @vitest-environment jsdom
// Vínculo com registro que os jogadores não conhecem não aparece para eles: o mestre pode apresentar o nome ali mesmo.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { GerenciarConhecimento } from "./GerenciarConhecimento";
import type { CodexLink, Conhecimento } from "./conhecimento";

afterEach(cleanup);
const registro = (id: string, title: string, visible: boolean, category: Conhecimento["category"] = "location"): Conhecimento =>
  ({ id, title, visible, category, systemId: "dnd5e-2014", version: 1, fields: {}, revealed: [] });
const vinculo = (id: string, targetId: string, title: string): CodexLink =>
  ({ id, targetId, title, category: "location", kind: "resident", relation: "Reside em", outgoing: true, revealed: true });

describe("apresentar vinculados desconhecidos", () => {
  it("avisa, oferece mostrar o nome e só então os inclui na prévia e no que é salvo", () => {
    const salvar = vi.fn(), npc = registro("n1", "Flitch", true, "npc"), cidade = registro("c1", "Daggerford", false);
    render(<GerenciarConhecimento entry={npc} outros={[npc, cidade]} busy={false} origem="t" onCancelar={() => {}} onSalvar={salvar}
      links={[vinculo("l1", "c1", "Daggerford"), vinculo("l2", "c1", "Daggerford")]}/>);
    const previa = () => screen.getByRole("region", { name: "O que o jogador vê" }).textContent;
    expect(screen.getAllByText(/ainda não conhecem: não aparece/)).toHaveLength(2);
    expect(previa()).not.toContain("Daggerford");
    fireEvent.click(screen.getByRole("checkbox", { name: /Mostrar também o nome do registro vinculado/ }));
    expect(previa()).toContain("Daggerford");
    fireEvent.click(screen.getByRole("button", { name: "Salvar conhecimento" }));
    expect(salvar.mock.calls[0]![0].apresentar).toEqual(["c1"]);
  });
});
