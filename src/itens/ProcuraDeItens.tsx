/** "Procurar item" da página Itens (0104), só do mestre: escolhe um item do catálogo e vê onde ele está agora (à venda, em recipientes,
 *  com NPCs e personagens) e quais criaturas podem soltá-lo. Só leitura: nada é gravado e nada é mostrado aos jogadores. */
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useCampaigns } from "../CampaignsContext";
import { useEscopo } from "../CombateCompartilhado";
import { todosOsMonstros } from "../catalogue/contratos";
import { useCodexApi } from "../compendio/conhecimento";
import { useNuvem } from "../nuvem";
import { agruparAchados, criaturasQueSoltam, lerAchados, textoDaQuantidade, type Achado } from "../procuraDeItens";
import { useTabelasDeLoot } from "../useTabelasDeLoot";
import { Aviso } from "../Diario";
import { Modal } from "../ui/Modal";
import { textoDoValor } from "./Movimentacao";
import { PesquisaDeItens } from "./PesquisaDeItens";
import { itemPorNome } from "./itemPorNome";
import "./receitas.css";

export function BotaoProcurarItem() {
  const { active } = useCampaigns(), api = useCodexApi(), [aberto, setAberto] = useState(false), [pronto, setPronto] = useState<boolean>();
  useEffect(() => { let vivo = true; void (api?.procuraDeItens?.() ?? Promise.resolve(false)).then(ok => { if (vivo) setPronto(ok); }, () => { if (vivo) setPronto(false); }); return () => { vivo = false; }; }, [api]);
  if (active?.role !== "mestre" || !api?.procurarItem) return null;
  return <>
    <button type="button" className="btn-secondary" disabled={pronto === false} title={pronto === false ? "Ainda não está disponível nesta campanha." : "Ver onde um item está: comércios, recipientes, NPCs e personagens"} onClick={() => setAberto(true)}>
      <Search size={15} aria-hidden="true"/> Procurar item</button>
    {aberto && <JanelaDeProcura onFechar={() => setAberto(false)}/>}
  </>;
}

function JanelaDeProcura({ onFechar }: { onFechar: () => void }) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id, { userId, campaignId, podeGerenciar } = useEscopo(), tabelas = useTabelasDeLoot(userId, campaignId, podeGerenciar, useNuvem());
  const [alvo, setAlvo] = useState<{ id: string; nome: string }>(), [achados, setAchados] = useState<Achado[]>(), [erro, setErro] = useState(""), [nomes, setNomes] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => { let vivo = true; void todosOsMonstros().then(m => { if (vivo) setNomes(new Map(m.map(x => [x.id, x.nome]))); }, () => undefined); return () => { vivo = false; }; }, []);
  useEffect(() => {
    setAchados(undefined); setErro("");
    if (!alvo || !api?.procurarItem || !cid) return;
    let vivo = true;
    void api.procurarItem(cid, alvo.id).then(r => { if (vivo) setAchados(lerAchados(r)); }, e => { if (vivo) setErro(e instanceof Error ? e.message : "Não foi possível procurar agora."); });
    return () => { vivo = false; };
  }, [alvo, api, cid]);
  const grupos = useMemo(() => agruparAchados(achados ?? []), [achados]);
  const fontes = useMemo(() => (alvo ? criaturasQueSoltam(tabelas.todas, alvo.id, nomes, itemPorNome) : []), [tabelas.todas, alvo, nomes]);
  return <Modal titulo="Procurar item" onFechar={onFechar} largura={720} sistema="sistema-dnd">
    <div className="rec-secao">
      <PesquisaDeItens rotulo="Item" nomeDoCampo="Pesquisar item para procurar" permitido={id => !id.startsWith("unid-")} documentos={[]} icone={Search} rotuloDoBotao={nome => `Procurar ${nome}`} onAdicionar={(id, nome) => setAlvo({ id, nome })}/>
      {alvo && <h3 className="rec-titulo-resultado">{alvo.nome}</h3>}
      {alvo && !achados && !erro && <p className="muted" role="status">Procurando…</p>}
      {erro && <Aviso t={erro} erro/>}
      {achados && !grupos.length && <p className="muted">Ninguém tem este item agora.</p>}
      {grupos.map(g => <section key={g.tipo} className="rec-secao" aria-label={g.titulo}><h3>{g.titulo}</h3>
        <ul className="rec-lista">{g.itens.map(a => <li key={a.id} className="rec-linha"><div className="rec-linha-texto"><strong>{a.nome}</strong>
          <small>{[a.local && a.tipo !== "personagem" ? a.local : "", a.dono ? `de ${a.dono}` : "", textoDaQuantidade(a),
            a.preco && (a.ilimitado || a.quantidade > 0) ? `${textoDoValor({ v: a.preco.v, u: a.preco.u as Parameters<typeof textoDoValor>[0]["u"] })} cada` : ""].filter(Boolean).join(" · ")}</small></div></li>)}</ul></section>)}
      {alvo && fontes.length > 0 && <section className="rec-secao" aria-label="Criaturas que podem soltar"><h3>Pode ser encontrado em criaturas</h3>
        <ul className="rec-lista">{fontes.map(f => <li key={f.monstroId} className="rec-linha"><div className="rec-linha-texto"><strong>{f.nome}</strong><small>{f.chance}% de chance · quantidade {f.quantidade}</small></div></li>)}</ul></section>}
    </div>
  </Modal>;
}
