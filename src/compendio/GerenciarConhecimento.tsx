/** Janela "Gerenciar conhecimento": nível, o que fica liberado (inclusive cada vínculo) e uma prévia do que o jogador vê.
 *  Tudo é rascunho até salvar; salvar é uma única operação no servidor (no máximo um aviso) e cancelar não grava nada. */
import { useContext, useEffect, useMemo, useState } from 'react';
import { OrigemAbaContext } from '../abrirEmAba';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { deBlocos } from '../registros';
import { Modal } from '../ui/Modal';
import { useUnsavedGuard } from '../unsaved';
import { alternarChaves, estaRevelada, gruposDeChaves } from './chaves';
import { ehBloco, secoesDaCriatura } from './conhecimentoDaCriatura';
import { CriaturaConhecida } from './CriaturaConhecida';
import { CAMPOS } from './campos';
import { avisarConhecimento, type CodexLink, type Conhecimento, type Divulgacao } from './conhecimento';
import { useLinhasCampanha } from './consulta';
import { secoesDaDefinicao, useDefinicao, useDefinicoes } from './definicoes';
import { mesmasSecoes } from './ficha';
import { ehDescoberta, nivelDe, niveisDe, presetDe, rotuloDoNivel, tituloAutorizado, type Nivel } from './niveis';
import { citaNome, semReferencias } from './referencias';
import { ImagemRegistro } from './VisaoRegistro';
import { useVinculos } from './Vinculos';
import './conhecimento.css';

export type Rascunho = Pick<Divulgacao, 'visible' | 'revealed' | 'level'> & { links: Record<string, boolean> };
const rotulo = (k: string, l: string) => (k === 'name' ? 'Nome verdadeiro' : k === 'image' ? 'Imagem' : l);

