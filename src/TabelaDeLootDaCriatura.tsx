// Editor da tabela de loot aleatório de uma criatura do Bestiário (aba Inventário da ficha). Cada linha: item ou moeda, chance, quantidade
// (fixa ou em dados) e CD opcional de colheita. Grava sozinho; o sorteio acontece quando a criatura entra num encontro.
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useCampaigns } from "./CampaignsContext";
import { novoId } from "./combate";
import { useEscopo } from "./CombateCompartilhado";
import { JanelaAdicionarItem } from "./itens/JanelaAdicionarItem";
import { ROTULO_MOEDA, type Moeda } from "./loot";
import { quantidadeValida, TESTES_DE_COLHEITA, type LinhaDaTabela } from "./lootTabela";
import { useNuvem } from "./nuvem";
import { useDenominacoesDaCampanha } from "./RegistrosContext";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import { useTabelasDeLoot } from "./useTabelasDeLoot";

function Linha({ l, teste, editavel, onMudar, onRemover }: { l: LinhaDaTabela; /** Teste único da carcaça (vem do topo da tabela). */ teste: string; editavel: boolean; onMudar: (n: LinhaDaTabela) => void; onRemover: () => void }) {
  const [chance, setChance] = useState(String(l.chance)), [qtd, setQtd] = useState(l.quantidade), [cd, setCd] = useState(l.cd ? String(l.cd) : "");
  const chanceOk = Number.isInteger(Number(chance)) && Number(chance) >= 1 && Number(chance) <= 100, qtdOk = quantidadeValida(qtd), cdOk = !cd || (Number.isInteger(Number(cd)) && Number(cd) >= 1 && Number(cd) <= 40);
  const gravar = (t = teste) => { if (chanceOk && qtdOk && cdOk) { const { cd: _c, teste: _t, ...resto } = l; void _c; void _t; onMudar({ ...resto, chance: Number(chance), quantidade: qtd.trim().toLowerCase(), ...(cd && !l.moeda ? { cd: Number(cd), ...(t ? { teste: t } : {}) } : {}) }); } };
  return <li className="loot-tab-item">
    <strong className="loot-tab-nome">{l.moeda ? ROTULO_MOEDA[l.moeda] : l.nome}</strong>
    {editavel && <MenuDeAcoes rotulo={`Ações de ${l.nome}`} acoes={[{ rotulo: `Remover ${l.nome} da tabela`, icone: Trash2, perigo: true, acao: onRemover }]}/>}
    <div className="loot-tab-campos">
      <label>Chance %<input inputMode="numeric" disabled={!editavel} aria-label={`Chance de ${l.nome}`} aria-invalid={!chanceOk} value={chance} onChange={e => setChance(e.target.value)} onBlur={() => gravar()}/></label>
      <label>Quantidade<input disabled={!editavel} placeholder="1d6" aria-label={`Quantidade de ${l.nome}`} aria-invalid={!qtdOk} value={qtd} onChange={e => setQtd(e.target.value)} onBlur={() => gravar()}/></label>
      {!l.moeda && <>
        <label>CD mínima<input inputMode="numeric" disabled={!editavel} placeholder="—" aria-label={`CD de colheita de ${l.nome}`} aria-invalid={!cdOk} value={cd} onChange={e => setCd(e.target.value)} onBlur={() => gravar()}/></label>
      </>}
    </div>
  </li>;
}

