/** Vínculos de um registro: seleção com miniaturas, relações tipadas e inversas, divulgação por vínculo. */
import { InterruptorDeVisibilidade } from '../ui/Visibilidade';
import { Oculto } from './Oculto';
import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { useAbrirEmAba } from '../abrirEmAba';
import { itensDoCatalogo } from '../catalogue/srd-2014-items';
import { imagemDoItem } from '../ficha/imagensCatalogo';
import { avisarConhecimento, useBancoDeIdentidade, type NovoVinculo, type CodexLink } from './conhecimento';
import { ImagemLinha } from './ComponentesCategoria';
import { SeletorRegistro } from './SeletorRegistro';
import { garantirRegistro } from './RegistrosCampanha';
import { aplicarDaCampanha, useDefinicoes, type LinhaDefinicao } from './definicoes';
import { nomesCategoria, type useLinhasCampanha, type LinhaCompendio } from './consulta';
import { identidadeSpec, registroSpec } from './navegacao';
import { COM_CARGO, nomeDaRelacao, montarRelacao, opcoesDeRelacao, PERSONALIZADA, VINCULOS_ENTRE_PERSONAGENS, ehCategoriaDePessoa } from './relacoes';
import type { TabSpec } from '../workspace';
import { OpcoesDeRelacao } from './OpcoesDeRelacao';

const CATALOGO = 'catalog:';

/** Itens do catálogo ainda sem página na campanha. Escolher um cria só a referência secreta: sem descoberta e sem inventário. */
export function linhasDoCatalogo(rows: readonly LinhaCompendio[], daMesa: readonly LinhaDefinicao[] = []): LinhaCompendio[] {
  const usados = new Set(rows.flatMap(r => (r.entry?.category === 'item' && r.entry.definitionId ? [r.entry.definitionId] : [])));
  return aplicarDaCampanha('item', itensDoCatalogo(), daMesa).filter(i => !usados.has(i.id)).map(i => ({
    id: CATALOGO + i.id, title: i.nome, category: 'catalog-item', subtitle: 'Item do catálogo', body: i.en, image: imagemDoItem(i.id), spec: { kind: 'item', ref: i.id, title: i.nome },
  }));
}

export function useVinculos(id: string, data: ReturnType<typeof useLinhasCampanha>) {
  const { active } = useCampaigns();
  const [state, setState] = useState<{ scope: string; items: CodexLink[]; error?: string }>(), [revision, setRevision] = useState(0);
  const scope = `${active?.campaign.id}:${active?.role}:${id}`;
  useEffect(() => {
    let alive = true;
    // ficha de personagem sem registro no Compêndio não tem vínculos: o servidor recusa a consulta (sem_permissao)
    const semRegistro = data.rows.some(r => r.id === id && !r.entry && r.pc);
    if (id && data.api && active && semRegistro) setState({ scope, items: [] });
    else if (id && data.api && active) void data.api.links(active.campaign.id, id).then(
      items => { if (alive) setState({ scope, items }); },
      () => { if (alive) setState({ scope, items: [], error: 'Não foi possível carregar os vínculos. Verifique a conexão e as migrações do Compêndio.' }); });
    return () => { alive = false; };
  }, [data.api, scope, revision, data.items]);
  const atual = state?.scope === scope ? state : undefined;
  // sem a chave ligada, um personagem não mostra ligações com outro personagem (ficam guardadas; só a interface some)
  const propria = data.rows.find(r => r.id === id)?.category, pessoaPropria = ehCategoriaDePessoa(propria) || (propria === undefined && data.rows.length > 0);
  const visiveis = (atual?.items ?? []).filter(l => VINCULOS_ENTRE_PERSONAGENS || !(pessoaPropria && ehCategoriaDePessoa(l.category)));
  return { data, links: visiveis, loaded: !!atual, error: atual?.error, reload: () => setRevision(v => v + 1) };
}

/** A divulgação de cada vínculo é feita em "Gerenciar conhecimento"; aqui só a remoção. */
export type ControlesVinculo = { busy: boolean; onRemover: (link: CodexLink) => void; /** Só quando o banco guarda cargos. */ onCargo?: (link: CodexLink, cargo: string) => void; onEditar?: (link: CodexLink) => void; /** Edição: interruptor "Jogadores veem" em cada vínculo já gravado. */ visivel?: { de: (link: CodexLink) => boolean; trocar: (link: CodexLink) => void } };
/** Várias relações com o mesmo registro viram uma linha: "Residência · Naturalidade". */
export const descricaoDoVinculo = (l: Pick<CodexLink, 'kind' | 'relation' | 'role'>) => { const nome = nomeDaRelacao(l.kind, l.relation); return l.role ? `${nome} — ${l.role}` : nome; };
function agrupados(links: CodexLink[]) {
  const porAlvo = new Map<string, CodexLink[]>();
  for (const l of links) porAlvo.set(l.targetId, [...(porAlvo.get(l.targetId) ?? []), l]);
  return [...porAlvo.values()];
}