export function GerenciarConhecimento({ entry, links, outros = [], busy, erro, aviso, origem, onCancelar, onSalvar }: {
  /** Limitação do que pode ser liberado agora (banco sem a 0049). */ aviso?: string;
  entry: Conhecimento; links: CodexLink[];
  /** Demais registros da campanha: um vínculo só aparece quando o outro lado também é conhecido. */ outros?: readonly Conhecimento[];
  busy: boolean; erro?: string;
  /** Aba hospedeira, para proteger alterações não salvas. */ origem: string;
  onCancelar: () => void; onSalvar: (r: Rascunho) => void;
}) {
  const [base] = useState(() => ({ nivel: nivelDe(entry), revealed: [...(entry.revealed ?? [])].sort(), links: Object.fromEntries(links.map(l => [l.id, !!l.revealed])) as Record<string, boolean> }));
  // criatura marcada como conhecida antes da 0049: os blocos da ficha já vêm marcados, para o mestre só salvar
  const [blocosNovos] = useState(() => entry.category === 'monster' && base.nivel === 'conhecido' && !base.revealed.some(k => k.startsWith('sheet:'))
    ? (entry.sheet ?? []).filter(s => ehBloco(s.k)).map(s => 'sheet:' + s.k) : []);
  const [nivel, setNivel] = useState<Nivel>(base.nivel), [liberadas, setLiberadas] = useState<string[]>(() => [...base.revealed, ...blocosNovos].sort()), [vinculos, setVinculos] = useState<Record<string, boolean>>(base.links);
  // vínculos que chegam depois da abertura entram com o estado atual, sem apagar o que já foi marcado
  const ligado = (l: CodexLink) => vinculos[l.id] ?? !!l.revealed;
  const alterado = nivel !== base.nivel || liberadas.join() !== base.revealed.join() || links.some(l => ligado(l) !== (base.links[l.id] ?? !!l.revealed));
  useUnsavedGuard(origem, alterado);
  const escondido = nivel === 'desconhecido';
  const grupos = gruposDeChaves(entry), chaves = grupos.flatMap(g => g.chaves);
  const total = chaves.length + links.length;
  const marcadas = escondido ? 0 : chaves.filter(c => estaRevelada(liberadas, c.k)).length + links.filter(ligado).length;
  const escolher = (n: Nivel) => {
    setNivel(n);
    // voltar ao nível salvo recupera a personalização; os vínculos nunca mudam por causa do nível
    setLiberadas(atuais => n === base.nivel ? base.revealed : n === 'desconhecido' ? atuais : presetDe(n, entry).sort());
  };
  const textoBruto = (k: string) => (k === 'description' ? deBlocos(entry.description ?? []) : k.startsWith('sheet:') ? entry.sheet?.find(s => 'sheet:' + s.k === k)?.v ?? '' : k === 'name' ? '' : entry.fields?.[k] ?? '');
  // nome verdadeiro oculto citado em texto que será liberado: só avisa, o texto continua como o mestre escreveu
  const vazamentos = escondido || estaRevelada(liberadas, 'name') ? [] : chaves.filter(c => estaRevelada(liberadas, c.k) && citaNome(textoBruto(c.k), entry.title, entry.id)).map(c => c.l);
  const oculto = (l: CodexLink) => outros.some(e => e.id === l.targetId && !e.visible);
  const titulo = tituloAutorizado(entry, liberadas);
  const ve = (k: string) => estaRevelada(liberadas, k);
  const campos = (CAMPOS[entry.category] ?? []).filter(c => ve(c.id) && entry.fields?.[c.id]?.trim() && c.id !== 'knownName' && !(c.id === 'nickname' && entry.fields.nickname!.trim() === titulo));
  const secoes = entry.category === 'monster' ? [] : (entry.sheet ?? []).filter(s => ve('sheet:' + s.k));
  const vistos = links.filter(l => ligado(l) && !oculto(l));
  const nomeAutorizadoDe = (l: CodexLink) => { const e = outros.find(x => x.id === l.targetId); return e ? tituloAutorizado(e, e.revealed ?? []) : l.title; };
  return <Modal titulo="Gerenciar conhecimento" largura={940} sistema="sistema-dnd" ocupado={busy} onFechar={onCancelar} acoes={<>
    <button type="button" className="btn-primary" disabled={busy || !alterado} onClick={() => onSalvar({ visible: !escondido, level: nivel, revealed: liberadas, links: Object.fromEntries(links.map(l => [l.id, ligado(l)])) })}>{busy ? 'Salvando…' : 'Salvar conhecimento'}</button>
    <button type="button" className="btn-secondary" disabled={busy} onClick={onCancelar}>Cancelar</button></>}>
    {erro && <Aviso erro t={erro}/>}
    <div className="conhecimento-janela">
      <div className="conhecimento-escolhas">
        <p className="conhecimento-nome">{entry.title}</p>
        <div className="conhecimento-niveis" role="radiogroup" aria-label="Nível de conhecimento">{niveisDe(entry.category).map(n =>
          <label key={n}><input type="radio" name="nivel-conhecimento" checked={nivel === n} disabled={busy} onChange={() => escolher(n)}/><span>{rotuloDoNivel(n, entry.category)}</span></label>)}</div>
        <div className="conhecimento-resumo"><span role="status">{marcadas} de {total} informações liberadas</span>
          <button type="button" className="btn-link" disabled={busy || escondido} onClick={() => setLiberadas(presetDe(nivel, entry).sort())}>Restaurar padrão do nível</button></div>
        {escondido && <p className="muted">{ehDescoberta(entry.category) ? 'Os jogadores não sabem que esta descoberta existe.' : 'Os jogadores não sabem que este registro existe.'}</p>}
        {aviso && <p className="muted" role="note">{aviso}</p>}
        {blocosNovos.length > 0 && !escondido && <p className="muted" role="note">Os blocos da ficha foram marcados; salve para liberá-los aos jogadores.</p>}
        {vazamentos.length > 0 && <p className="conhecimento-aviso" role="note">O nome verdadeiro está oculto, mas aparece no texto liberado em: {vazamentos.join(', ')}. O texto não será alterado.</p>}
        <fieldset disabled={busy || escondido}><legend>Informações</legend>
          {grupos.map(g => <div key={g.id} role="group" aria-label={g.titulo}>{grupos.length > 1 && <p className="conhecimento-grupo">{g.titulo}</p>}<div className="conhecimento-marcas">{g.chaves.map(c =>
            <label key={c.k}><input type="checkbox" checked={!escondido && ve(c.k)} onChange={e => setLiberadas(x => alternarChaves(x, [c.k], e.target.checked, entry))}/><span>{rotulo(c.k, c.l)}</span></label>)}</div></div>)}
        </fieldset>
        {links.length > 0 && <fieldset disabled={busy || escondido}><legend>Vínculos</legend>
          <div className="conhecimento-marcas conhecimento-vinculos">{links.map(l =>
            <label key={l.id}><input type="checkbox" aria-label={`Vínculo com ${l.title}`} checked={!escondido && ligado(l)} onChange={e => setVinculos(x => ({ ...x, [l.id]: e.target.checked }))}/>
              <span>{l.title}<small>{[l.relation, l.role].filter(Boolean).join(' · ')}{oculto(l) ? ' · só aparece quando esse registro também for conhecido' : ''}</small></span></label>)}</div>
        </fieldset>}
      </div>
      <section className="conhecimento-previa" aria-label="O que o jogador vê">
        <h3>O que o jogador vê</h3>
        {escondido ? <p className="muted">Nada: o registro não aparece.</p> : entry.category === 'monster' ? <CriaturaConhecida memoria={`previa:${entry.id}`} entry={{ ...entry, title: titulo,
          sheet: (entry.sheet ?? []).filter(s => ve('sheet:' + s.k)), imagePath: ve('image') ? entry.imagePath : undefined, imageDefinitionId: ve('image') && ve('name') ? entry.imageDefinitionId : undefined }}
          identidade={ve('description') || campos.length > 0 || vistos.length > 0 ? <div className="conhecimento-previa-texto">
            {ve('description') && <p className="cd-texto">{semReferencias(deBlocos(entry.description ?? []))}</p>}
            {campos.map(c => <p key={c.id}><strong>{c.label}:</strong> {semReferencias(entry.fields![c.id]!)}</p>)}
            {vistos.length > 0 && <ul>{vistos.map(l => <li key={l.id}>{[l.relation, nomeAutorizadoDe(l), l.role].filter(Boolean).join(' · ')}</li>)}</ul>}
          </div> : undefined}/> : <>
          {ve('image') && <ImagemRegistro entry={entry} tamanho={96}/>}
          <p className="conhecimento-previa-nome">{titulo}</p>
          {ve('description') && <p className="cd-texto">{semReferencias(deBlocos(entry.description ?? []))}</p>}
          {campos.map(c => c.id === 'rumor' ? <p key={c.id} className="cd-texto">{semReferencias(entry.fields!.rumor!)}</p>
            : <p key={c.id}><strong>{c.label}:</strong> {semReferencias(entry.fields![c.id]!)}</p>)}
          {secoes.map(s => <p key={s.k}><strong>{s.l}:</strong> {s.v}</p>)}
          {vistos.length > 0 && <ul>{vistos.map(l => <li key={l.id}>{[l.relation, nomeAutorizadoDe(l), l.role].filter(Boolean).join(' · ')}</li>)}</ul>}
        </>}
      </section>
    </div>
  </Modal>;
}

