import { Pencil, X } from 'lucide-react';
/** Janela "Gerenciar conhecimento": nível, o que fica liberado (inclusive cada vínculo) e uma prévia do que o jogador vê.
 *  Tudo é rascunho até salvar; salvar é uma única operação no servidor (no máximo um aviso) e cancelar não grava nada. */
import { useContext, useEffect, useMemo, useRef, useState, type ElementType, type MutableRefObject, type ReactNode } from 'react';
import { OrigemAbaContext } from '../abrirEmAba';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { deBlocos } from '../registros';
import { Modal } from '../ui/Modal';
import { InterruptorDeVisibilidade } from '../ui/Visibilidade';
import { useUnsavedGuard } from '../unsaved';
import { alternarChaves, CAMPOS_EM_TOPICOS, estaRevelada, gruposDeChaves } from './chaves';
import { ehConhecimento, ehTextoLivre, secoesDaCriatura, TOPICOS } from './conhecimentoDaCriatura';
import { carregarNarrativa, type Narrativa } from '../catalogue/sistemas/dnd5e-2014/narrativas';
import { CriaturaConhecida } from './CriaturaConhecida';
import { CAMPOS, type Campo } from './campos';
import { avisarConhecimento, type CodexLink, type Conhecimento, type Divulgacao } from './conhecimento';
import { useLinhasCampanha } from './consulta';
import { secoesDaDefinicao, useDefinicao, useDefinicoes } from './definicoes';
import { mesmasSecoes } from './ficha';
import { ehDescoberta, nivelDe, niveisDe, presetDe, rotuloDoNivel, tituloAutorizado, type Nivel } from './niveis';
import { citaNome, semReferencias } from './referencias';
import { ImagemRegistro } from './VisaoRegistro';
import { useVinculos } from './Vinculos';
import './conhecimento.css';

/** Partes da edição da criatura: o que cada aba mostra do conhecimento. */
export type AbaDaCriatura = 'sobre' | 'estatisticas' | 'habilidades';
const GRUPOS_DA_ABA: Record<AbaDaCriatura, string[]> = { sobre: ['identidade', 'ecologia', 'descricao', 'detalhes'], estatisticas: ['caracteristicas'], habilidades: ['habilidades'] };
// já editados no formulário da aba Sobre, com o próprio interruptor
const DO_FORMULARIO = ['name', 'knownName', 'nickname', 'rumor', 'description', 'sheet:con-descricao', 'image', ...TOPICOS.filter(t => t.texto && t.campo).map(t => 'sheet:' + t.k)];
export type Rascunho = Pick<Divulgacao, 'visible' | 'revealed' | 'level' | 'sheet'> & { links: Record<string, boolean>; /** Vinculados ainda desconhecidos que passam a ser conhecidos pelo nome. */ apresentar?: string[] };
const rotulo = (k: string, l: string, categoria: string) => (k === 'name' ? (categoria === 'npc' ? 'Mostrar nome real' : 'Nome verdadeiro') : k === 'image' ? categoria === 'npc' || categoria === 'monster' ? 'Retrato' : 'Imagem' : l);

