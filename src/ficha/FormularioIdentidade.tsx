/** Olho (público) ou cadeado (privado). Com `onTrocar`, é o botão que muda a escolha. */
function Marca({ publico, campo, onTrocar, desativada }: { publico: boolean; campo: string; onTrocar?: () => void; desativada?: boolean }) {
  const estado = publico ? "visível aos outros jogadores" : "privado", Icone = publico ? Eye : Lock;
  if (!onTrocar) return <span className="marca-visivel" role="img" aria-label={`${campo}: ${estado}`} title={estado}><Icone size={13} aria-hidden="true"/></span>;
  return <button type="button" className="marca-visivel" aria-pressed={publico} aria-label={`Mostrar ${campo} aos outros jogadores`} title={`${campo}: ${estado}`} disabled={desativada} onClick={onTrocar}><Icone size={13} aria-hidden="true"/></button>;
}

/** Identidade de um personagem de jogador: o MESMO formulário na criação, na edição e na ficha. Raça, classe, nível e antecedente vêm da
 *  ficha (não são pedidos aqui). A narrativa é privada (dono e mestre); o que os outros jogadores veem é só o que a privacidade publicar. */
import type { ReactNode, Ref } from "react";
import { Eye, Lock } from "lucide-react";
import { CampoRetrato } from "../criador/CampoRetrato";
import type { CharacterDraft } from "../rules/character-domain";
import { ehVisivel, ORIGEM_PUBLICA, publicIdentityCard, type ChavePublica, type ChaveVisivel, type ModoPublico, type PublicIdentity, type SheetPublicSource } from "../rules/public-identity";
import { CamposDeOrigem } from "../ui/CamposHistoria";
import { ExibicaoDoNome } from "../ui/ExibicaoDoNome";
import { CAMPOS_HISTORIA } from "./campos";
import "./ficha.css";

type Historia = NonNullable<CharacterDraft["story"]>;
const PUBLICOS: readonly [ChavePublica, string, string][] = [["name", "Nome", "Nome público"], ["alias", "Alcunha", "Alcunha pública"], ["race", "Raça", "Raça pública"], ["characterClass", "Classe", "Classe pública"], ["level", "Nível", "Nível público"]];