export function TabelaDeLootDaCriatura({ monstroId, nome }: { monstroId: string; nome: string }) {
  const { userId, campaignId, podeGerenciar } = useEscopo(), tabelas = useTabelasDeLoot(userId, campaignId, podeGerenciar, useNuvem());
  const { ativas, lista: denominacoes } = useDenominacoesDaCampanha(), { active } = useCampaigns();
  const linhas = tabelas.doMonstro(monstroId) ?? [], editavel = tabelas.pronto && !!active;
  const [catalogo, setCatalogo] = useState(false), [tipo, setTipo] = useState<"item" | "moeda">("item"), [avulso, setAvulso] = useState(""), [moeda, setMoeda] = useState<Moeda>("gp"), [erro, setErro] = useState(false);
  const salvar = (novas: LinhaDaTabela[]) => tabelas.salvar(monstroId, novas);
  const testeDaTabela = linhas.find(l => l.teste && !l.moeda)?.teste ?? "", comCd = linhas.some(l => l.cd && !l.moeda);
  const testesPossiveis = testeDaTabela && !TESTES_DE_COLHEITA.includes(testeDaTabela) ? [testeDaTabela, ...TESTES_DE_COLHEITA] : TESTES_DE_COLHEITA;
  const mudarTeste = (t: string) => salvar(linhas.map(l => { if (l.moeda || !l.cd) return l; const { teste: _t, ...resto } = l; void _t; return t ? { ...resto, teste: t } : resto; }));
  const incluir = (l: Omit<LinhaDaTabela, "id" | "chance" | "quantidade">) => salvar([...linhas, { id: novoId(), chance: 100, quantidade: "1", ...l }]);
  return <section className="ficha-pilha loot-tab" aria-label={`Loot aleatório de ${nome}`}>
    <h3 className="loot-tab-titulo">Loot aleatório</h3>
    <p className="muted loot-tab-ajuda">Sorteado quando a criatura entra num encontro. Um só teste por carcaça: cada item sai a partir da CD mínima dele (faixas).</p>
    {comCd && <label className="loot-tab-teste">Teste para colher<select disabled={!editavel} aria-label="Teste para colher a carcaça" value={testeDaTabela} onChange={e => mudarTeste(e.target.value)}><option value="">Escolher teste</option>{testesPossiveis.map(t => <option key={t} value={t}>{t}</option>)}</select></label>}
    {!tabelas.pronto && <p className="muted" role="status">Ainda não dá para editar: as tabelas por campanha dependem da atualização do banco.</p>}
    {!linhas.length ? <p className="muted">Sem tabela: a criatura entra sem tesouro.</p>
      : <ul className="loot-config-lista" aria-label="Linhas da tabela de loot">{linhas.map(l => <Linha key={l.id + l.chance + l.quantidade + (l.cd ?? "") + (l.teste ?? "")} l={l} teste={testeDaTabela} editavel={editavel}
        onMudar={n => salvar(linhas.map(x => (x.id === l.id ? n : x)))} onRemover={() => salvar(linhas.filter(x => x.id !== l.id))}/>)}</ul>}
    {editavel && <>
      <div className="loot-config-acoes">
        <button type="button" className="btn-secondary" onClick={() => setCatalogo(true)}><Plus size={15} aria-hidden="true"/> Selecionar itens do catálogo</button>
      </div>
      <div className="ini-form loot-tab-novo">
        <label>Incluir<select value={tipo} onChange={e => setTipo(e.target.value as "item" | "moeda")}><option value="item">Item avulso</option><option value="moeda">Moeda</option></select></label>
        {tipo === "item" ? <label>Nome<input maxLength={80} value={avulso} onChange={e => setAvulso(e.target.value)}/></label>
          : <label>Moeda<select value={moeda} onChange={e => setMoeda(e.target.value as Moeda)}>{denominacoes.filter(m => ativas.includes(m.chave)).map(m => <option key={m.chave} value={m.chave}>{ROTULO_MOEDA[m.chave as Moeda]}</option>)}</select></label>}
        <button type="button" className="btn-secondary" onClick={() => { if (tipo === "item" && !avulso.trim()) { setErro(true); return; } setErro(false); incluir(tipo === "moeda" ? { moeda, nome: ROTULO_MOEDA[moeda] } : { nome: avulso.trim() }); setAvulso(""); }}><Plus size={15} aria-hidden="true"/> Incluir</button>
      </div>
      {erro && <p role="alert" className="muted">Informe o nome do item.</p>}
    </>}
    {catalogo && <JanelaAdicionarItem titulo={`Itens do catálogo para ${nome}`} permiteCD personalizavel={false} onFechar={() => setCatalogo(false)}
      onAdicionar={selecionados => { salvar([...linhas, ...selecionados.map(s => ({ id: novoId(), itemId: s.itemId, nome: s.customName || s.nome, chance: 100, quantidade: String(s.quantity), ...(s.cd ? { cd: s.cd, ...(testeDaTabela ? { teste: testeDaTabela } : {}) } : {}) }))]); return true; }}/>}
  </section>;
}
