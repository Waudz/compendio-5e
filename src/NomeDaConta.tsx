/** Conta sem nome próprio (o banco usa o começo do e-mail): grava o nome pedido no cadastro ou pergunta uma vez ao entrar. */
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { createProfileApi, PERFIL_ATUALIZADO, validarNomePerfil } from "./profiles";
import { Modal } from "./ui/Modal";

const chave = (id: string) => `compendio5e:nome-confirmado:${id}`;
export const nomeDoEmail = (nome: string, email: string) => !nome.trim() || nome === email.split("@")[0].slice(0, 60);

export function NomeDaConta() {
  const { user, client } = useAuth();
  const id = user?.id, email = user?.email ?? "", informado = String(user?.user_metadata?.nome ?? "").trim();
  const perfil = useMemo(() => client && id ? createProfileApi(client, id) : null, [client, id]);
  const [pedir, setPedir] = useState(false), [nome, setNome] = useState(""), [erro, setErro] = useState(""), [salvando, setSalvando] = useState(false);
  const salvar = async (valor: string) => {
    const r = await perfil!.save(valor);
    if (!r.ok) return r;
    try { localStorage.setItem(chave(id!), "1"); } catch { /* só pergunta de novo */ }
    window.dispatchEvent(new Event(PERFIL_ATUALIZADO));
    return r;
  };
  useEffect(() => {
    setPedir(false); setNome(""); setErro("");
    if (!perfil || !email) return;
    try { if (localStorage.getItem(chave(id!))) return; } catch { /* segue */ }
    let vivo = true;
    void perfil.load().then(async r => {
      if (!vivo || !r.ok || !nomeDoEmail(r.data, email)) return;
      if (!validarNomePerfil(informado) && (await salvar(informado)).ok) return;
      if (vivo) setPedir(true);
    });
    return () => { vivo = false; };
  }, [perfil, email]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!pedir) return null;
  const enviar = async () => {
    const invalido = validarNomePerfil(nome); if (invalido) { setErro(invalido); return; }
    setSalvando(true); const r = await salvar(nome); setSalvando(false);
    if (r.ok) setPedir(false); else setErro(r.error);
  };
  return <Modal titulo="Como você quer ser chamado?" onFechar={() => setPedir(false)} ocupado={salvando}
    acoes={<button type="button" className="btn-primary" disabled={salvando} onClick={() => void enviar()}>{salvando ? "Salvando…" : "Salvar nome"}</button>}>
    <form onSubmit={e => { e.preventDefault(); void enviar(); }}>
      <p className="muted">É o nome que o mestre e o grupo veem. Dá para mudar depois em Conta.</p>
      <label>Seu nome<input autoComplete="nickname" maxLength={60} value={nome} onChange={e => setNome(e.target.value)}/></label>
      {erro && <p className="notice err" role="alert">{erro}</p>}
    </form></Modal>;
}
