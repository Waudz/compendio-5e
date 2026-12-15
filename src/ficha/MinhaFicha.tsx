import { Carregando } from "../ui/Carregando";
import { armazenamentoLocalExperimental } from "../criador/armazenamento";
import { CriadorGuiado } from "../criador/CriadorGuiado";
// "Ficha" do jogador (computador e celular): abre direto o personagem ativo dele; troca e gerenciamento ficam aqui dentro.
import { useEffect, useState } from "react";
import { Plus, Settings2 } from "lucide-react";
import { useAuth } from "../AuthContext";
import { rascunhoNovoPendente } from "../criador/recuperacao";
import { useCampaigns } from "../CampaignsContext";
import { useCiclo } from "../CicloPersonagens";
import { useFichas, useRegistros } from "../RegistrosContext";
import { useVersaoRegistros } from "../registrosStore";
import { listarPersonagens, type PersonagemCampanha } from "../personagensCampanha";
import { FichaRoteada } from "../FichaRoteada";
import { personagemEmOutraAba } from "../navigation";
import { PersonagensPanel } from "../Personagens";
import { Modal } from "../ui/Modal";
import { useUnsaved } from "../unsaved";
import type { TabSpec } from "../workspace";
import { gravarFichaAtiva, lerFichaAtiva } from "./fichaAtiva";
import "./ficha.css";


export function MinhaFicha({ onOpenContent }: { onOpenContent: (s: TabSpec) => void }) {
  const registros = useRegistros(), fichas = useFichas(), { active } = useCampaigns(), { user } = useAuth(), versao = useVersaoRegistros();
  const ciclo = useCiclo(), unsaved = useUnsaved();
  const cid = active?.campaign.id, uid = user?.id;
  const [dados, setDados] = useState<{ cid: string; meus?: PersonagemCampanha[]; erro?: string }>();
  const [tentativa, setTentativa] = useState(0), [escolhido, setEscolhido] = useState<string | null>(null), [gerenciando, setGerenciando] = useState(false);
  useEffect(() => {
    if (!registros || !cid || !uid) return; let vivo = true;
    listarPersonagens(cid, { registros, fichas, userId: uid }).then(
      r => { if (vivo) setDados(r.ok ? { cid, meus: r.data.personagens.filter(p => p.meu) } : { cid, erro: r.error }); },
      () => { if (vivo) setDados({ cid, erro: "Não foi possível carregar os seus personagens." }); });
    return () => { vivo = false; };
  }, [registros, fichas, cid, uid, versao, tentativa]);

  if (!cid || !uid || !registros) return <div className="content"><h1>Ficha</h1><p className="notice">Os personagens pertencem a uma campanha. Escolha uma campanha ativa.</p></div>;
  const atual = dados?.cid === cid ? dados : undefined;
  if (!atual) return <Carregando texto="Carregando ficha…" forma="ficha"/>;
  const meus = [...(atual.meus ?? [])];
  // Sem API de fichas, a demonstração usa exclusivamente o adaptador local, isolado por conta e campanha.
  const locais = !fichas ? armazenamentoLocalExperimental(uid, cid).listar() : [];
  for (const g of locais) if (!meus.some(p => p.id === g.id)) meus.push({ id: g.id, nome: g.nome, alcunha: null, classe: g.classId ?? "Aventureiro", nivel: g.nivel, atualizadoEm: g.atualizadoEm, situacao: "ativo", retratoUrl: null, retratoCaminho: null, guiado: true, comFicha: true, meu: true, publicado: false });
  const lembrado = escolhido ?? lerFichaAtiva(uid, cid);
  const ativo = meus.find(p => p.id === lembrado) ?? [...meus].sort((a, b) => (b.atualizadoEm ?? "").localeCompare(a.atualizadoEm ?? ""))[0];
  if (ativo && lerFichaAtiva(uid, cid) !== ativo.id) gravarFichaAtiva(uid, cid, ativo.id);
  const criar = () => onOpenContent({ kind: "criador", ref: rascunhoNovoPendente(uid, cid) ?? `novo-${crypto.randomUUID()}`, title: "Novo personagem" });
  const escolher = (id: string) => unsaved.guard("all", () => {
    setGerenciando(false);
    // já aberto numa aba própria: vai até ela, sem montar a mesma ficha aqui também
    if (id !== ativo?.id && personagemEmOutraAba(id)) { onOpenContent({ kind: "ficha", ref: id, title: meus.find(p => p.id === id)?.nome }); return; }
    gravarFichaAtiva(uid, cid, id); setEscolhido(id);
  });

  return <div className="minha-ficha">
    <div className="minha-ficha-barra">
      {meus.length > 1 && <label>Personagem<select aria-label="Personagem ativo" value={ativo.id} onChange={e => escolher(e.target.value)}>{meus.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>}
      <button type="button" className="btn-link" onClick={() => setGerenciando(true)}><Settings2 size={14} aria-hidden="true"/> Gerenciar personagens</button>
    </div>
    {ciclo.ofertas.map(o => <p key={o.id} className="notice" role="note">O mestre quer transferir <strong>{o.title}</strong> para você.{" "}<button type="button" className="btn-secondary" onClick={() => ciclo.abrirOferta(o)}>Responder</button></p>)}
    {atual.erro ? <div className="content" role="alert"><p>{atual.erro}</p><button type="button" className="btn-secondary" onClick={() => setTentativa(n => n + 1)}>Tentar de novo</button></div>
      : ativo ? locais.some(g => g.id === ativo.id) ? <CriadorGuiado key={ativo.id} id={ativo.id} onOpenContent={onOpenContent} initialView/> : <FichaRoteada key={ativo.id} id={ativo.id} onOpenContent={onOpenContent}/>
      : <div className="content"><h1>Ficha</h1><p className="muted" data-testid="ficha-vazia">Você ainda não tem um personagem nesta campanha.</p>
        <button type="button" className="btn-primary" onClick={criar}><Plus size={15} aria-hidden="true"/> Criar personagem</button></div>}
    {gerenciando && <Modal titulo="Gerenciar personagens" largura={820} onFechar={() => setGerenciando(false)}>
      <PersonagensPanel somenteMeus emJanela onOpenContent={s => { if (s.kind === "ficha") escolher(s.ref); else { setGerenciando(false); onOpenContent(s); } }}/>
    </Modal>}
  </div>;
}