export function FormularioIdentidade({ draft, onDraft, identity, onIdentity, origem, somenteFicha, campaignId, nomeRef, comRetrato = true, semExibicao, rotuloDoNome = "Nome do personagem" }: {
  draft: CharacterDraft; onDraft: (d: CharacterDraft) => void;
  identity: PublicIdentity; onIdentity: (i: PublicIdentity) => void; origem: SheetPublicSource;
  /** O mestre editando a ficha de outra pessoa: a apresentação aos jogadores é só do dono. */ somenteFicha?: boolean;
  campaignId: string; nomeRef?: Ref<HTMLInputElement>; /** Ficha de NPC: a preferência de nome é da página dele. */ semExibicao?: boolean; comRetrato?: boolean; rotuloDoNome?: string;
}) {
  const historia: Historia = draft.story ?? {};
  const contar = (h: Historia) => onDraft({ ...draft, story: h });
  const texto = (id: keyof Historia, rotulo: string, linhas: number, maximo: number) => <div className="campo-visivel"><label>{rotulo}
    <textarea aria-label={rotulo} rows={linhas} maxLength={maximo} value={historia[id] ?? ""} onChange={e => contar({ ...historia, [id]: e.target.value })}/></label>
    <Marca publico={false} campo={rotulo}/></div>;
  const trocar = (k: ChaveVisivel) => {
    const publico = !ehVisivel(identity, k), proxima: PublicIdentity = { ...identity, visivel: { ...identity.visivel, [k]: publico } };
    // a descrição escondida sai da linha pública (legível pelos jogadores) e fica guardada na ficha privada
    if (k === "description") {
      const { descricao: guardada, ...resto } = historia;
      proxima.description = publico ? guardada ?? "" : "";
      contar(publico || !identity.description ? resto : { ...resto, descricao: identity.description });
    }
    onIdentity(proxima);
  };
  const marca = (k: ChaveVisivel, campo: string) => <Marca publico={ehVisivel(identity, k)} campo={campo} desativada={somenteFicha} onTrocar={() => trocar(k)}/>;
  const descricaoPublica = ehVisivel(identity, "description");
  const cartao = publicIdentityCard(identity, { ...origem, portrait: draft.portrait ?? origem.portrait, display: draft.nameDisplay });
  const semNome = !somenteFicha && !cartao.name && !cartao.alias;
  // a privacidade fica recolhida: acessível, sem ocupar o formulário (abre sozinha quando precisa de correção)
  const publicar = (children: ReactNode) => <details className="identidade-privacidade" open={semNome || undefined}><summary>O que os outros jogadores veem</summary>{children}</details>;
  return <div className="formulario-identidade">
    <div className="identidade-topo">
      {comRetrato && <CampoRetrato valor={draft.portrait ?? ""} campaignId={campaignId} onChange={portrait => onDraft({ ...draft, portrait })}/>}
      <div className="identidade-coluna">
      <div className="identidade-curtos">
        <label>{rotuloDoNome}<input ref={nomeRef} aria-label={rotuloDoNome} value={draft.name} maxLength={120} onChange={e => onDraft({ ...draft, name: e.target.value })}/></label>
        <label>Alcunha<input aria-label="Alcunha" value={draft.nickname ?? ""} maxLength={120} onChange={e => onDraft({ ...draft, nickname: e.target.value })}/></label>
        {!semExibicao && <ExibicaoDoNome nome={draft.name} alcunha={draft.nickname} valor={draft.nameDisplay} onChange={v => { const { nameDisplay: _antes, ...resto } = draft; onDraft(v === "name" ? resto : { ...resto, nameDisplay: v }); }}/>}
      </div>
      </div>
    </div>
    <div className="identidade-origem"><CamposDeOrigem value={historia} onChange={contar} marca={id => marca(ORIGEM_PUBLICA[id], id === "ocupacao" ? "Ocupação" : id === "naturalidade" ? "Naturalidade" : "Residência")}/></div>
    <div className="campo-visivel"><label>Descrição
      <textarea aria-label="Descrição" rows={3} maxLength={4000} disabled={somenteFicha && descricaoPublica} value={descricaoPublica ? identity.description : historia.descricao ?? ""}
        onChange={e => descricaoPublica ? onIdentity({ ...identity, description: e.target.value }) : contar({ ...historia, descricao: e.target.value })}/></label>
      {marca("description", "Descrição")}</div>
    {CAMPOS_HISTORIA.map(([id, rotulo]) => <div key={id}>{texto(id, rotulo, id === "historia" ? 6 : 3, id === "historia" ? 8000 : 1500)}</div>)}
    {texto("observacoes", "Observações", 3, 1500)}
    {somenteFicha ? <p className="notice identidade-largo" role="note">A apresentação aos outros jogadores pertence ao dono do personagem. Como mestre, você edita a ficha, mas não a altera.</p>
      : publicar(<>
        <p className="muted">Nada aqui muda a ficha. O retrato é o mesmo; atributos, PV, CA e inventário nunca aparecem.</p>
        <div className="identidade-curtos">{PUBLICOS.map(([chave, rotulo, personalizado]) => { const campo = identity[chave]; return <div key={chave} className="identidade-campo">
          <label>{rotulo}<select aria-label={"Visibilidade " + rotulo} value={campo.mode} onChange={e => onIdentity({ ...identity, [chave]: { mode: e.target.value as ModoPublico, value: campo.value } })}>
            <option value="sheet">{"Usar da ficha" + (origem[chave] ? ` (${origem[chave]})` : " (vazio)")}</option><option value="custom">Personalizar</option><option value="hidden">Ocultar</option></select></label>
          {campo.mode === "custom" && <label>{personalizado}<input aria-label={personalizado} maxLength={120} value={campo.value ?? ""} onChange={e => onIdentity({ ...identity, [chave]: { mode: "custom", value: e.target.value } })}/></label>}
        </div>; })}</div>
        {semNome && <p role="alert" className="notice err">Apresente ao menos o nome ou a alcunha.</p>}
      </>)}
  </div>;
}

/** Consulta da identidade: só o que está preenchido, sem repetir nome, retrato, raça, classe ou nível do cabeçalho. Mesma ordem do
 *  formulário. Com `identidade` (dono ou mestre), cada campo mostra se é público; sem ela, nenhuma marca. */
export function ConsultaIdentidade({ historia, descricao, identidade }: { historia: Historia; descricao?: string; identidade?: PublicIdentity }) {
  const marca = (k: ChaveVisivel | null, campo: string) => identidade && <Marca publico={!!k && ehVisivel(identidade, k)} campo={campo}/>;
  const linhas = ([["Ocupação", historia.ocupacao, "occupation"], ["Naturalidade", historia.naturalidade, "birthplace"], ["Residência", historia.residencia, "residence"]] as const).filter(([, v]) => v?.trim());
  const textos = ([["Descrição", descricao?.trim() ? descricao : historia.descricao, "description"], ["História", historia.historia, null], ["Vínculos pessoais", historia.vinculos, null], ["Observações", historia.observacoes, null]] as const).filter(([, v]) => v?.trim());
  return <div className="consulta-identidade">
    {linhas.length > 0 && <dl className="carta-fatos identidade-origem">{linhas.map(([r, v, k]) => <div key={r}><dt>{r} {marca(k, r)}</dt><dd>{v!.trim()}</dd></div>)}</dl>}
    {textos.map(([r, v, k]) => <section key={r} aria-label={r}><h2>{r} {marca(k, r)}</h2><p className="ficha-texto">{v!.trim()}</p></section>)}
  </div>;
}
