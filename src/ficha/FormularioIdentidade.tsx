/** Identidade de um personagem de jogador: o MESMO formulário na criação, na edição e na ficha. Raça, classe, nível e antecedente vêm da
 *  ficha (não são pedidos aqui). A narrativa é privada (dono e mestre); o que os outros jogadores veem é só o que a privacidade publicar. */
import type { Ref } from "react";
import { CampoRetrato } from "../criador/CampoRetrato";
import type { CharacterDraft } from "../rules/character-domain";
import { ehVisivel, ORIGEM_PUBLICA, publicIdentityCard, type ChaveVisivel, type PublicIdentity, type SheetPublicSource } from "../rules/public-identity";
import { races2014 } from "../criador/regras-2014";
import { Marca } from "../ui/Visibilidade";
import { useOlhosDoMestre } from "./olhosDoMestre";
import "../ui/ui.css";
import { CamposDeOrigem } from "../ui/CamposHistoria";
import { BotaoReferencia } from "../compendio/referencias";
import { registroSpec } from "../compendio/navegacao";
import type { TabSpec } from "../workspace";
import "./ficha.css";

type Historia = NonNullable<CharacterDraft["story"]>;
export function FormularioIdentidade({ draft, onDraft, identity, onIdentity, origem, somenteFicha, campaignId, nomeRef, comRetrato = true, semExibicao, rotuloDoNome = "Nome do personagem" }: {
  draft: CharacterDraft; onDraft: (d: CharacterDraft) => void;
  identity: PublicIdentity; onIdentity: (i: PublicIdentity) => void; origem: SheetPublicSource;
  /** O mestre editando a ficha de outra pessoa: a apresentação aos jogadores é só do dono. */ somenteFicha?: boolean;
  campaignId: string; nomeRef?: Ref<HTMLInputElement>; /** Ficha de NPC: a preferência de nome é da página dele. */ semExibicao?: boolean; comRetrato?: boolean; rotuloDoNome?: string;
}) {
  const olhos = useOlhosDoMestre();   // mestre editando personagem que virou NPC: o olho decide o que os jogadores veem
  const historia: Historia = draft.story ?? {};
  const contar = (h: Historia) => onDraft({ ...draft, story: h });
  const texto = (id: keyof Historia, rotulo: string, linhas: number, maximo: number) => <div className="campo-visivel"><label>{rotulo}
    <textarea aria-label={rotulo} rows={linhas} maxLength={maximo} value={historia[id] ?? ""} onChange={e => contar({ ...historia, [id]: e.target.value })}/></label>
    {olhos && id === "historia" ? <Marca publico={olhos.liberadas.includes("history")} campo={rotulo} onTrocar={() => olhos.trocar("history")}/> : <Marca publico={false} campo={rotulo}/>}</div>;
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
  const marca = (k: ChaveVisivel, campo: string) => olhos ? <Marca publico={olhos.liberadas.includes(k)} campo={campo} onTrocar={() => olhos.trocar(k)}/>
    : <Marca publico={ehVisivel(identity, k)} campo={campo} desativada={somenteFicha} onTrocar={() => trocar(k)}/>;
  const descricaoPublica = ehVisivel(identity, "description");
  const cartao = publicIdentityCard(identity, { ...origem, portrait: draft.portrait ?? origem.portrait, display: draft.nameDisplay });
  const semNome = !somenteFicha && !cartao.name && !cartao.alias;
  const alterar = (k: "name" | "race" | "alias", campo: PublicIdentity["name"]) => onIdentity({ ...identity, [k]: campo });
  return <div className="formulario-identidade">
    <h3 className="escolha-divisor">Identidade principal</h3>
    <div className="identidade-topo">
      {comRetrato && <CampoRetrato valor={draft.portrait ?? ""} campaignId={campaignId} onChange={portrait => onDraft({ ...draft, portrait })}/>}
      <div className="identidade-coluna">
      <div className="identidade-curtos">
        <div className="campo-visivel"><label>{rotuloDoNome}<input ref={nomeRef} aria-label={rotuloDoNome} value={draft.name} maxLength={120} onChange={e => onDraft({ ...draft, name: e.target.value })}/></label>
          {olhos ? <Marca publico={olhos.liberadas.includes("name")} campo={rotuloDoNome} onTrocar={() => olhos.trocar("name")}/>
            : !semExibicao && <Marca publico={identity.name.mode === "sheet"} campo={rotuloDoNome} desativada={somenteFicha} onTrocar={() => alterar("name", identity.name.mode === "sheet" ? { mode: "hidden" } : { mode: "sheet" })}/>}</div>
        {!olhos && !semExibicao && identity.name.mode !== "sheet" && <div className="campo-visivel"><label>Nome público<input aria-label="Nome público" maxLength={120} disabled={somenteFicha} value={identity.name.mode === "custom" ? identity.name.value ?? "" : ""} placeholder="Nome real oculto" onChange={e => alterar("name", e.target.value ? { mode: "custom", value: e.target.value } : { mode: "hidden" })}/></label></div>}
        <div className="campo-visivel"><label>Alcunha<input aria-label="Alcunha" value={draft.nickname ?? ""} maxLength={120} onChange={e => onDraft({ ...draft, nickname: e.target.value })}/></label>
          <Marca publico={identity.alias.mode === "sheet"} campo="Alcunha" desativada={somenteFicha} onTrocar={() => alterar("alias", { mode: identity.alias.mode === "sheet" ? "hidden" : "sheet" })}/></div>
      </div>
      </div>
    </div>
    {semNome && (!!draft.name.trim() || identity.name.mode !== "sheet") && <p role="alert" className="notice err">Apresente ao menos o nome ou a alcunha.</p>}
    {/* vêm da ficha; classe e nível são sempre públicos */}
    <div className="identidade-fixos">
    <div className="identidade-mecanica" role="group" aria-label="Dados da ficha">
      <div className="campo-visivel"><span className="mec-rot">Raça</span><span className="mec-valor">{origem.race || "—"}</span>{olhos ? <Marca publico={olhos.liberadas.includes("race")} campo="Raça" onTrocar={() => olhos.trocar("race")}/> : <Marca publico={identity.race.mode === "sheet"} campo="Raça" desativada={somenteFicha} onTrocar={() => alterar("race", identity.race.mode === "sheet" ? { mode: "hidden" } : { mode: "sheet" })}/>}</div>
      <div className="campo-visivel"><span className="mec-rot">Classe</span><span className="mec-valor">{origem.characterClass || "—"}</span>{olhos && <Marca publico={olhos.liberadas.includes("class")} campo="Classe" onTrocar={() => olhos.trocar("class")}/>}</div>
      <div><span className="mec-rot">Nível</span><span className="mec-valor">{origem.level || "—"}</span></div>
    </div>
    {!olhos && identity.race.mode !== "sheet" && <div className="campo-visivel"><label>Raça pública <select aria-label="Raça pública" disabled={somenteFicha} value={identity.race.mode === "custom" ? identity.race.value ?? "" : ""} onChange={e => alterar("race", e.target.value ? { mode: "custom", value: e.target.value } : { mode: "hidden" })}>
        <option value="">Raça oculta</option>{[...new Set([...races2014.map(r => r.name), ...(identity.race.mode === "custom" && identity.race.value ? [identity.race.value] : [])])].map(n => <option key={n}>{n}</option>)}</select></label></div>}
    {olhos?.extras}
    </div>
    <h3 className="escolha-divisor">Informações pessoais <small>opcional</small></h3>
    <div className="identidade-origem"><CamposDeOrigem value={historia} onChange={contar} marca={id => marca(ORIGEM_PUBLICA[id], id === "ocupacao" ? "Função" : id === "naturalidade" ? "Naturalidade" : "Residência")}/></div>
    <h3 className="escolha-divisor">Descrição e história <small>opcional</small></h3>
    <div className="campo-visivel"><label>Descrição
      <textarea aria-label="Descrição" rows={2} maxLength={4000} disabled={somenteFicha && descricaoPublica} value={descricaoPublica ? identity.description : historia.descricao ?? ""}
        onChange={e => descricaoPublica ? onIdentity({ ...identity, description: e.target.value }) : contar({ ...historia, descricao: e.target.value })}/></label>
      {marca("description", "Descrição")}</div>
    {texto("historia", "História", 3, 8000)}
    <h3 className="escolha-divisor">Vínculos e observações <small>opcional</small></h3>
    {texto("vinculos", "Vínculos pessoais", 2, 1500)}
    {texto("observacoes", "Observações", 2, 1500)}
    <p className="muted identidade-depois">O que for opcional pode ser preenchido depois, na ficha.</p>
    {somenteFicha && <p className="notice identidade-largo" role="note">A apresentação aos outros jogadores pertence ao dono do personagem. Como mestre, você edita a ficha, mas não a altera.</p>}
  </div>;
}

