// "Como deseja exibir o personagem?": o mesmo controle na identidade de personagens e de NPCs.
import { exibicaoValida, nomeDeExibicao, type ExibicaoNome } from "../rules/nome-exibicao";
import "./ui.css";

const OPCOES: [ExibicaoNome, string][] = [["name", "Nome"], ["alias", "Alcunha"], ["both", "Nome e alcunha"]];

export function ExibicaoDoNome({ nome, alcunha, valor, onChange }: { nome: string; alcunha?: string; valor?: string; onChange: (v: ExibicaoNome) => void }) {
  const atual = exibicaoValida(valor), base = nome.trim() || "Nome";
  return <fieldset className="exibicao-nome"><legend>Como deseja exibir o personagem?</legend>
    <div className="exibicao-nome-opcoes">{OPCOES.map(([v, rotulo]) => <label key={v}><input type="radio" name="exibicao-nome" checked={atual === v} onChange={() => onChange(v)}/> {rotulo}</label>)}</div>
    <p className="muted" data-testid="previa-do-nome">Aparece como: <strong>{nomeDeExibicao(base, alcunha, atual)}</strong>{atual !== "name" && !alcunha?.trim() ? " (sem alcunha, aparece o nome)" : ""}</p>
  </fieldset>;
}