/** Mesma lista para mestre, jogador e prévia. Sem `controles`, mostra somente o que foi recebido. */
export function ListaVinculos({ links, rows, controles, onOpenContent, semAbrir = false, marcarOcultos = false, semCategoria = false, detalhe }: { /** Texto da linha no lugar da descrição da relação (ex.: o tipo do local). */ detalhe?: (l: CodexLink) => string; /** O título do grupo já diz o tipo: não repete na linha. */ semCategoria?: boolean; /** Visão do mestre: marca os vínculos que os jogadores não veem. */ marcarOcultos?: boolean; links: CodexLink[]; rows: readonly LinhaCompendio[]; controles?: ControlesVinculo; onOpenContent: (s: TabSpec) => void; /** No editor, o vínculo é só identificado: abrir descartaria o que está sendo editado. */ semAbrir?: boolean }) {
  const context = useAbrirEmAba();
  // com controles (edição), cada relação é uma linha própria, pois cada uma se remove e tem seu cargo
  const grupos = controles ? links.map(l => [l]) : agrupados(links);
  return <ul className={`cd-relation-list${controles ? " cd-relation-list-edicao" : ""}`}>{grupos.map(grupo => {
      const link = grupo[0];
      const spec = link.category === 'character' ? identidadeSpec(link.targetId, link.title) : registroSpec(link.targetId, link.title);
      // A miniatura vem da mesma linha autorizada das listas; a prévia usa o título devolvido pelo servidor.
      const row = rows.find(r => r.id === link.targetId) ?? { id: link.targetId, title: link.title, category: link.category, subtitle: '', body: '', spec };
      return <li key={link.id}>
        <button type="button" className="cd-relation" disabled={semAbrir && !controles?.onEditar} aria-label={controles?.onEditar ? `Editar vínculo com ${link.title}` : undefined} onClick={e => { if (controles?.onEditar) { controles.onEditar(link); return; } if (!context.aoClicar(e, spec)) onOpenContent(spec); }} onAuxClick={e => context.aoBotaoDoMeio(e, spec)} onMouseDown={e => { if (e.button === 1) e.preventDefault(); }} onContextMenu={e => context.aoClicarDireitoRelacionado(e, spec, onOpenContent)}>
          <ImagemLinha row={rows.length ? row : { ...row, entry: undefined, image: row.category === 'character' ? row.image : null }} size={40}/>
          <span><strong>{link.title}</strong>{" "}<small>{(detalhe ? detalhe(link) : [grupo.map(descricaoDoVinculo).join(' · '), semCategoria ? '' : nomesCategoria[link.category]].filter(Boolean).join(' · '))}</small></span>
        </button>
        {marcarOcultos && grupo.every(l => l.revealed === false) && <Oculto/>}
                {!controles?.onEditar && controles?.onCargo && COM_CARGO.includes(link.kind) && <input className="cd-cargo" aria-label={`Cargo ou função: ${link.title}`} placeholder="Cargo ou função (opcional)" maxLength={80} disabled={controles.busy} defaultValue={link.role ?? ''} onChange={e => controles.onCargo!(link, e.target.value)}/>}
        {controles?.visivel && !link.id.startsWith('draft:') && <InterruptorDeVisibilidade publico={controles.visivel.de(link)} campo={`o vínculo com ${link.title}`} desativada={controles.busy} onTrocar={() => controles.visivel!.trocar(link)}/>}
        {controles && <button type="button" className="cd-icon" disabled={controles.busy} aria-label={`Remover vínculo com ${link.title}`} onClick={() => controles.onRemover(link)}><Trash2 size={15}/></button>}
      </li>;
    })}</ul>;
}

