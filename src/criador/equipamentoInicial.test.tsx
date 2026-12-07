// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { EtapaEquipamento } from "./AssistentePersonagem";
import { DistribuirAtributos, ehMelhoriaDeAtributo } from "./DistribuirAtributos";
import { alternarEquipado, sincronizarEquipamentoDaClasse, sincronizarOrigem } from "./equipamentoInicial";
import { choices2014, decide2014, selected2014 } from "./regras-2014";

const base: CharacterDraft = { id: "p", name: "P", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 15, dex: 10, con: 12, int: 8, wis: 10, cha: 14 },
  raceId: "half-elf", backgroundId: "folk-hero", classId: "paladin", level: 5, decisions: [], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} };
afterEach(cleanup);

describe("equipamento inicial", () => {
  it("numa ficha já salva, abrir a etapa não adiciona itens nem moedas; só o botão adiciona, preservando o inventário", () => {
    const salva: CharacterDraft = { ...base, inventory: [{ id: "meu", itemId: "shield", quantity: 1, equipped: true, origin: "acquired" }] };
    const onChange = vi.fn();
    render(<EtapaEquipamento {...({ draft: salva, onChange, moedas: ["gp"], modo: "editar" } as unknown as Parameters<typeof EtapaEquipamento>[0])}/>);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar equipamento inicial ao inventário" }));
    expect((onChange.mock.calls[0][0] as CharacterDraft).inventory).toContainEqual(salva.inventory[0]);
  });
  it("inclui a ferramenta escolhida na origem, troca junto com a escolha e não duplica", () => {
    const [a, b] = choices2014(base).find(c => c.id === "background-tool")!.options.map(o => o.id);
    let d = sincronizarOrigem(decide2014(base, "background-tool", [a]));
    const ferramentas = (x: CharacterDraft) => x.inventory.filter(i => i.id === "background-ferramenta").map(i => "tool:" + i.itemId);
    expect(ferramentas(d)).toEqual([a]);
    expect(sincronizarOrigem(d)).toBe(d);
    d = sincronizarOrigem(decide2014(d, "background-tool", [b]));
    expect(ferramentas(d)).toEqual([b]);
  });
  it("não repete itens ao sincronizar e recusa ocupar mais de duas mãos", () => {
    const d = sincronizarEquipamentoDaClasse(decide2014(base, "equipment-0-0-0", ["halberd"]));
    expect(sincronizarEquipamentoDaClasse(d)).toBe(d);
    const escudo = d.inventory.find(i => i.itemId === "shield")!, alabarda = d.inventory.find(i => i.itemId === "halberd")!;
    const comAlabarda = alternarEquipado(d, alabarda.id).draft;
    expect(alternarEquipado(comAlabarda, escudo.id).erro).toMatch(/mãos/);
  });
  it("a melhoria de atributo só vale com os dois pontos distribuídos", () => {
    const escolha = choices2014(base).find(ehMelhoriaDeAtributo)!;
    let atual = base;
    function Tela() { const [d, setD] = useState(base); atual = d; return <DistribuirAtributos draft={d} choice={escolha} onChange={setD}/>; }
    render(<Tela/>);
    fireEvent.click(screen.getByRole("button", { name: "Somar ponto em Força" }));
    expect(selected2014(atual, escolha.id)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Somar ponto em Carisma" }));
    expect(selected2014(atual, escolha.id)).toEqual(["str-cha-plus-one"]);
  });
});
