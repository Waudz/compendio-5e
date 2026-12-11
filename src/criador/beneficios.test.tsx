// @vitest-environment jsdom
// Escolha de subclasse com a prévia do que ela entrega e cadastro de subclasse própria.
import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { EscolhaDeSubclasse } from "./Beneficios";
import { choices2014, features2014, selected2014, VERSION_2014 } from "./regras-2014";
import { prepararSubida } from "./subidaDeNivel";

const base: CharacterDraft = { id: "b", name: "Mira", ruleset: "5e-2014", catalogueVersion: VERSION_2014, baseAbilities: { str: 15, dex: 14, con: 14, int: 14, wis: 14, cha: 14 },
  raceId: "hill-dwarf", backgroundId: "acolyte", classId: "fighter", level: 1, decisions: [], inventory: [], currentHp: 0, temporaryHp: 0, spentResources: {} };
const tres = prepararSubida(prepararSubida(base, null, "fighter"), null, "fighter");

afterEach(cleanup);
function Tela({ ver }: { ver: (d: CharacterDraft) => void }) {
  const [draft, setDraft] = useState(tres);
  return <EscolhaDeSubclasse draft={draft} choice={choices2014(draft).find(c => c.id === "subclass")!} onChange={d => { setDraft(d); ver(d); }}/>;
}

describe("prévia da subclasse", () => {
  it("descreve cada opção e separa o que vem agora do que vem depois", () => {
    render(<Tela ver={() => {}}/>);
    expect(screen.getByText(/manobras alimentadas por dados de superioridade/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Mestre de Batalha" }));
    const agora = screen.getByRole("region", { name: "Recebido até o nível 3" });
    expect(within(agora).getByText("Superioridade em Combate")).toBeTruthy();
    expect(within(agora).getByText(/Escolha obrigatória: 3 entre/)).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Nos próximos níveis" })).getByRole("button", { name: /Nível 7/ })).toBeTruthy();
  });

  it("cadastra uma subclasse própria, que já fica escolhida", () => {
    let atual = tres;
    render(<Tela ver={d => { atual = d; }}/>);
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar subclasse própria" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar subclasse" }));
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Nome da subclasse"), { target: { value: "Cavaleiro das Brasas" } });
    fireEvent.change(screen.getByLabelText("Nome da característica 1"), { target: { value: "Lâmina Quente" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar subclasse" }));
    expect(selected2014(atual, "subclass")).toEqual([atual.subclassesProprias![0]!.id]);
    expect(features2014(atual).map(f => f.nome)).toContain("Lâmina Quente");
    expect(screen.getByRole("radio", { name: "Cavaleiro das Brasas" })).toHaveProperty("checked", true);
  });
});
