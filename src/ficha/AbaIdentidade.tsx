/** Aba Identidade da ficha: consulta dos dados narrativos do personagem. Editar abre o mesmo formulário da criação, e o botão fica no
 *  cabeçalho da ficha (que já mostra retrato, nome, raça, classe e nível). */
import { useContext, useState } from "react";
import { createPortal } from "react-dom";
import { Pencil } from "lucide-react";
import { useUnsavedGuard } from "../unsaved";
import { OrigemAbaContext } from "../abrirEmAba";
import type { ReactNode } from "react";
import type { CharacterDraft } from "../rules/character-domain";
import type { PublicIdentity, SheetPublicSource } from "../rules/public-identity";
import { Modal } from "../ui/Modal";
import type { TabSpec } from "../workspace";
import { CartaEmbutidaContext } from "./CabecalhoFicha";
import { ConsultaIdentidade, FormularioIdentidade } from "./FormularioIdentidade";
import { historiaComLugares, useLugaresDoPersonagem } from "./lugares";

export function AbaIdentidade({ identity, source, editavel, onChange, draft, onDraft, personagemId, campaignId, relacionados, onOpenContent }: {
  /** Abre a consulta do local vinculado. */ onOpenContent?: (s: TabSpec) => void;
  personagemId?: string; campaignId: string;
  /** Registros e Descobertas relacionados: o mesmo componente de todas as consultas. */ relacionados?: ReactNode;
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
  // com vínculo, naturalidade e residência mostram o nome do local, clicável, no próprio campo (e não em Registros relacionados)
  const consulta = { ...base.story };
  const lugar = (k: "originates" | "resident") => { const l = lugares?.find(x => x.kind === k); return l?.title ? { id: l.locationId, titulo: l.title } : undefined; };
  const botao = <button type="button" className="ficha-botao" onClick={abrir}><Pencil size={13} aria-hidden="true"/> Editar identidade</button>;
  return <section className="ficha-bloco ficha-bloco-aberto ficha-identidade-propria" aria-label="Identidade">
    {encaixe ? createPortal(botao, encaixe) : <div className="ficha-titulo"><h2>Identidade</h2>{botao}</div>}
    <ConsultaIdentidade historia={consulta} descricao={identity.description} identidade={identity} lugares={{ naturalidade: lugar("originates"), residencia: lugar("resident") }} onAbrir={onOpenContent}/>
    {relacionados}
    {editando && <Modal titulo="Editar identidade" largura={820} sistema="sistema-dnd" onFechar={() => setEditando(false)} acoes={<><button type="button" className="btn-primary" disabled={gravando || !rascunho.name.trim()} onClick={() => void salvar()}>{gravando ? "Salvando…" : "Salvar"}</button><button type="button" className="btn-secondary" onClick={() => setEditando(false)}>Cancelar</button></>}>
      {erro && <p role="alert" className="notice err">{erro}</p>}
      <FormularioIdentidade draft={rascunho} onDraft={setRascunho} identity={publica} onIdentity={setPublica} origem={{ ...source, name: rascunho.name, alias: rascunho.nickname ?? "" }} somenteFicha={!editavel} campaignId={campaignId} rotuloDoNome="Nome"/>
    </Modal>}
  </section>;
}
