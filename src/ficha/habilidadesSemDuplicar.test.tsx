// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { CharacterDraft } from "../rules/character-domain";
import { sheet2014, statistics2014 } from "../criador/regras-2014";
import { AbaHabilidades } from "./AbaHabilidades";
import { lerEstadoJogo } from "./estadoJogo";

afterEach(() => document.body.replaceChildren());
const clerigo = (level: number, dominio: string) => ({ id: "t", name: "T", ruleset: "5e-2014", catalogueVersion: "character-srd-2014-v2", baseAbilities: { str: 12, dex: 10, con: 12, int: 10, wis: 16, cha: 10 }, raceId: "human", backgroundId: "acolyte", classId: "cleric", level, decisions: [{ id: "subclass", optionIds: [dominio] }], inventory: [], currentHp: 1, temporaryHp: 0, spentResources: {} }) as unknown as CharacterDraft;
const montar = (draft: CharacterDraft, onChange = vi.fn()) => {
  render(<AbaHabilidades draft={draft} sheet={sheet2014(draft)} stats={statistics2014(draft)} estado={lerEstadoJogo(draft)} onChange={onChange} vital={vi.fn()} onOpenContent={vi.fn()}/>);
  return onChange;
};

const titulos = () => [...document.querySelectorAll(".hab-lista > li")].map(li => li.textContent ?? "");
it("cada habilidade do clérigo da Tempestade aparece uma vez e Canalizar Divindade é um recurso só", () => {
  montar(clerigo(3, "tempest"));
  for (const nome of ["Expulsar Mortos-Vivos", "Ira Destruidora", "Ira da Tempestade", "Proficiências do Domínio da Tempestade"])
    expect(titulos().filter(t => t.slice(0, 80).includes(nome)), nome).toHaveLength(1);
  expect(titulos().filter(t => t.startsWith("Canalizar Divindade") && !/Expulsar|Ira/.test(t.slice(0, 60)))).toHaveLength(1);
});
it("só as três ativas têm botão e gastam o recurso certo", () => {
  const onChange = montar(clerigo(3, "tempest"));
  const botoes = screen.getAllByRole("button", { name: /^Usar (Expulsar Mortos-Vivos|Ira da Tempestade|Ira Destruidora)$/ });
  expect(screen.queryAllByRole("button", { name: /^Usar (Proficiências|Conjuração|Magias)/ })).toHaveLength(0);
  expect(botoes.map(b => b.getAttribute("aria-label") ?? b.textContent).join(" | ")).not.toMatch(/Proficiências|Conjuração|Magias/);
  expect(botoes).toHaveLength(3);
  botoes.forEach(b => fireEvent.click(b));
  const gastos = onChange.mock.calls.map(c => (c[0] as CharacterDraft).spentResources);
  expect(gastos.filter(g => g.channelDivinityCharges === 1)).toHaveLength(2);
  expect(gastos.filter(g => g["wrath-of-the-storm"] === 1)).toHaveLength(1);
});
it("não mostra nada de outro domínio", () => {
  montar(clerigo(3, "life"));
  expect(document.body.textContent).not.toMatch(/Ira da Tempestade|Ira Destruidora/);
  expect(document.body.textContent).toMatch(/Preservar a Vida/);
});