/** Consulta da identidade: só o que está preenchido, sem repetir nome, retrato, raça, classe ou nível do cabeçalho. Mesma ordem do
 *  formulário. Com `identidade` (dono ou mestre), cada campo mostra se é público; sem ela, nenhuma marca. */
export function ConsultaIdentidade({ historia, descricao, identidade, lugares, onAbrir }: { historia: Historia; descricao?: string; identidade?: PublicIdentity; /** Locais vinculados a Naturalidade e Residência: aparecem pelo nome, abrindo a consulta. */ lugares?: { naturalidade?: { id: string; titulo: string }; residencia?: { id: string; titulo: string } }; onAbrir?: (s: TabSpec) => void }) {
  const marca = (k: ChaveVisivel | null, campo: string) => identidade && <Marca publico={!!k && ehVisivel(identidade, k)} campo={campo}/>;
  const linhas = ([["Função", historia.ocupacao, "occupation"], ["Naturalidade", historia.naturalidade, "birthplace"], ["Residência", historia.residencia, "residence"]] as const).filter(([, v]) => v?.trim());
  const textos = ([["Descrição", descricao?.trim() ? descricao : historia.descricao, "description"], ["História", historia.historia, null], ["Observações", historia.observacoes, null], ["Anotações de vínculos", historia.vinculos, null]] as const).filter(([, v]) => v?.trim());
  return <div className="consulta-identidade">
    {linhas.length > 0 && <dl className="carta-fatos identidade-origem">{linhas.map(([r, v, k]) => <div key={r}><dt>{r} {marca(k, r)}</dt><dd>{(() => { const l = r === "Naturalidade" ? lugares?.naturalidade : r === "Residência" ? lugares?.residencia : undefined; return l && onAbrir ? <BotaoReferencia spec={registroSpec(l.id, l.titulo)} onAbrir={onAbrir}>{l.titulo}</BotaoReferencia> : v!.trim(); })()}</dd></div>)}</dl>}
    {textos.map(([r, v, k]) => <section key={r} aria-label={r}><h2>{r} {marca(k, r)}</h2><p className="ficha-texto">{v!.trim()}</p></section>)}
  </div>;
}
