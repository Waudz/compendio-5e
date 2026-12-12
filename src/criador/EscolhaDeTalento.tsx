// Melhoria de Valor de Habilidade (2014): ou os atributos (os dois pontos), ou UM talento. É a mesma escolha de uma só opção, então as
// alternativas são mutuamente exclusivas. O seletor de talentos pesquisa pelo nome, mostra a descrição e os pré-requisitos e explica por
// que um talento não está disponível; só o disponível pode ser escolhido. O texto é um resumo próprio, não o do livro.
import { Check, ChevronDown, ChevronRight, Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { CharacterDraft } from "../rules/character-domain";
import { DistribuirAtributos } from "./DistribuirAtributos";
import { decide2014, motivosDoTalento2014, selected2014, type Choice2014 } from "./regras-2014";
import { rotuloAtributo } from "./rotulos";
import { IDS_DE_TALENTO, PRE_REQUISITOS_TALENTO, TALENTOS_2014, TALENTOS_AUTOMATIZADOS } from "./talentos-2014";

export const ehMelhoriaOuTalento = (c: Choice2014) => /-asi-\d+$/.test(c.id);
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ARMADURA = { light: "armaduras leves", medium: "armaduras médias", heavy: "armaduras pesadas" };

export function preRequisitosEmTexto(id: string): string {
  const reqs = PRE_REQUISITOS_TALENTO[id] ?? [];
  return reqs.map(r => "atributo" in r ? r.atributo.map(([a, n]) => `${rotuloAtributo(a)} ${n}`).join(" ou ") : "armadura" in r ? `proficiência com ${ARMADURA[r.armadura]}` : "capacidade de conjurar ao menos uma magia").join("; ") || "Nenhum";
}

export function MelhoriaOuTalento({ draft, choice, onChange }: { draft: CharacterDraft; choice: Choice2014; onChange: (d: CharacterDraft) => void }) {
  const escolhida = selected2014(draft, choice.id)[0] ?? "";
  const [modo, setModo] = useState<"atributo" | "talento">(escolhida in TALENTOS_2014 ? "talento" : "atributo");
  const trocar = (m: typeof modo) => { if (m === modo) return; if (escolhida) onChange(decide2014(draft, choice.id, [])); setModo(m); };
  const soAtributos = useMemo(() => ({ ...choice, options: choice.options.filter(o => !(o.id in TALENTOS_2014)) }), [choice]);
  return <div className="melhoria-ou-talento">
    <div role="radiogroup" aria-label="Como usar a melhoria" className="melhoria-modo">
      <label className={modo === "atributo" ? "marcada" : ""}><input type="radio" name={choice.id + "-modo"} checked={modo === "atributo"} onChange={() => trocar("atributo")}/> Melhorar atributos</label>
      <label className={modo === "talento" ? "marcada" : ""}><input type="radio" name={choice.id + "-modo"} checked={modo === "talento"} onChange={() => trocar("talento")}/> Escolher um talento</label>
    </div>
    {modo === "atributo" ? <DistribuirAtributos draft={draft} choice={soAtributos} onChange={onChange}/> : <SeletorDeTalento draft={draft} choice={choice} escolhido={escolhida} onChange={onChange}/>}
  </div>;
}

function SeletorDeTalento({ draft, choice, escolhido, onChange }: { draft: CharacterDraft; choice: Choice2014; escolhido: string; onChange: (d: CharacterDraft) => void }) {
  const [busca, setBusca] = useState(""), [aberto, setAberto] = useState(escolhido), [soDisponiveis, setSoDisponiveis] = useState(false);
  const linhas = useMemo(() => IDS_DE_TALENTO.map(id => ({ id, nome: TALENTOS_2014[id][0], motivos: motivosDoTalento2014(draft, id, choice.id) })), [draft, choice.id]);
  const q = norm(busca.trim());
  const visiveis = linhas.filter(l => (!q || norm(l.nome).includes(q)) && (!soDisponiveis || l.motivos.length === 0));
  const atual = linhas.find(l => l.id === escolhido);
  return <div className="seletor-de-talento">
    {atual && <p role="status" className="talento-escolhido"><Check size={14} aria-hidden="true"/> Talento escolhido: <strong>{atual.nome}</strong>. Esta melhoria não aumenta atributos.</p>}
    <div className="talento-filtros">
      <label className="mov-busca"><Search size={14} aria-hidden="true"/><input type="search" aria-label="Pesquisar talento" placeholder="Pesquisar talento pelo nome" value={busca} onChange={e => setBusca(e.target.value)}/></label>
      <label className="talento-so-disponiveis"><input type="checkbox" checked={soDisponiveis} onChange={e => setSoDisponiveis(e.target.checked)}/> Só os disponíveis</label>
    </div>
    <ul className="talentos-lista" aria-label="Talentos">
      {visiveis.map(l => {
        const livre = l.motivos.length === 0 || l.id === escolhido, aberta = aberto === l.id;
        return <li key={l.id} className={"talento" + (l.id === escolhido ? " escolhido" : "") + (livre ? "" : " indisponivel")}>
          <button type="button" className="talento-titulo" aria-expanded={aberta} onClick={() => setAberto(aberta ? "" : l.id)}>
            {aberta ? <ChevronDown size={15} aria-hidden="true"/> : <ChevronRight size={15} aria-hidden="true"/>}
            <strong>{l.nome}</strong>
            <small>{l.id === escolhido ? "Escolhido" : livre ? "Disponível" : "Indisponível"}</small>
          </button>
          {!livre && !aberta && <p className="talento-motivo">{l.motivos[0]}</p>}
          {aberta && <div className="talento-detalhe">
            <p>{TALENTOS_2014[l.id][1]}</p>
            <p className="muted"><strong>Pré-requisitos:</strong> {preRequisitosEmTexto(l.id)}</p>
            {!TALENTOS_AUTOMATIZADOS.has(l.id) && <p className="muted">Este talento não entra sozinho nas contas da ficha: o mestre confere os efeitos.</p>}
            {!livre && <p role="alert" className="talento-motivo">{l.motivos.join(" ")}</p>}
            {l.id === escolhido ? <button type="button" className="btn-secondary" onClick={() => onChange(decide2014(draft, choice.id, []))}>Remover talento</button>
              : <button type="button" className="btn-primary" disabled={!livre} onClick={() => onChange(decide2014(draft, choice.id, [l.id]))}>Escolher {l.nome}</button>}
          </div>}
        </li>;
      })}
      {visiveis.length === 0 && <li className="muted" role="status">Nenhum talento encontrado.</li>}
    </ul>
  </div>;
}