export function NovoVinculoBotao({ id, vinculos, onAdicionar, categoria, embutido = false }: { /** Categoria da página atual (registro ainda não salvo). */ categoria?: string; /** Dentro de um formulário: abre no próprio lugar, sem outra janela. */ embutido?: boolean; id: string; vinculos: ReturnType<typeof useVinculos>; onAdicionar?: (source:string,target:string,relation:NovoVinculo,chosen:LinhaCompendio)=>void|Promise<void> }) {
  const { active } = useCampaigns(), { data, links, reload } = vinculos;
  const [open, setOpen] = useState(false), [target, setTarget] = useState(''), [query, setQuery] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [relation, setRelation] = useState('related:a'), [custom, setCustom] = useState({ ida: '', volta: '' }), [revealed, setRevealed] = useState(false), [cargo, setCargo] = useState('');
  const comCargos = useBancoDeIdentidade();
  const { lista } = useDefinicoes();
  const candidates = useMemo(() => open ? [...data.rows.filter(r => (r.entry || r.pc) && r.id !== id && (VINCULOS_ENTRE_PERSONAGENS || !(ehCategoriaDePessoa(categoria ?? data.rows.find(x => x.id === id)?.category) && ehCategoriaDePessoa(r.category)))), ...linhasDoCatalogo(data.rows, lista)] : [], [open, data.rows, id, lista, !!onAdicionar]);
  if (active?.role !== 'mestre') return null;
  const chosen = candidates.find(r => r.id === target);
  const minha = categoria ?? data.rows.find(r => r.id === id)?.category;
  const meuTipo = data.items.find(e => e.id === id)?.fields?.type;
  const opcoes = opcoesDeRelacao(minha, chosen?.category, { atual: meuTipo, alvo: chosen?.entry?.fields?.type });
  const valor = relation === PERSONALIZADA || opcoes.some(o => o.valor === relation) ? relation : opcoes.find(o => o.valor === 'related:a')?.valor ?? PERSONALIZADA;
  const montar = (alvo: string) => montarRelacao(valor, id, alvo, custom, { atual: minha, alvo: chosen?.category });
  const rascunho = montar(target);
  const pedeCargo = comCargos && !!rascunho && COM_CARGO.includes(rascunho.kind);
  const comOCargo = <T extends object>(r: T) => (pedeCargo && cargo.trim() ? { ...r, role: cargo.trim() } : r);
  const repetido = !!rascunho && links.some(l => l.targetId === target && l.kind === rascunho.kind && (rascunho.kind !== PERSONALIZADA || l.relation === custom.ida.trim()));
  const salvar = async () => {
    if (!data.api || !chosen) return;
    setBusy(true); setError('');
    try {
      if(onAdicionar) {
        const r=montar(chosen.id)!;
        await onAdicionar(r.source,r.target,comOCargo({kind:r.kind,label:r.label,inverse:r.inverse,revealed}),chosen);setCargo('');
        setOpen(false);setTarget('');return;
      }
      const alvo = chosen.id.startsWith(CATALOGO) ? await garantirRegistro(data.api, active.campaign.id, data.items, 'item', chosen.id.slice(CATALOGO.length), false) : chosen.id;
      const r = montar(alvo)!;
      await data.api.link(active.campaign.id, r.source, r.target, comOCargo({ kind: r.kind, label: r.label, inverse: r.inverse, revealed }));
      setCargo('');
      setOpen(false); setTarget(''); reload(); avisarConhecimento();
    } catch (e) { setError(e instanceof Error && e.message.length < 140 ? e.message : 'Não foi possível vincular. Confira a relação e a campanha e tente novamente.'); }
    finally { setBusy(false); }
  };
  return <>
    <button type="button" className="btn-link" onClick={() => setOpen(true)}><Plus size={15}/> Vincular registro</button>
    {open && (() => {
      const confirmar = <button type="button" className="btn-primary" disabled={!chosen || !rascunho || repetido || busy || data.loading || !!data.error} onClick={() => void salvar()}>Vincular</button>;
      const corpo = (
      <div className="cd-form">
        <SeletorRegistro rows={candidates} selected={target} onSelect={setTarget} query={query} onQuery={setQuery} loading={data.loading} error={data.error}/>
        <label>Esta página é<select aria-label="Tipo de relação" value={valor} onChange={e => setRelation(e.target.value)}><OpcoesDeRelacao opcoes={opcoes}/></select></label>
        {valor === PERSONALIZADA && <>
          <label>Relação<input value={custom.ida} maxLength={80} placeholder="Como esta página se relaciona" onChange={e => setCustom(c => ({ ...c, ida: e.target.value }))}/></label>
          <label>Relação inversa<input value={custom.volta} maxLength={80} placeholder="Como aparece no outro registro" onChange={e => setCustom(c => ({ ...c, volta: e.target.value }))}/></label>
        </>}
        {pedeCargo && <label>Cargo ou função (opcional)<input value={cargo} maxLength={80} placeholder="Ex.: Capitã da guarda" onChange={e => setCargo(e.target.value)}/></label>}
        <label className="cd-check"><input type="checkbox" checked={revealed} onChange={e => setRevealed(e.target.checked)}/> Revelar este vínculo aos jogadores</label>
        <p className="muted">O vínculo não revela o registro de destino nem entrega itens.</p>
        {repetido && <p role="status">Essa relação já existe.</p>}
        {error && <Aviso erro t={error}/>}
      </div>
      );
      return embutido
        ? <div className="cd-vinculo-embutido" role="group" aria-label="Vincular registro">{corpo}<div className="row">{confirmar}<button type="button" className="btn-secondary" onClick={() => { setOpen(false); setTarget(''); }}>Fechar</button></div></div>
        : <Modal titulo="Vincular registro" onFechar={() => setOpen(false)} ocupado={busy} acoes={confirmar}>{corpo}</Modal>;
    })()}
  </>;
}
