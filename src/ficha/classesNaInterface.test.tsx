// @vitest-environment jsdom
// Cada classe com recurso acionável é usada pela própria aba Habilidades (não só pelo motor).
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { sheet2014, statistics2014 } from "../criador/regras-2014";
import type { CharacterDraft } from "../rules/character-domain";
import { AbaHabilidades } from "./AbaHabilidades";
import { lerEstadoJogo } from "./estadoJogo";

afterEach(cleanup);
let atual: CharacterDraft;
const base = (classId: string, level: number, extra: Partial<CharacterDraft> = {}): CharacterDraft => ({
  name: "Teste", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", id: "t", classId, level, raceId: "human", backgroundId: "acolyte", baseAbilities: { str: 15, dex: 14, con: 14, int: 12, wis: 14, cha: 14 },
  decisions: [], inventory: [], spentResources: {}, currentHp: 10, temporaryHp: 0, ...extra } as unknown as CharacterDraft);
function Aba({ inicial }: { inicial: CharacterDraft }) {
  const [draft, setDraft] = useState(inicial);
  atual = draft;
  return <AbaHabilidades draft={draft} sheet={sheet2014(draft)} stats={statistics2014(draft)} estado={lerEstadoJogo(draft)} onChange={setDraft} vital={() => {}} onOpenContent={() => {}}/>;
}
const usar = (nome: string) => fireEvent.click(screen.getByRole("button", { name: `Usar ${nome}` }));

describe("habilidades de classe pela interface", () => {
  const casos: [classe: string, nivel: number, acao: string, recurso: string][] = [
    ["barbarian", 3, "Fúria", "rageCount"], ["fighter", 2, "Retomar o Fôlego", "second-wind"], ["fighter", 2, "Surto de Ação", "actionSurges"],
    ["monk", 5, "Ataque Atordoante", "kiPoints"], ["monk", 2, "Defesa Paciente", "kiPoints"], ["cleric", 2, "Canalizar Divindade", "channelDivinityCharges"],
    ["bard", 1, "Inspiração de Bardo", "bardic-inspiration"], ["druid", 2, "Forma Selvagem", "wild-shape"],
  ];
  it.each(casos)("%s nível %i: %s gasta o recurso", (classe, nivel, acao, recurso) => {
    render(<Aba inicial={base(classe, nivel)}/>);
    usar(acao);
    const gasto = atual.spentResources;
    expect(gasto[recurso] ?? gasto["channel-divinity"]).toBe(1);
  });

  it("Cura pelas Mãos gasta os pontos informados e Golpe Divino gasta o espaço", () => {
    render(<Aba inicial={base("paladin", 2)}/>);
    usar("Cura pelas Mãos"); fireEvent.change(screen.getByLabelText("Pontos da reserva"), { target: { value: "4" } }); fireEvent.click(screen.getByRole("button", { name: /^Curar / }));
    fireEvent.change(screen.getByLabelText("Círculo do espaço: Golpe Divino"), { target: { value: "1" } }); usar("Golpe Divino");
    expect(atual.spentResources).toMatchObject({ "lay-on-hands": 4, "spell-slot-1": 1 });
  });

  it("Arma Sagrada beneficia só a arma escolhida e compartilha o uso com Expulsar o Profano", () => {
    render(<Aba inicial={base("paladin", 3, {
      decisions: [{ id: "subclass", optionIds: ["devotion"] }],
      inventory: [
        { id: "espada", itemId: "longsword", quantity: 1, equipped: true, origin: "acquired" },
        { id: "adaga", itemId: "dagger", quantity: 1, equipped: true, origin: "acquired" },
      ],
    })}/>);
    usar("Sentido Divino");
    expect(atual.spentResources["divine-sense"]).toBe(1);
    const espada = within(screen.getByRole("listitem", { name: /Ataque: Espada longa/i }));
    const adaga = within(screen.getByRole("listitem", { name: /Ataque: Adaga/i }));
    fireEvent.change(screen.getByRole("combobox", { name: "Arma para Arma Sagrada" }), { target: { value: "espada" } });
    usar("Arma Sagrada");
    expect(lerEstadoJogo(atual).armaSagradaItem).toBe("espada");
    expect(espada.getByText(/Arma Sagrada/)).toBeTruthy();
    expect(adaga.queryByText(/Arma Sagrada/)).toBeNull();
    expect((screen.getByRole("button", { name: "Usar Expulsar o Profano" }) as HTMLButtonElement).disabled).toBe(true);
    const habilidade = within(screen.getByRole("listitem", { name: "Arma Sagrada", exact: true }));
    expect(habilidade.queryByText(/Resistência a contundente|CD [0-9]/)).toBeNull();
  });

  it("ataque desarmado comum tem ação de dano fixo", () => {
    render(<Aba inicial={base("paladin", 2)}/>);
    const ataque = within(screen.getByRole("listitem", { name: "Ataque: Ataque desarmado" }));
    fireEvent.click(ataque.getByRole("button", { name: /^Ataque desarmado.*para atingir/ }));
    fireEvent.click(ataque.getByRole("button", { name: /rolar dano .*: 4 contundente/i }));
    expect(ataque.getByRole("status").textContent).toBe("Dano: 4 contundente");
  });

  it("Fúria ativa aparece no cartão e some ao encerrar; artes marciais e ataques extras aparecem nos ataques", () => {
    render(<Aba inicial={base("barbarian", 5)}/>);
    usar("Fúria");
    expect(within(screen.getByRole("listitem", { name: "Fúria" })).getByText("Ativa")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "Ataques" })).getByText(/com Fúria/)).toBeTruthy();
    expect(screen.getByText("2 por ação Atacar", { exact: false })).toBeTruthy();
    usar("Encerrar Fúria");
    expect(screen.queryByText("Ativa")).toBeNull();
    cleanup();
    render(<Aba inicial={base("monk", 1)}/>);
    expect(screen.getByRole("listitem", { name: "Ataque: Ataque desarmado" }).textContent).toMatch(/1d4/);
  });
});
