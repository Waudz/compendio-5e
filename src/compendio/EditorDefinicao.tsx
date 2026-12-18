import { iconeDaCategoria } from '../ui/iconesDeEntidade';
import {MenuDeAcoes,type AcaoDeMenu} from "../ui/MenuDeAcoes";
import { confirmarApp } from "../ui/ConfirmarGlobal";
/** Edição de monstros e itens da campanha. Parte sempre de uma definição válida (original, cópia ou modelo em branco),
 *  e o resultado passa pelo mesmo esquema do catálogo antes de gravar. */
import { useEffect, useRef, useState } from 'react';
import type { VariacaoDeItem } from '../itens/personalizacao';
import { EscolherImagemDoExemplar } from '../itens/GaleriaDoItem';
import { Copy, Gift, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { CampoDeValor, SeletorDeImagem } from '../itens/CamposDeItem';
import { CamposDeArma, CamposDeArmadura, CamposGerais } from '../itens/CamposDeRegras';
import { monstroSchema, tamanhos, tiposDeCriatura, type Monstro } from '../catalogue/sistemas/dnd5e-2014/esquemas';
import { rotuloPericia, rotuloSentido, rotuloTamanho, rotuloTipoCriatura, siglaAtributo } from '../catalogue/sistemas/dnd5e-2014/rotulos';
import { categoriasDeItem, itemSchema, raridades, type SrdItem } from '../catalogue/item-schema';
import { raridadeRotulo } from '../catalogue/srd-2014-items';
import { opcaoDeCategoria } from '../catalogue/categorias-de-item';
import { avisarConhecimento, useCodexApi, useConhecimento } from './conhecimento';
import { carregarDefinicao, definicaoPadrao, ehCriacao, novoIdPersonalizado, secoesDaDefinicao, type Definicao, type LinhaDefinicao, type TipoDefinicao } from './definicoes';
import { garantirRegistro } from './RegistrosCampanha';
import { EditorDeHabilidades } from './EditorDeHabilidades';
import { DistribuirItens } from '../itens/DistribuirItens';
import { monstroSpec, registroSpec } from './navegacao';
import type { TabSpec } from '../workspace';

const ATRIBUTOS = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
const DESLOCAMENTOS = [['walk', 'Caminhada'], ['fly', 'Voo'], ['swim', 'Natação'], ['climb', 'Escalada'], ['burrow', 'Escavação']] as const;
const DEFESAS = [['vulnerabilidadesTexto', 'Vulnerabilidades'], ['resistenciasTexto', 'Resistências'], ['imunidadesTexto', 'Imunidades a dano'], ['condicoesTexto', 'Imunidades a condições']] as const;
const SENTIDOS = ['visaoNoEscuro', 'percepcaoAsCegas', 'sentidoSismico', 'visaoVerdadeira'] as const;
const PERICIAS = ['acrobatics', 'animal_handling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleight_of_hand', 'stealth', 'survival'] as const;
/** Define ou remove uma entrada numérica; registro vazio deixa de existir. */
export function comValor(registro: Partial<Record<string, number>> | undefined, chave: string, valor: string): Record<string, number> | undefined {
  const novo = { ...(registro as Record<string, number> | undefined) };
  if (valor === '') delete novo[chave]; else novo[chave] = Number(valor);
  return Object.keys(novo).length ? novo : undefined;
}
const MAGICOS: readonly string[] = ['magico', 'pocao', 'pergaminho'];
const metros = (pes: number | undefined) => (pes ? String(Math.round(pes * 3) / 10) : '');
const pes = (m: string) => Math.round(Number(m.replace(',', '.')) / 0.3);

const monstroEmBranco = (id: string): Monstro => ({
  id, en: 'Custom', nome: '', traduzido: true, tipo: 'humanoid', tamanho: 'medium', nd: 0, xp: 0, tendencia: '', tendenciaEn: '', ca: 10, pv: 1, dadosVida: '1d8',
  deslocamento: { walk: 30 }, atributos: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, percepcaoPassiva: 10, sentidos: {}, idiomas: '',
  defesas: { resistencias: [], imunidades: [], vulnerabilidades: [], condicoes: [], resistenciasTexto: '', imunidadesTexto: '', vulnerabilidadesTexto: '', condicoesTexto: '' },
  ambientes: [], tracos: [], acoes: [], origem: 'srd-2014',
});
const itemEmBranco = (id: string): SrdItem => ({ id, en: 'Custom', nome: '', categoria: 'equipamento', raridade: 'mundano' });
export const definicaoEmBranco = (kind: TipoDefinicao): Definicao => {
  const id = novoIdPersonalizado();
  return kind === 'monster' ? { kind, id, nome: '', monstro: monstroEmBranco(id) } : { kind, id, nome: '', item: itemEmBranco(id) };
};

/** Ajusta os blocos exigidos pela categoria, para o item continuar válido ao trocar de tipo. */
export function comCategoria(item: SrdItem, categoria: SrdItem['categoria']): SrdItem {
  const { arma, armadura, pacote, raridade, ...resto } = item;
  const novo: SrdItem = { ...resto, categoria, raridade: MAGICOS.includes(categoria) && raridade === 'mundano' ? 'common' : raridade };
  if (categoria === 'arma') novo.arma = arma ?? { categoria: 'simple', alcance: 'melee', propriedades: [], dano: { dado: '1d4', tipo: 'bludgeoning' } };
  if (categoria === 'armadura') novo.armadura = armadura && armadura.categoria !== 'shield' ? armadura : { categoria: 'light', ca: 11, somaDes: true, maxDes: null, forMin: 0, furtividade: false };
  if (categoria === 'escudo') novo.armadura = armadura?.categoria === 'shield' ? armadura : { categoria: 'shield', ca: 2, somaDes: false, maxDes: null, forMin: 0, furtividade: false };
  if (categoria === 'pacote' && pacote) novo.pacote = pacote;
  return novo;
}

export function EditorDefinicao({ inicial, titulo, baseId, onFechar, onSalvo, onGravar, aoDistribuir, embutido }: {
  /** Dentro do editor de criatura: sem janela própria, mostrando só a seção escolhida (o rascunho é um só). */
  embutido?: 'estatisticas' | 'habilidades' | 'oculto';
  inicial: Definicao; titulo: string; baseId?: string; onFechar: () => void; onSalvo: (id: string, registro: string | undefined, pronta: Definicao) => void;
  /** Gravação própria de quem chama (ex.: ficha exclusiva de um NPC), em vez de salvar a definição no catálogo da campanha. */
  onGravar?: (pronta: Definicao) => Promise<void>;
  /** Item novo: oferece "Criar e distribuir" (salva e abre a janela de distribuição). */
  aoDistribuir?: (pronta: Definicao) => void;
}) {
  const api = useCodexApi(), { active } = useCampaigns(), conhecimento = useConhecimento();
  const [monstro, setMonstro] = useState(inicial.kind === 'monster' ? inicial.monstro : undefined);
  const [item, setItem] = useState(inicial.kind === 'item' ? inicial.item : undefined);
  const [descricao, setDescricao] = useState(inicial.kind === 'item' ? inicial.descricao ?? '' : '');
  const [variacoes, setVariacoes] = useState<VariacaoDeItem[]>(inicial.kind === 'item' ? inicial.variacoes ?? [] : []);
  const editarVariacao = (id: string, patch: Partial<VariacaoDeItem>) => setVariacoes(v => v.map(x => x.id === id ? { ...x, ...patch } : x));
  const criando = !inicial.campanha;
  const [imagem, setImagem] = useState<string>();
  // o texto do valor é próprio: a moeda fica sempre no lugar e o formulário não se reorganiza enquanto se digita
  const [valor, setValor] = useState(inicial.kind === 'item' && inicial.item.custo ? String(inicial.item.custo.v) : '');
  const [moeda, setMoeda] = useState<'cp' | 'sp' | 'gp'>(inicial.kind === 'item' ? inicial.item.custo?.u ?? 'gp' : 'gp');
  const mudarValor = (texto: string, u: 'cp' | 'sp' | 'gp') => { const n = Number(texto.replace(',', '.')); setValor(texto); setMoeda(u); i({ custo: texto.trim() && Number.isFinite(n) ? { v: n, u } : undefined }); };
  const [registrar, setRegistrar] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const m = (patch: Partial<Monstro>) => setMonstro(x => ({ ...x!, ...patch }));
  const i = (patch: Partial<SrdItem>) => setItem(x => ({ ...x!, ...patch }));
  /** Item novo: nome, categoria e descrição; "Mais campos" abre o formulário completo, o mesmo. */
  const [rapido, setRapido] = useState(inicial.kind === 'item' && !inicial.campanha && !onGravar && !embutido);
  const distribuir = useRef(false);
  const salvar = async () => {
    if (!api?.saveDefinition || !active) return;
    const bruto: unknown = JSON.parse(JSON.stringify(monstro ?? item));
    const valido = monstro ? monstroSchema.safeParse(bruto) : itemSchema.safeParse(bruto);
    if (!valido.success) { setError('Confira os campos: ' + [...new Set(valido.error.issues.map(x => x.path.join('.') || x.message))].slice(0, 6).join(', ') + '.'); return; }
    if (item && variacoes.some(v => !v.nome.trim())) { setError('Informe o nome de todas as variações.'); return; }
    const pronta: Definicao = monstro
      ? { kind: 'monster', id: inicial.id, nome: valido.data.nome, monstro: valido.data as Monstro }
      : { kind: 'item', id: inicial.id, nome: valido.data.nome, item: valido.data as SrdItem, descricao: descricao.trim() || undefined, variacoes: variacoes.map(v => ({ ...v, nome: v.nome.trim(), descricao: v.descricao?.trim() || undefined })) };
    setBusy(true); setError('');
    try {
      if (onGravar) { await onGravar(pronta); return; }
      const padrao = criando && !ehCriacao(inicial.id) ? await definicaoPadrao(inicial.kind, inicial.id) : undefined;
      await api.saveDefinition(active.campaign.id, {
        kind: inicial.kind, definitionId: inicial.id, baseId: baseId ?? inicial.campanha?.baseId, version: inicial.campanha?.version ?? 0,
        data: { definition: valido.data, ...(pronta.kind === 'item' ? { descricao: pronta.descricao, variacoes: pronta.variacoes } : {}) },
      }, secoesDaDefinicao(pronta), padrao?.nome);
      let registro: string | undefined;
      if (registrar) registro = await garantirRegistro(api, active.campaign.id, conhecimento.items, inicial.kind, inicial.id);
      // a imagem usa a galeria de itens da campanha; se falhar, o item já está salvo e a imagem pode ser enviada na página dele
      if (imagem && api.adicionarImagemDeItem) await api.adicionarImagemDeItem(active.campaign.id, inicial.id, valido.data.nome, imagem, true).catch(() => undefined);
      avisarConhecimento();
      if (distribuir.current && aoDistribuir) aoDistribuir(pronta); else onSalvo(inicial.id, registro, pronta);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível salvar.'); }
    finally { setBusy(false); }
  };
  const texto = (rotulo: string, value: string, set: (v: string) => void, max = 120) => <label>{rotulo}<input value={value} maxLength={max} onChange={e => set(e.target.value)}/></label>;
  const numero = (rotulo: string, value: number | undefined, set: (v: number) => void) => <label>{rotulo}<input type="number" inputMode="decimal" value={value ?? ''} onChange={e => set(e.target.value === '' ? NaN : Number(e.target.value))}/></label>;
  const secao = (parte: 'estatisticas' | 'habilidades') => ({ display: embutido && embutido !== parte ? 'none' : 'contents' });
  const pesoEValor = item && <>
    <label>Peso (kg)<input type="number" min="0" step="0.1" value={item.peso ?? ''} onChange={e => i({ peso: e.target.value === '' ? undefined : Number(e.target.value) })}/></label>
    <CampoDeValor valor={valor} moeda={moeda} moedas={[['cp', 'PC'], ['sp', 'PP'], ['gp', 'PO']] as const} onValor={v => mudarValor(v, moeda)} onMoeda={u => mudarValor(valor, u)}/>
      </>;
  const categoriaSel = item && <label>Categoria<select value={item.categoria} onChange={e => setItem(comCategoria(item, e.target.value as SrdItem['categoria']))}>{categoriasDeItem.filter(c => c !== 'pacote' || item.pacote).map(c => <option key={c} value={c}>{opcaoDeCategoria(c)}</option>)}</select></label>;
  const descricaoCampo = <label>Descrição e efeitos<textarea value={descricao} maxLength={10000} className="campo-longo" onChange={e => setDescricao(e.target.value)}/></label>;
  const forma = <section className="codex-editor cd-form" aria-label="Editar definição" hidden={embutido === 'oculto'}>
    <p className="muted">Vale somente para esta campanha. O catálogo original não é alterado.</p>
    {monstro && <>
      <div style={secao('estatisticas')}>
      {texto('Nome', monstro.nome, v => m({ nome: v }))}
      <div className="cd-grade-campos">
        <label>Tipo<select value={monstro.tipo} onChange={e => m({ tipo: e.target.value as Monstro['tipo'] })}>{tiposDeCriatura.map(t => <option key={t} value={t}>{rotuloTipoCriatura(t)}</option>)}</select></label>
        <label>Tamanho<select value={monstro.tamanho} onChange={e => m({ tamanho: e.target.value as Monstro['tamanho'] })}>{tamanhos.map(t => <option key={t} value={t}>{rotuloTamanho(t)}</option>)}</select></label>
        {texto('Tendência', monstro.tendencia, v => m({ tendencia: v }))}
        {numero('Nível de desafio', monstro.nd, v => m({ nd: v }))}
        {numero('XP', monstro.xp, v => m({ xp: v }))}
        {numero('Classe de Armadura', monstro.ca, v => m({ ca: v }))}
        {texto('Detalhe da CA', monstro.caDetalhe ?? '', v => m({ caDetalhe: v || undefined }))}
        {numero('Pontos de vida', monstro.pv, v => m({ pv: v }))}
        {texto('Dados de vida', monstro.dadosVida, v => m({ dadosVida: v }), 20)}
        {numero('Percepção passiva', monstro.percepcaoPassiva, v => m({ percepcaoPassiva: v }))}
        {DESLOCAMENTOS.map(([k, r]) => <label key={k}>{r} (m)<input inputMode="decimal" defaultValue={metros(monstro.deslocamento[k])} onChange={e => { const v = pes(e.target.value); m({ deslocamento: { ...monstro.deslocamento, [k]: v > 0 ? v : undefined } }); }}/></label>)}
        {ATRIBUTOS.map(a => <label key={a}>{siglaAtributo(a)}<input type="number" value={Number.isNaN(monstro.atributos[a]) ? '' : monstro.atributos[a]} onChange={e => m({ atributos: { ...monstro.atributos, [a]: e.target.value === '' ? NaN : Number(e.target.value) } })}/></label>)}
      </div>
      <fieldset className="cd-lista-editor"><legend>Testes de resistência (vazio = sem proficiência)</legend><div className="cd-grade-campos">
        {ATRIBUTOS.map(a => <label key={a}>Resistência {siglaAtributo(a)}<input type="number" value={monstro.salvaguardas?.[a] ?? ''} onChange={e => m({ salvaguardas: comValor(monstro.salvaguardas, a, e.target.value) })}/></label>)}
      </div></fieldset>
      <fieldset className="cd-lista-editor"><legend>Perícias</legend>
        <div className="cd-grade-campos">{Object.entries(monstro.pericias ?? {}).map(([id, v]) => <label key={id}>{rotuloPericia(id)}<span className="cd-linha-olho"><input type="number" aria-label={`Bônus de ${rotuloPericia(id)}`} value={Number.isNaN(v) ? '' : v} onChange={e => m({ pericias: { ...monstro.pericias, [id]: e.target.value === '' ? NaN : Number(e.target.value) } })}/><button type="button" className="cd-icon" aria-label={`Remover perícia ${rotuloPericia(id)}`} onClick={() => m({ pericias: comValor(monstro.pericias, id, '') })}><Trash2 size={14}/></button></span></label>)}</div>
        <label>Adicionar perícia<select value="" onChange={e => { if (e.target.value) m({ pericias: { ...monstro.pericias, [e.target.value]: 0 } }); }}><option value="">Escolher…</option>{PERICIAS.filter(p => monstro.pericias?.[p] === undefined).map(p => <option key={p} value={p}>{rotuloPericia(p)}</option>)}</select></label>
      </fieldset>
      <fieldset className="cd-lista-editor"><legend>Sentidos (metros)</legend><div className="cd-grade-campos">
        {SENTIDOS.map(k => <label key={k}>{rotuloSentido(k)}<input inputMode="decimal" defaultValue={metros(monstro.sentidos[k])} onChange={e => { const v = pes(e.target.value); m({ sentidos: comValor(monstro.sentidos, k, v > 0 ? String(v) : '') ?? {} }); }}/></label>)}
      </div></fieldset>
      {DEFESAS.map(([k, r]) => <div key={k}>{texto(r, monstro.defesas[k], v => m({ defesas: { ...monstro.defesas, [k]: v } }), 500)}</div>)}
      {texto('Idiomas', monstro.idiomas, v => m({ idiomas: v }), 300)}
      </div>
      <div style={secao('habilidades')}>
      <EditorDeHabilidades tracos={monstro.tracos} acoes={monstro.acoes} criatura={monstro} onChange={m}/>
      </div>
    </>}
    {item && <>
      {texto('Nome em português', item.nome, v => i({ nome: v }))}
      {rapido && <div className="cd-grade-campos">{categoriaSel}{pesoEValor}</div>}
      {rapido && descricaoCampo}
      <div className="cd-rapido-resto" hidden={rapido}>
      {texto('Nome original', item.en === 'Custom' ? '' : item.en, v => i({ en: v || 'Custom' }))}
      <div className="cd-grade-campos">
        {!rapido && categoriaSel}
        {<label>Raridade<select value={item.raridade} onChange={e => i({ raridade: e.target.value as SrdItem['raridade'] })}>{raridades.filter(r => !MAGICOS.includes(item.categoria) || r !== 'mundano').map(r => <option key={r} value={r}>{raridadeRotulo(r)}</option>)}</select></label>}
        {!rapido && pesoEValor}
        {['pocao', 'magico', 'alimento'].includes(item.categoria) && texto('Cura (ex.: 2d4+2)', item.cura ?? '', v => i({ cura: v || undefined }), 12)}
      </div>
      {item.arma && <CamposDeArma id={item.id} arma={item.arma} onChange={arma => i({ arma })}/>}
      {item.armadura && <CamposDeArmadura armadura={item.armadura} escudo={item.categoria === 'escudo'} onChange={armadura => i({ armadura })}/>}
      <CamposGerais item={item} onChange={i}/>
      {criando && api?.adicionarImagemDeItem && <SeletorDeImagem imagem={imagem} lado={320} onChange={setImagem} icone={item && (() => { const Icone = iconeDaCategoria(item.categoria); return <Icone aria-hidden="true"/>; })()}/>}
      <fieldset className="cd-lista-editor"><legend>Variações do item</legend>
        <p className="muted">Nomes, descrições e imagens alternativas. As regras continuam sendo as do item original.</p>
        {variacoes.map((v, n) => <fieldset key={v.id}><legend>Variação {n + 1}</legend>
          {texto('Nome da variação', v.nome, nome => editarVariacao(v.id, { nome }))}
          <label>Descrição da variação<textarea maxLength={10000} value={v.descricao ?? ''} onChange={e => editarVariacao(v.id, { descricao: e.target.value })}/></label>
          {!criando && <EscolherImagemDoExemplar galeria={item.id} nome={v.nome || item.nome} valor={v.imageId} onChange={imageId => editarVariacao(v.id, { imageId })}/>}
          <button type="button" className="btn-link" onClick={() => setVariacoes(a => a.filter(x => x.id !== v.id))}>Remover variação</button>
        </fieldset>)}
        <button type="button" className="btn-secondary" disabled={variacoes.length >= 50} onClick={() => setVariacoes(a => [...a, { id: crypto.randomUUID(), nome: '' }])}><Plus size={14}/> Adicionar variação</button>
      </fieldset>
      {!rapido && descricaoCampo}
      </div>
      {!embutido && !onGravar && criando && <button type="button" className="btn-link cd-rapido-alternar" aria-expanded={!rapido} onClick={() => setRapido(r => !r)}>{rapido ? 'Mais campos' : 'Menos campos'}</button>}
    </>}
    {criando && !onGravar && !embutido && inicial.kind !== 'item' && <label className="cd-check"><input type="checkbox" checked={registrar} onChange={e => setRegistrar(e.target.checked)}/> Registrar na campanha</label>}
    {error && <Aviso erro t={error}/>}
    <div className="row">
      <button type="button" className="btn-primary" disabled={busy || !(monstro ?? item)!.nome.trim()} onClick={() => { distribuir.current = false; void salvar(); }}>{busy ? 'Salvando…' : 'Salvar'}</button>
      {aoDistribuir && item && criando && <button type="button" className="btn-secondary" disabled={busy || !item.nome.trim()} onClick={() => { distribuir.current = true; void salvar(); }}><Gift size={15} aria-hidden="true"/> Criar e distribuir</button>}
      <button type="button" className="btn-secondary" disabled={busy} onClick={onFechar}>Cancelar</button>
    </div>
  </section>;
  return embutido ? forma : <Modal titulo={titulo} onFechar={onFechar} ocupado={busy} largura={640}>{forma}</Modal>;
}

const especificacao = (kind: TipoDefinicao, id: string, nome?: string): TabSpec => kind === 'item' ? { kind: 'item', ref: id, title: nome } : monstroSpec(id, nome);

/** Ações do mestre numa página de item ou monstro: editar na campanha, duplicar, restaurar o padrão ou excluir a criação. */
export function AcoesDefinicao({ definicao, onOpenContent, noCabecalho = false }: { definicao: Definicao; onOpenContent: (s: TabSpec) => void; /** Só o menu: o cabeçalho não comporta o aviso nem a margem. */ noCabecalho?: boolean }) {
  const { acoes, janelas, personalizado, disponivel } = useAcoesDefinicao(definicao, onOpenContent);
  if (!disponivel) return null;
  if (noCabecalho) return disponivel ? <><MenuDeAcoes rotulo="Ações do catálogo" acoes={acoes}/>{janelas}</> : null;
  return <div className="cd-definition-actions">
    {personalizado && <p className="muted">{personalizado}</p>}
    <MenuDeAcoes rotulo="Ações do catálogo" acoes={acoes}/>
    {janelas}
  </div>;
}

/** As ações do catálogo (editar, duplicar, restaurar) para quem monta o próprio menu, como o cabeçalho da ficha. */
export function useAcoesDefinicao(definicao: Definicao | undefined, onOpenContent: (s: TabSpec) => void) {
  const api = useCodexApi(), { active } = useCampaigns();
  const [editor, setEditor] = useState<{ inicial: Definicao; titulo: string; baseId?: string }>(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!definicao || active?.role !== 'mestre' || !api?.saveDefinition) return { acoes: [] as AcaoDeMenu[], janelas: null, personalizado: undefined, disponivel: false };
  const { id, kind, campanha } = definicao, criacao = ehCriacao(id);
  const duplicar = () => {
    const novo = novoIdPersonalizado(), nome = `${definicao.nome} (cópia)`.slice(0, 120);
    // A cópia não herda apelidos, formas nem identificadores antigos do original.
    const inicial: Definicao = definicao.kind === 'item'
      ? { kind: 'item', id: novo, nome, item: { ...definicao.item, id: novo, nome, alias: undefined }, descricao: definicao.descricao }
      : { kind: 'monster', id: novo, nome, monstro: { ...definicao.monstro, id: novo, nome, idsAnteriores: undefined, formas: undefined } };
    setEditor({ inicial, titulo: 'Duplicar', baseId: id });
  };
  const remover = async () => {
    if (!campanha || !(await confirmarApp(criacao ? `Excluir "${definicao.nome}" desta campanha?` : `Restaurar o padrão de "${definicao.nome}"? As alterações desta campanha serão descartadas.`, { titulo: criacao ? 'Excluir da campanha' : 'Restaurar o padrão', acao: criacao ? 'Excluir' : 'Restaurar', perigo: true }))) return;
    setBusy(true); setError('');
    try {
      const padrao = criacao ? undefined : await definicaoPadrao(kind, id);
      await api.removeDefinition!(active.campaign.id, kind, id, campanha.version, padrao && secoesDaDefinicao(padrao), padrao?.nome);
      avisarConhecimento();
      if (criacao) onOpenContent({ kind: 'secao', ref: 'compendio' });
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível concluir.'); }
    finally { setBusy(false); }
  };
  const acoes: AcaoDeMenu[] = [
    {rotulo:'Editar nesta campanha',icone:Pencil,desabilitada:busy,acao:()=>setEditor({inicial:definicao,titulo:'Editar nesta campanha'})},
    {rotulo:'Duplicar',icone:Copy,desabilitada:busy,acao:duplicar},
    ...(campanha?[{rotulo:criacao?'Excluir criação':'Restaurar padrão',icone:criacao?Trash2:RotateCcw,perigo:criacao,desabilitada:busy,acao:()=>void remover()}] as AcaoDeMenu[]:[])
  ];
  const janelas = <>
    {error && <Aviso erro t={error}/>}
    {editor && <EditorDefinicao {...editor} onFechar={() => setEditor(undefined)} onSalvo={(novo, registro) => {
      setEditor(undefined);
      if (registro) onOpenContent(registroSpec(registro)); else if (novo !== id) onOpenContent(especificacao(kind, novo));
    }}/>}
  </>;
  return { acoes, janelas, disponivel: true, personalizado: campanha ? criacao ? 'Criação desta campanha.' : 'Personalizado nesta campanha.' : undefined };
}

/** "Editar nesta campanha" a partir de uma lista: carrega a definição e abre o mesmo formulário da página do item. */
export function EditarDefinicaoDaLista({ kind, id, linhas, onFechar, onOpenContent }: { kind: TipoDefinicao; id: string; linhas: readonly LinhaDefinicao[]; onFechar: () => void; onOpenContent: (s: TabSpec) => void }) {
  const [definicao, setDefinicao] = useState<Definicao>();
  useEffect(() => { let vivo = true; void carregarDefinicao(kind, id, linhas).then(d => { if (!vivo) return; if (d) setDefinicao(d); else onFechar(); }); return () => { vivo = false; }; }, [kind, id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!definicao) return null;
  return <EditorDefinicao inicial={definicao} titulo="Editar nesta campanha" onFechar={onFechar} onSalvo={(novo, registro) => {
    onFechar();
    if (registro) onOpenContent(registroSpec(registro)); else if (novo !== id) onOpenContent(especificacao(kind, novo));
  }}/>;
}

export function CriarDefinicao({ kind, onOpenContent }: { kind: TipoDefinicao; onOpenContent: (s: TabSpec) => void }) {
  const api = useCodexApi();
  const [inicial, setInicial] = useState<Definicao>(), [distribuindo, setDistribuindo] = useState<Definicao>();
  return <>
    <button type="button" className="btn-primary" onClick={() => setInicial(definicaoEmBranco(kind))}><Plus size={15}/> {kind === 'item' ? 'Criar item' : 'Criar monstro'}</button>
    {inicial && <EditorDefinicao inicial={inicial} titulo={kind === 'item' ? 'Novo item' : 'Novo monstro'} onFechar={() => setInicial(undefined)}
      aoDistribuir={kind === 'item' && api?.distribuirDoCatalogo ? d => { setInicial(undefined); setDistribuindo(d); } : undefined}
      onSalvo={(id, registro) => { setInicial(undefined); onOpenContent(registro ? registroSpec(registro) : especificacao(kind, id)); }}/>}
    {distribuindo && <DistribuirItens itensIniciais={[{ itemId: distribuindo.id, nome: distribuindo.nome, quantity: 1 }]} onFechar={() => setDistribuindo(undefined)}/>}
  </>;
}