export function GerenciarConhecimento({ embutido, aba, onAlterado, salvarRef, extras, acima, alteradoExtra, entry, links, outros = [], busy, erro, aviso, origem, aoLiberar, onCancelar, onSalvar }: {
  /** Recebe a liberação da proteção: quem grava com sucesso a chama antes de fechar ou navegar. */ aoLiberar?: MutableRefObject<() => void>;
  /** Na aba Sobre da edição da criatura o Salvar é um só, o do formulário: ele chama o que esta janela deixa aqui (só há função quando há algo por salvar). */ salvarRef?: MutableRefObject<(() => Promise<void>) | undefined>;
  /** Dentro de outra janela (edição da criatura): sem moldura própria, sem Cancelar e sem prévia; `aba` diz que parte da ficha mostrar. */ embutido?: boolean; aba?: AbaDaCriatura; /** Avisa a janela hospedeira de que há visibilidade por salvar. */ onAlterado?: (v: boolean) => void;
  /** Limitação do que pode ser liberado agora (banco sem a 0049). */ aviso?: string;
  /** Campos liberáveis a mais (veja `gruposDeChaves`). */ extras?: readonly Campo[];
  /** Controles próprios de quem hospeda a janela (ex.: nome público do personagem-NPC) e se eles têm alteração por salvar. */ acima?: ReactNode; alteradoExtra?: boolean;
  entry: Conhecimento; links: CodexLink[];
  /** Demais registros da campanha: um vínculo só aparece quando o outro lado também é conhecido. */ outros?: readonly Conhecimento[];
  busy: boolean; erro?: string;
  /** Aba hospedeira, para proteger alterações não salvas. */ origem: string;
  onCancelar: () => void; onSalvar: (r: Rascunho) => void | Promise<void>;
}) {
  const [base] = useState(() => ({ nivel: nivelDe(entry), revealed: [...(entry.revealed ?? [])].sort(), links: Object.fromEntries(links.map(l => [l.id, !!l.revealed])) as Record<string, boolean> }));
  // um campo antigo já liberado (Habitat, Comportamento…) passa a ser o tópico correspondente, sem revelar nada novo
  const [inicial] = useState(() => {
    if (entry.category !== 'monster') return base.revealed;
    const secoes = new Set((entry.sheet ?? []).map(s => 'sheet:' + s.k));
    return [...new Set(base.revealed.map(k => CAMPOS_EM_TOPICOS.find(([campo, secao]) => campo === k && secoes.has(secao))?.[1] ?? k))].sort();
  });
  const [nivel, setNivel] = useState<Nivel>(base.nivel), [liberadas, setLiberadas] = useState<string[]>(inicial), [vinculos, setVinculos] = useState<Record<string, boolean>>(base.links);
  // textos narrativos ajustados pelo mestre nesta janela, e quais estão abertos para edição
  const [textos, setTextos] = useState<Record<string, string>>({}), [editando, setEditando] = useState<string[]>([]);
  const [apresentar, setApresentar] = useState<string[]>([]);
  const secoesBase = entry.sheet ?? [];
  const secoesAtuais = entry.category !== 'monster' ? secoesBase : [
    ...secoesBase.map(s => textos[s.k] === undefined ? s : { ...s, v: textos[s.k]! }),
    ...TOPICOS.filter(x => x.texto && textos[x.k]?.trim() && !secoesBase.some(s => s.k === x.k)).map(x => ({ k: x.k, l: x.l, v: textos[x.k]! }))];
  const registro = entry.category === 'monster' ? { ...entry, sheet: secoesAtuais } : entry;
  // vínculos que chegam depois da abertura entram com o estado atual, sem apagar o que já foi marcado
  const ligado = (l: CodexLink) => vinculos[l.id] ?? !!l.revealed;
  const textoMudou = Object.entries(textos).some(([k, v]) => v !== (secoesBase.find(s => s.k === k)?.v ?? ''));
  const alterado = textoMudou || nivel !== base.nivel || liberadas.join() !== base.revealed.join() || links.some(l => ligado(l) !== (base.links[l.id] ?? !!l.revealed)) || apresentar.length > 0 || !!alteradoExtra;
  const liberar = useUnsavedGuard(origem, alterado);
  useEffect(() => { onAlterado?.(alterado); }, [alterado]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (aoLiberar) aoLiberar.current = liberar;
  const escondido = nivel === 'desconhecido';
  const todosOsGrupos = gruposDeChaves(registro, extras), chaves = todosOsGrupos.flatMap(g => g.chaves);
  // embutido: só a parte da aba aberta (o estado, porém, é um só e vale para a ficha toda)
  const grupos = embutido && aba ? todosOsGrupos.filter(g => GRUPOS_DA_ABA[aba].includes(g.id)).map(g => ({ ...g, chaves: g.chaves.filter(c => !DO_FORMULARIO.includes(c.k)) })).filter(g => g.chaves.length > 0) : todosOsGrupos;
  const naSobre = !embutido || aba === 'sobre';
  const Envoltorio: ElementType = embutido ? 'div' : 'details';
  const total = chaves.length + links.length;
  const marcadas = escondido ? 0 : chaves.filter(c => estaRevelada(liberadas, c.k)).length + links.filter(ligado).length;
  const escolher = (n: Nivel) => {
    setNivel(n);
    // voltar ao nível salvo recupera a personalização; os vínculos nunca mudam por causa do nível
    // o que já tinha sido descoberto continua; o nível só acrescenta
    setLiberadas(atuais => n === base.nivel ? inicial : n === 'desconhecido' ? atuais : [...new Set([...inicial, ...presetDe(n, registro)])].sort());
  };
  const textoBruto = (k: string) => (k === 'description' ? deBlocos(entry.description ?? []) : k.startsWith('sheet:') ? secoesAtuais.find(s => 'sheet:' + s.k === k)?.v ?? '' : k === 'name' ? '' : entry.fields?.[k] ?? '');
  // nome verdadeiro oculto citado em texto que será liberado: só avisa, o texto continua como o mestre escreveu
  const vazamentos = escondido || estaRevelada(liberadas, 'name') ? [] : chaves.filter(c => estaRevelada(liberadas, c.k) && citaNome(textoBruto(c.k), entry.title, entry.id)).map(c => c.l);
  const oculto = (l: CodexLink) => outros.some(e => e.id === l.targetId && !e.visible);
  const titulo = tituloAutorizado(entry, liberadas);
  const ve = (k: string) => estaRevelada(liberadas, k);
  const campos = [...(CAMPOS[entry.category] ?? []), ...(extras ?? [])].filter(c => !c.soMestre && ve(c.id) && entry.fields?.[c.id]?.trim() && c.id !== 'knownName' && c.id !== 'publicName' && !(c.id === 'nickname' && entry.fields.nickname!.trim() === titulo));
  const secoes = entry.category === 'monster' ? [] : secoesBase.filter(s => ve('sheet:' + s.k));
  // um vínculo marcado cujo outro lado os jogadores não conhecem só aparece se o mestre também o apresentar
  const faltando = escondido ? [] : [...new Set(links.filter(l => ligado(l) && oculto(l)).map(l => l.targetId))];
  const novos = faltando.filter(id => apresentar.includes(id));
  const vistos = links.filter(l => ligado(l) && (!oculto(l) || novos.includes(l.targetId)));
  const nomeAutorizadoDe = (l: CodexLink) => { const e = outros.find(x => x.id === l.targetId); return e ? tituloAutorizado(e, novos.includes(e.id) && !e.fields?.knownName ? ['name'] : e.revealed ?? []) : l.title; };
  const rascunho = (): Rascunho => ({ visible: !escondido, level: nivel, revealed: liberadas, links: Object.fromEntries(links.map(l => [l.id, ligado(l)])), ...(novos.length ? { apresentar: novos } : {}), ...(textoMudou ? { sheet: secoesAtuais.filter(s => s.v.trim() || s.k.startsWith('hab-')) } : {}) });
  const salvaJunto = !!salvarRef && embutido && aba === 'sobre';
  if (salvarRef) salvarRef.current = salvaJunto && alterado ? async () => { await onSalvar(rascunho()); } : undefined;
  const botoes = salvaJunto ? null : <>
    <button type="button" className="btn-primary" disabled={busy || !alterado} onClick={() => onSalvar(rascunho())}>{busy ? 'Salvando…' : embutido ? 'Salvar visibilidade' : 'Salvar conhecimento'}</button>
    {!embutido && <button type="button" className="btn-secondary" disabled={busy} onClick={onCancelar}>Cancelar</button>}</>;
  const miolo = <>
    {erro && <Aviso erro t={erro}/>}
    <div className="conhecimento-janela">
      <div className="conhecimento-escolhas">
        {!embutido && <p className="conhecimento-nome">{entry.title}</p>}
        {naSobre && <div className="conhecimento-niveis" role="radiogroup" aria-label="Nível de conhecimento">{niveisDe(entry.category).map(n =>
          <label key={n}><input type="radio" name="nivel-conhecimento" checked={nivel === n} disabled={busy} onChange={() => escolher(n)}/><span>{rotuloDoNivel(n, entry.category)}</span></label>)}</div>}
        {!escondido && !embutido && (() => { const nomes = grupos.flatMap(g => g.chaves.filter(c => ve(c.k)).map(c => rotulo(c.k, c.l, entry.category))); return nomes.length > 0 && <p className="muted conhecimento-mostra">O jogador vê: {nomes.join(', ')}.</p>; })()}
        {escondido && <p className="muted">{ehDescoberta(entry.category) ? 'Os jogadores não sabem que esta descoberta existe.' : 'Os jogadores não sabem que este registro existe.'}</p>}
        {aviso && <p className="muted" role="note">{aviso}</p>}
        {acima}
        {vazamentos.length > 0 && <p className="conhecimento-aviso" role="note">O nome verdadeiro está oculto, mas aparece no texto liberado em: {vazamentos.join(', ')}. O texto não será alterado.</p>}
        <Envoltorio className="conhecimento-avancado">{!embutido && <summary>Avançado: ajustar por campo</summary>}
        <div className="conhecimento-resumo">{!embutido && <span role="status">{marcadas} de {total} informações liberadas</span>}
          <button type="button" className="btn-link" disabled={busy || escondido} onClick={() => setLiberadas(presetDe(nivel, registro).sort())}>Restaurar padrão do nível</button></div>
        <fieldset disabled={busy || escondido}><legend>Informações</legend>
          {grupos.map(g => {
            const marcas = g.chaves.map(c => {
              const k = c.k.slice(6), livre = entry.category === 'monster' && c.k.startsWith('sheet:') && ehTextoLivre(k), aberto = editando.includes(k);
              return <div key={c.k} className="conhecimento-item">{entry.category === 'monster'
                ? <div className="conhecimento-interruptor"><span>{rotulo(c.k, c.l, entry.category)}</span><InterruptorDeVisibilidade publico={!escondido && ve(c.k)} campo={rotulo(c.k, c.l, entry.category)} desativada={escondido} onTrocar={() => setLiberadas(x => alternarChaves(x, [c.k], !ve(c.k), registro))}/></div>
                : <label><input type="checkbox" checked={!escondido && ve(c.k)} onChange={e => setLiberadas(x => alternarChaves(x, [c.k], e.target.checked, registro))}/><span>{rotulo(c.k, c.l, entry.category)}</span></label>}
                {livre && <button type="button" className="conhecimento-editar" title={aberto ? 'Fechar o texto' : 'Ajustar o texto'} aria-expanded={aberto} aria-label={`Texto de ${c.l}`} onClick={() => setEditando(x => aberto ? x.filter(y => y !== k) : [...x, k])}>{aberto ? <X size={14} aria-hidden="true"/> : <Pencil size={14} aria-hidden="true"/>}</button>}
                {livre && aberto && <textarea rows={3} aria-label={`${c.l}: texto para os jogadores`} placeholder="Sem texto: os jogadores veem só o nome" value={textos[k] ?? secoesBase.find(s => s.k === k)?.v ?? ''} onChange={e => setTextos(x => ({ ...x, [k]: e.target.value }))}/>}</div>;
            });
            const faltam = !embutido && entry.category === 'monster' && g.id === 'ecologia' && secoesBase.some(s => ehConhecimento(s.k)) ? TOPICOS.filter(x => x.texto && !secoesBase.some(s => s.k === x.k) && !(x.k === 'con-descricao' && chaves.some(c => c.k === 'description'))) : [];
            return <details key={g.id} open className="conhecimento-secao" aria-label={g.titulo}><summary>{g.titulo}</summary><div className="conhecimento-marcas">{marcas}</div>
              {faltam.length > 0 && <div className="conhecimento-faltam">{faltam.map(x => editando.includes(x.k)
                ? <label key={x.k}>{x.l}<textarea rows={3} aria-label={`${x.l}: texto para os jogadores`} value={textos[x.k] ?? ''} onChange={e => { const v = e.target.value; setTextos(y => ({ ...y, [x.k]: v })); setLiberadas(y => alternarChaves(y, ['sheet:' + x.k], !!v.trim(), registro)); }}/></label>
                : <button key={x.k} type="button" className="btn-link" onClick={() => setEditando(y => [...y, x.k])}>+ {x.l}</button>)}</div>}
            </details>;
          })}
        </fieldset>
        {naSobre && links.length > 0 && <fieldset disabled={busy || escondido}><legend>Vínculos</legend>
          <div className="conhecimento-marcas conhecimento-vinculos">{links.map(l =>
            <label key={l.id}><input type="checkbox" aria-label={`Vínculo com ${l.title}`} checked={!escondido && ligado(l)} onChange={e => setVinculos(x => ({ ...x, [l.id]: e.target.checked }))}/>
              <span>{l.title}<small>{[l.relation, l.role].filter(Boolean).join(' · ')}{oculto(l) ? novos.includes(l.targetId) ? ' · o nome será mostrado aos jogadores' : ' · os jogadores ainda não conhecem: não aparece' : ''}</small></span></label>)}</div>
          {faltando.length > 0 && <label className="conhecimento-apresentar"><input type="checkbox" checked={novos.length === faltando.length} onChange={e => setApresentar(e.target.checked ? faltando : [])}/>
            <span>Mostrar também o nome {faltando.length === 1 ? 'do registro vinculado que os jogadores ainda não conhecem' : `dos ${faltando.length} registros vinculados que os jogadores ainda não conhecem`}</span></label>}
        </fieldset>}
        </Envoltorio>
      </div>
      {!embutido && <section className="conhecimento-previa" aria-label="O que o jogador vê">
        <h3>O que o jogador vê</h3>
        {escondido ? <p className="muted">Nada: o registro não aparece.</p> : entry.category === 'monster' ? <CriaturaConhecida memoria={`previa:${entry.id}`} entry={{ ...entry, title: titulo,
          sheet: secoesAtuais.filter(s => ve('sheet:' + s.k)), imagePath: ve('image') ? entry.imagePath : undefined, imageDefinitionId: ve('image') && ve('name') ? entry.imageDefinitionId : undefined, revealed: undefined }}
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
      </section>}
    </div>
  </>;
  return embutido ? <section className="conhecimento-embutido" aria-label="Visibilidade para os jogadores">{miolo}{botoes && <div className="conhecimento-embutido-acoes">{botoes}</div>}</section>
    : <Modal titulo="Gerenciar conhecimento" largura={940} sistema="sistema-dnd" ocupado={busy} onFechar={onCancelar} acoes={botoes}>{miolo}</Modal>;
}

/** A janela completa para um registro da campanha: carrega, grava e avisa. Serve à consulta, às listas e aos menus. */
export function JanelaDeConhecimento({ id, onFechar, onSalvo, embutido, aba, onAlterado, salvarRef }: { salvarRef?: MutableRefObject<(() => Promise<void>) | undefined>; id: string; onFechar: () => void; onSalvo?: () => void; /** Dentro da edição da criatura: salvar não fecha nada. */ embutido?: boolean; aba?: AbaDaCriatura; onAlterado?: (v: boolean) => void }) {
  const data = useLinhasCampanha(), { active } = useCampaigns(), origem = useContext(OrigemAbaContext) ?? 'secao:compendio';
  const vinculos = useVinculos(id, data);
  const entry = data.items.find(e => e.id === id);
  // a ficha enviada junto acompanha a definição atual, como na consulta
  const [criaturas, setCriaturas] = useState<boolean>();
  useEffect(() => { let vivo = true; void (data.api?.conhecimentoDeCriaturas?.() ?? Promise.resolve(false)).then(v => { if (vivo) setCriaturas(v); }, () => { if (vivo) setCriaturas(false); }); return () => { vivo = false; }; }, [!!data.api]);
  const definicao = useDefinicao(entry?.category ?? '', entry?.category === 'item' || (entry?.category === 'monster' && criaturas) ? entry.definitionId : undefined, entry?.systemId), semDefinicoes = useDefinicoes().indisponivel;
  const [narrativa, setNarrativa] = useState<{ de: string; n: Narrativa }>();
  const modelo = entry?.category === 'monster' ? entry.definitionId : undefined;
  useEffect(() => { let vivo = true; if (modelo) void carregarNarrativa(modelo).then(n => { if (vivo) setNarrativa({ de: modelo, n }); }, () => { if (vivo) setNarrativa({ de: modelo, n: {} }); }); return () => { vivo = false; }; }, [modelo]);
  const secoes = useMemo(() => !definicao || semDefinicoes ? undefined : definicao.kind !== 'monster' ? secoesDaDefinicao(definicao)
    : narrativa?.de === modelo && narrativa ? secoesDaCriatura(definicao.monstro, { narrativa: narrativa.n, fields: entry?.fields, atuais: entry?.sheet }) : undefined, [definicao, semDefinicoes, narrativa, entry?.sheet, entry?.fields]);
  const [gravando, setGravando] = useState(false), [erro, setErro] = useState('');
  const liberar = useRef<() => void>(() => {});
  const sumiu = !data.loading && !entry;
  useEffect(() => { if (sumiu) onFechar(); }, [sumiu]);
  if (!entry || !active || active.role !== 'mestre') return null;
  const desatualizada = !!secoes && !mesmasSecoes(secoes, entry.category === 'monster' ? entry.sheet?.filter(s => ehConhecimento(s.k)) : entry.sheet);
  const salvar = (r: Rascunho): Promise<void> => {
    if (!data.api || gravando) return Promise.resolve();
    setGravando(true); setErro('');
    const { apresentar = [], ...rascunho } = r, api = data.api, cid = active.campaign.id;
    const gravar = async () => {
      await api.reveal(cid, entry.id, entry.version, { ...rascunho, category: entry.category, ...(desatualizada && !rascunho.sheet ? { sheet: secoes } : {}) });
      // só o nome (ou o nome provisório, se houver): o restante de cada vinculado continua oculto
      for (const alvo of data.items.filter(e => apresentar.includes(e.id)))
        await api.reveal(cid, alvo.id, alvo.version, { visible: true, level: niveisDe(alvo.category)[1], revealed: alvo.fields?.knownName || alvo.fields?.publicName ? [] : ['name'], category: alvo.category });
    };
    return gravar().then(
      () => { liberar.current(); avisarConhecimento(); onSalvo?.(); if (embutido) setGravando(false); else onFechar(); },
      e => { setGravando(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar o conhecimento.'); avisarConhecimento(); if (embutido) throw e; });
  };
  const semFicha = entry.category === 'monster' && criaturas === false;
  return <GerenciarConhecimento embutido={embutido} aba={aba} onAlterado={onAlterado} salvarRef={salvarRef} aoLiberar={liberar} key={`${entry.id}:${secoes ? 'ficha' : ''}${embutido ? ':' + entry.version : ''}`} aviso={semFicha ? 'Habitat, atributos, defesas e habilidades poderão ser liberados depois que o banco for atualizado (migrações 0049 e 0050).' : undefined} entry={desatualizada ? { ...entry, sheet: secoes } : entry} links={vinculos.links} outros={data.items} busy={gravando} erro={erro || vinculos.error} origem={origem} onCancelar={onFechar} onSalvar={salvar}/>;
}
