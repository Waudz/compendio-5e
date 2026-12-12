// Melhoria de atributo (2014): dois pontos distribuídos direto nos atributos, no lugar da lista de combinações.
import { useState } from "react";
import type { CharacterDraft } from "../rules/character-domain";
import { ABILITY_ORDER } from "../rules/ability-generation-2014";
import { decide2014, selected2014, sheet2014, type Choice2014 } from "./regras-2014";
import { rotuloAtributo } from "./rotulos";

type Pontos = Partial<Record<(typeof ABILITY_ORDER)[number], number>>;
const lerOpcao = (id: string): Pontos => {
  const um = /^(\w{3})-plus-two$/.exec(id);
  if (um) return { [um[1]]: 2 };
  const dois = /^(\w{3})-(\w{3})-plus-one$/.exec(id);
  return dois ? { [dois[1]]: 1, [dois[2]]: 1 } : {};
};
const idDaOpcao = (p: Pontos) => {
  const usados = ABILITY_ORDER.filter(a => p[a]);
  return usados.length === 1 ? `${usados[0]}-plus-two` : `${usados[0]}-${usados[1]}-plus-one`;
};
export const ehMelhoriaDeAtributo = (c: Choice2014) => c.options.length > 0 && c.options.some(o => /-plus-(one|two)$/.test(o.id)) && c.options.every(o => /-plus-(one|two)$/.test(o.id) || /^feat-/.test(o.id));

export function DistribuirAtributos({ draft, choice, onChange }: { draft: CharacterDraft; choice: Choice2014; onChange: (d: CharacterDraft) => void }) {
  const escolhida = selected2014(draft, choice.id)[0] ?? "";
  const [parcial, setParcial] = useState<Pontos>({});
  const pontos = escolhida ? lerOpcao(escolhida) : parcial;
  const gastos = ABILITY_ORDER.reduce((n, a) => n + (pontos[a] ?? 0), 0);
  // o total sem esta melhoria, para respeitar o limite de 20
  const sem = sheet2014({ ...draft, currentHp: 0, decisions: draft.decisions.filter(d => d.id !== choice.id) }).abilities;
  const mudar = (a: (typeof ABILITY_ORDER)[number], passo: number) => {
    const novo: Pontos = { ...pontos, [a]: (pontos[a] ?? 0) + passo };
    const total = ABILITY_ORDER.reduce((n, k) => n + (novo[k] ?? 0), 0);
    setParcial(novo);
    if (total === 2) onChange(decide2014(draft, choice.id, [idDaOpcao(novo)]));
    else if (escolhida) onChange(decide2014(draft, choice.id, []));
  };
  return <div className="distribuir-atributos" role="group" aria-label={choice.name}>
    <p className="muted" role="status">Pontos disponíveis: <strong>{2 - gastos}</strong> de 2</p>
    <ul>{ABILITY_ORDER.map(a => <li key={a}>
      <span>{rotuloAtributo(a)} <small>{sem[a] + (pontos[a] ?? 0)}</small></span>
      <button type="button" aria-label={`Retirar ponto de ${rotuloAtributo(a)}`} disabled={!pontos[a]} onClick={() => mudar(a, -1)}>−</button>
      <output>+{pontos[a] ?? 0}</output>
      <button type="button" aria-label={`Somar ponto em ${rotuloAtributo(a)}`} disabled={gastos >= 2 || sem[a] + (pontos[a] ?? 0) >= 20} onClick={() => mudar(a, 1)}>+</button>
    </li>)}</ul>
  </div>;
}
