// "Criar local dentro deste" e "Vincular local existente": o mesmo par de ações no cartão do local e na página dele.
import { useState } from "react";
import { MapPin, Plus } from "lucide-react";
import { useCampaigns } from "../CampaignsContext";
import { Aviso } from "../Diario";
import { Modal } from "../ui/Modal";
import type { AcaoDeMenu } from "../ui/MenuDeAcoes";
import { avisarConhecimento, useCodexApi } from "./conhecimento";
import type { LinhaCompendio } from "./consulta";
import { EditorConhecimento } from "./RegistrosCampanha";

export function useFilhosDeLocal(locais: LinhaCompendio[], pais: Map<string, string> | undefined) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [alvo, setAlvo] = useState<LinhaCompendio | null>(null), [modo, setModo] = useState<"criar" | "vincular" | null>(null);
  const [escolhido, setEscolhido] = useState(""), [erro, setErro] = useState("");
  const fechar = () => { setModo(null); setAlvo(null); setEscolhido(""); };
  /** O novo local fica dentro do alvo: o vínculo é o mesmo "Local superior" do cadastro. */
  const ligar = async (filho: string) => {
    if (!api || !cid || !alvo) return false;
    try { await api.link(cid, filho, alvo.id, { kind: "located", label: "Local superior", inverse: "Contém" }); avisarConhecimento(); return true; }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível vincular."); return false; }
  };
  // fora da lista: o próprio local, quem está acima dele e quem já está dentro (senão o vínculo faria um ciclo)
  const acima = new Set<string>(), dentro = new Set<string>();
  for (let id = alvo ? pais?.get(alvo.id) : undefined; id && !acima.has(id); id = pais?.get(id)) acima.add(id);
  for (const l of locais) for (let id: string | undefined = l.id, n = 0; id && n < 20; id = pais?.get(id), n++) if (alvo && id === alvo.id) { dentro.add(l.id); break; }
  const elegiveis = locais.filter(r => r.category === "location" && r.id !== alvo?.id && !acima.has(r.id) && !dentro.has(r.id));
  const acoes = (local: LinhaCompendio, mestre: boolean): AcaoDeMenu[] => !mestre || !api || !local.entry ? [] : [
    { rotulo: "Criar local dentro deste", icone: Plus, acao: () => { setAlvo(local); setModo("criar"); } },
    { rotulo: "Vincular local existente", icone: MapPin, acao: () => { setAlvo(local); setModo("vincular"); } },
  ];
  const janelas = <>
    {erro && <Aviso erro t={erro}/>}
    {modo === "criar" && <EditorConhecimento category="location" entry={null} onDone={id => { const l = ligar; fechar(); if (id) void l(id); }}/>}
    {modo === "vincular" && alvo && <Modal titulo={`Vincular local a ${alvo.title}`} onFechar={fechar} acoes={<button type="button" className="btn-primary" disabled={!escolhido} onClick={() => void ligar(escolhido).then(ok => { if (ok) fechar(); })}>Vincular</button>}>
      <label>Local existente<select value={escolhido} onChange={e => setEscolhido(e.target.value)}><option value="">Escolher…</option>{elegiveis.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <p className="muted">O local escolhido passa a ficar dentro de {alvo.title}.</p></Modal>}
  </>;
  return { acoes, janelas };
}
