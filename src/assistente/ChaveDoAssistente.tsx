// Gerenciar campanha → Assistente: o mestre gera o endereço do conector do Claude para ESTA campanha
// e revoga quando quiser. Só aparece quando o banco tem a migração 0069.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabase";

type Chave = { id: string; nome: string; prefixo: string; criadaEm: string; usadaEm: string | null; minha: boolean };
const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "nunca");
export const enderecoDoConector = (chave: string) =>
  `${String(import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/$/, "")}/functions/v1/assistente?chave=${chave}`;

export function ChaveDoAssistente({ campanha }: { campanha: string }) {
  const [disponivel, setDisponivel] = useState(false), [chaves, setChaves] = useState<Chave[]>([]);
  const [nome, setNome] = useState("Claude"), [nova, setNova] = useState<string>(), [erro, setErro] = useState(""), [ocupado, setOcupado] = useState(false);
  const carregar = useCallback(async () => {
    if (!supabase) return;
    const r = await supabase.rpc("assistant_keys", { p_campaign: campanha });
    if (r.error) { setDisponivel(false); return; }
    setDisponivel(true); setChaves(r.data as Chave[]);
  }, [campanha]);
  useEffect(() => { void carregar(); }, [carregar]);
  if (!disponivel || !supabase) return null;
  const cliente = supabase;
  const gerar = async () => {
    setOcupado(true); setErro("");
    const r = await cliente.rpc("assistant_key_create", { p_campaign: campanha, p_name: nome.trim() || "Claude" });
    setOcupado(false);
    if (r.error) { setErro(r.error.message.includes("limite_de_chaves") ? "Já há 5 chaves ativas. Revogue uma antes." : "Não foi possível gerar a chave."); return; }
    setNova(r.data as string); void carregar();
  };
  const revogar = async (id: string) => {
    setOcupado(true);
    const r = await cliente.rpc("assistant_key_revoke", { p_campaign: campanha, p_id: id });
    setOcupado(false);
    if (r.error) setErro("Não foi possível revogar."); else void carregar();
  };
  return <>
    <h2>Assistente (Claude)</h2>
    <p>Gera um endereço para adicionar como conector no Claude. Com ele, o Claude lê o Compêndio desta campanha e cria ou edita monstros, itens, NPCs, locais e organizações em seu nome. Tudo nasce oculto para os jogadores e nada é excluído por ali. Trate o endereço como uma senha: quem o tiver age como mestre nesta campanha até você revogar.</p>
    {nova && <div className="notice ok" role="status">
      <p>Copie agora: o endereço não será mostrado de novo. No Claude, vá em Configurações → Conectores → Adicionar conector personalizado e cole-o.</p>
      <code className="code" style={{ wordBreak: "break-all" }}>{enderecoDoConector(nova)}</code>
      <div className="row"><button type="button" className="btn-secondary" onClick={() => void navigator.clipboard?.writeText(enderecoDoConector(nova))}>Copiar endereço</button>
        <button type="button" className="btn-secondary" onClick={() => setNova(undefined)}>Já copiei</button></div>
    </div>}
    <ul className="camp-list">{chaves.map(c => <li key={c.id} className="camp">
      <div><strong>{c.nome}</strong> <code className="code">{c.prefixo}…</code> <span className="badge">criada {quando(c.criadaEm)}</span> <span className="badge">último uso {quando(c.usadaEm)}</span></div>
      <div className="row"><button type="button" className="btn-secondary" disabled={ocupado} onClick={() => void revogar(c.id)}>Revogar</button></div></li>)}</ul>
    {chaves.length === 0 && <p>Nenhuma chave ativa.</p>}
    <div className="row">
      <label>Nome da chave<input value={nome} maxLength={60} onChange={e => setNome(e.target.value)}/></label>
      <button type="button" className="btn-primary" disabled={ocupado} onClick={() => void gerar()}>{ocupado ? "Gerando…" : "Gerar endereço do conector"}</button>
    </div>
    {erro && <div className="notice err" role="alert">{erro}</div>}
  </>;
}