/** A janela completa para um registro da campanha: carrega, grava e avisa. Serve à consulta, às listas e aos menus. */
export function JanelaDeConhecimento({ id, onFechar, onSalvo }: { id: string; onFechar: () => void; onSalvo?: () => void }) {
  const data = useLinhasCampanha(), { active } = useCampaigns(), origem = useContext(OrigemAbaContext) ?? 'secao:compendio';
  const vinculos = useVinculos(id, data);
  const entry = data.items.find(e => e.id === id);
  // a ficha enviada junto acompanha a definição atual, como na consulta
  const [criaturas, setCriaturas] = useState<boolean>();
  useEffect(() => { let vivo = true; void (data.api?.conhecimentoDeCriaturas?.() ?? Promise.resolve(false)).then(v => { if (vivo) setCriaturas(v); }, () => { if (vivo) setCriaturas(false); }); return () => { vivo = false; }; }, [!!data.api]);
  const definicao = useDefinicao(entry?.category ?? '', entry?.category === 'item' || (entry?.category === 'monster' && criaturas) ? entry.definitionId : undefined, entry?.systemId), semDefinicoes = useDefinicoes().indisponivel;
  const secoes = useMemo(() => definicao && !semDefinicoes ? definicao.kind === 'monster' ? secoesDaCriatura(definicao.monstro) : secoesDaDefinicao(definicao) : undefined, [definicao, semDefinicoes]);
  const [gravando, setGravando] = useState(false), [erro, setErro] = useState('');
  const sumiu = !data.loading && !entry;
  useEffect(() => { if (sumiu) onFechar(); }, [sumiu]);
  if (!entry || !active || active.role !== 'mestre') return null;
  const desatualizada = !!secoes && !mesmasSecoes(secoes, entry.sheet);
  const salvar = (r: Rascunho) => {
    if (!data.api || gravando) return;
    setGravando(true); setErro('');
    void data.api.reveal(active.campaign.id, entry.id, entry.version, { ...r, ...(desatualizada ? { sheet: secoes } : {}) }).then(
      () => { avisarConhecimento(); onSalvo?.(); onFechar(); },
      e => { setGravando(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar o conhecimento.'); avisarConhecimento(); });
  };
  const semFicha = entry.category === 'monster' && criaturas === false;
  return <GerenciarConhecimento key={`${entry.id}:${secoes ? 'ficha' : ''}`} aviso={semFicha ? 'A ficha de jogo da criatura poderá ser liberada depois que o banco for atualizado (migração 0049).' : undefined} entry={desatualizada ? { ...entry, sheet: secoes } : entry} links={vinculos.links} outros={data.items} busy={gravando} erro={erro || vinculos.error} origem={origem} onCancelar={onFechar} onSalvar={salvar}/>;
}
