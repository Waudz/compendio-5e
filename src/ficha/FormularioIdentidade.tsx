/** Identidade de um personagem de jogador: o MESMO formulário na criação, na edição e na ficha. Raça, classe, nível e antecedente vêm da
 *  ficha (não são pedidos aqui). A narrativa é privada (dono e mestre); o que os outros jogadores veem é só o que a privacidade publicar. */
import type { ReactNode, Ref } from "react";
import { CampoRetrato } from "../criador/CampoRetrato";
import type { CharacterDraft } from "../rules/character-domain";
import { publicIdentityCard, type ChavePublica, type ModoPublico, type PublicIdentity, type SheetPublicSource } from "../rules/public-identity";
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
  const texto = (id: keyof Historia, rotulo: string, linhas: number, maximo: number) => <label className="identidade-largo">{rotulo}
    <textarea aria-label={rotulo} rows={linhas} maxLength={maximo} value={historia[id] ?? ""} onChange={e => contar({ ...historia, [id]: e.target.value })}/></label>;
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
        <CamposDeOrigem value={historia} onChange={contar}/>
        {!semExibicao && <ExibicaoDoNome nome={draft.name} alcunha={draft.nickname} valor={draft.nameDisplay} onChange={v => { const { nameDisplay: _antes, ...resto } = draft; onDraft(v === "name" ? resto : { ...resto, nameDisplay: v }); }}/>}
      </div>
      <label className="identidade-largo">Descrição<small className="muted"> pode ser publicada aos jogadores</small>
        <textarea aria-label="Descrição" rows={3} maxLength={4000} disabled={somenteFicha} value={identity.description} onChange={e => onIdentity({ ...identity, description: e.target.value })}/></label>
      </div>
    </div>
    {CAMPOS_HISTORIA.map(([id, rotulo]) => <div key={id} className="identidade-largo">{texto(id, rotulo, id === "historia" ? 6 : 3, id === "historia" ? 8000 : 1500)}</div>)}
    {texto("observacoes", "Observações", 3, 1500)}
    <p className="muted identidade-largo">História, vínculos pessoais, ocupação, naturalidade, residência e observações são privados: só você e o mestre leem.</p>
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

/** Consulta da identidade: só o que está preenchido, sem repetir nome, retrato, raça, classe ou nível do cabeçalho. */
export function ConsultaIdentidade({ historia, descricao }: { historia: Historia; descricao?: string }) {
  const linhas: [string, string][] = ([["Ocupação", historia.ocupacao], ["Naturalidade", historia.naturalidade], ["Residência", historia.residencia]] as const).flatMap(([r, v]) => (v?.trim() ? [[r, v.trim()] as [string, string]] : []));
  const textos: [string, string][] = ([["Descrição", descricao], ["História", historia.historia], ["Vínculos pessoais", historia.vinculos], ["Observações", historia.observacoes]] as const).flatMap(([r, v]) => (v?.trim() ? [[r, v.trim()] as [string, string]] : []));
  return <div className="consulta-identidade">
    {linhas.length > 0 && <dl className="carta-fatos">{linhas.map(([r, v]) => <div key={r}><dt>{r}</dt><dd>{v}</dd></div>)}</dl>}
    {textos.map(([r, v]) => <section key={r} aria-label={r}><h2>{r}</h2><p className="ficha-texto">{v}</p></section>)}
  </div>;
}
