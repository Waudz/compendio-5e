/** Aba Identidade da ficha: consulta dos dados narrativos do personagem. Editar abre o mesmo formulário da criação, e o botão fica no
 *  cabeçalho da ficha (que já mostra retrato, nome, raça, classe e nível). */
import { useContext, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil } from "lucide-react";
import { useUnsavedGuard } from "../unsaved";
import { OrigemAbaContext } from "../abrirEmAba";
import type { CharacterDraft } from "../rules/character-domain";
import { presentation, publicIdentityCard, type PublicIdentity, type SheetPublicSource } from "../rules/public-identity";
import { Modal } from "../ui/Modal";
import { CartaEmbutidaContext } from "./CabecalhoFicha";
import { ConsultaIdentidade, FormularioIdentidade } from "./FormularioIdentidade";
import { historiaComLugares, useLugaresDoPersonagem } from "./lugares";

export function AbaIdentidade({ identity, source, editavel, onChange, draft, onDraft, personagemId, campaignId }: {
  personagemId?: string; campaignId: string;
  draft: CharacterDraft;
  /** Grava a ficha (narrativa, nome e alcunha). */ onDraft: (d: CharacterDraft) => void;
  identity: PublicIdentity; source: SheetPublicSource;
  /** Falso quando quem olha não é o dono: a apresentação publicada não é editável. */
  editavel: boolean; onChange: (identity: PublicIdentity) => void;
}) {
  const [editando, setEditando] = useState(false), [rascunho, setRascunho] = useState(draft), [publica, setPublica] = useState(identity);
  const origem = useContext(OrigemAbaContext), encaixe = useContext(CartaEmbutidaContext);
  const { lugares, gravar } = useLugaresDoPersonagem(personagemId), [erro, setErro] = useState(""), [gravando, setGravando] = useState(false);
  // naturalidade e residência vêm dos vínculos do Compêndio: a mesma informação em todas as telas
  const base: CharacterDraft = { ...draft, story: historiaComLugares(draft.story ?? {}, lugares) };
  useUnsavedGuard(origem ?? "ficha", editando && (JSON.stringify(rascunho) !== JSON.stringify(base) || JSON.stringify(publica) !== JSON.stringify(identity)));
  const abrir = () => { setRascunho(base); setPublica(identity); setErro(""); setEditando(true); };
  const salvar = async () => {
    setGravando(true); setErro("");
    // os vínculos vão primeiro: se o servidor recusar, nada é salvo e o formulário continua aberto
    try { const historia = await gravar(rascunho.story ?? {}); if (editavel) onChange(publica); onDraft({ ...rascunho, story: historia }); setEditando(false); }
    catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível salvar os vínculos. Nada foi alterado."); }
    finally { setGravando(false); }
  };
  const cartao = publicIdentityCard(identity, { ...source, portrait: draft.portrait ?? source.portrait }), visto = presentation(cartao);
  const botao = <button type="button" className="ficha-botao" aria-label="Editar identidade" onClick={abrir}><Pencil size={13} aria-hidden="true"/> Editar</button>;
  return <section className="ficha-bloco ficha-bloco-aberto ficha-identidade-propria" aria-label="Identidade">
    {encaixe ? createPortal(botao, encaixe) : <div className="row">{botao}</div>}
    <ConsultaIdentidade historia={base.story ?? {}} descricao={identity.description}
      publico={editavel ? [visto.nome, visto.alcunha && `“${visto.alcunha}”`, cartao.race, cartao.characterClass, cartao.level && `nível ${cartao.level}`].filter(Boolean).join(", ") : null}/>
    {editando && <Modal titulo="Editar identidade" largura={820} sistema="sistema-dnd" onFechar={() => setEditando(false)} acoes={<><button type="button" className="btn-primary" disabled={gravando || !rascunho.name.trim()} onClick={() => void salvar()}>{gravando ? "Salvando…" : "Salvar"}</button><button type="button" className="btn-secondary" onClick={() => setEditando(false)}>Cancelar</button></>}>
      {erro && <p role="alert" className="notice err">{erro}</p>}
      <FormularioIdentidade draft={rascunho} onDraft={setRascunho} identity={publica} onIdentity={setPublica} origem={{ ...source, name: rascunho.name, alias: rascunho.nickname ?? "" }} somenteFicha={!editavel} campaignId={campaignId} rotuloDoNome="Nome"/>
    </Modal>}
  </section>;
}
