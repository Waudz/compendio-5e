/** Carta narrativa de um registro. A mesma composição serve ao mestre, ao jogador e à prévia; o jogador e a prévia
 *  exibem exclusivamente o que veio na projeção do servidor. Criaturas nunca mostram estatísticas aqui. */
import { Oculto } from './Oculto';
import { useCiclo } from '../CicloPersonagens';
import { SeloDoRetrato } from './SeloDoRetrato';
import { estaRevelada } from './chaves';
import { apresentarNome, alcunhaDoNpc, exibicaoDoNpc } from '../rules/nome-exibicao';
import { RotuloVital } from '../npc/ControleVital';
import { Fragment, useContext, useEffect, useState, type ReactNode } from 'react';
import { CartaEmbutidaContext } from '../ficha/CabecalhoFicha';
import { CircleHelp, UserRound, Eye, EyeOff } from 'lucide-react';
import { iconeDeCriatura } from '../ui/iconesDeEntidade';
import { useCampaigns } from '../CampaignsContext';
import { useVersaoRegistros } from '../registrosStore';
import { RetratoQuadrado } from '../RetratoCombate';
import { deBlocos } from '../registros';
import { imagemDoItem, imagemDoMonstro } from '../ficha/imagensCatalogo';
import { iconeDoLocal, CAMPOS, type Campo } from './campos';
import { ROTULO_PESSOA } from './camposDePessoa';
import { CorpoDePessoa } from './CorpoDePessoa';
import { useCapaPadrao } from './imagensDaCampanha';
import { DescobertasRelacionadas, citaRegistro, ehDescobertaDoVinculo } from './descobertasRelacionadas';
import { identidadeSpec, registroSpec } from './navegacao';
import { rotuloDoTipo, ehDocumento, ehPapel, rotuloDoPapel, tipoDaDescoberta, type Papel, ehRegistroDeDocumento } from './tiposDescoberta';
import { objetoDe, temPosse } from './PosseDaDescoberta';
import { TextoDoDocumento } from '../documentos/Leitor';
import { useCodexApi, useConhecimento, type CodexLink, type Conhecimento } from './conhecimento';
import { ImagemConhecida, MapaGrande } from './RegistrosCampanha';
import { ListaVinculos } from './Vinculos';
import { CartoesCategoria } from './ComponentesCategoria';
import { useGruposDeNpcs } from './gruposDeNpcs';
import { useComerciantes } from '../npc/comerciantes';
import { DetalheItem } from './DetalheItem';
import { secoesDaDefinicao, useDefinicao } from './definicoes';
import { mesmasSecoes } from './ficha';
import { nomesRegistro, type LinhaCompendio } from './consulta';
import { useCompanheirosDoGrupo } from './companheirosDoGrupo';
import { Carta, FatosCarta, type Fato } from './Carta';
import { separarVinculos } from './relacoes';
import { BotaoReferencia, TextoNarrativo } from './referencias';
import type { TabSpec } from '../workspace';

function Posse({ id, versao, children }: { id: string; versao: unknown; children: (nomes: string) => ReactNode }) {
  const api = useCodexApi(), { active } = useCampaigns(), registros = useVersaoRegistros();
  const scope = `${active?.campaign.id}:${id}`;
  const [state, setState] = useState<{ scope: string; data: { id: string; title: string }[] }>();
  useEffect(() => {
    let alive = true;
    if (api && active) void api.holders(active.campaign.id, id).then(data => { if (alive) setState({ scope, data }); }, () => {});
    return () => { alive = false; };
  }, [api, scope, versao, registros]);
  const data = state?.scope === scope ? state.data : [];
  return data.length ? <>{children(data.map(x => x.title).join(', '))}</> : null;
}

/** A capa que este registro mostra; nulo quando não há imagem (o cabeçalho não reserva espaço). */
function useCapaDoRegistro(entry: Conhecimento) {
  const capas = useCapaPadrao();
  if (entry.category !== 'discovery' && entry.category !== 'item') return undefined;
  const catalogo = entry.category === 'item' && entry.imageDefinitionId && entry.systemId === 'dnd5e-2014' ? imagemDoItem(entry.imageDefinitionId) : null;
  const capa = capas.resolver({ ...entry, tipo: tipoDaDescoberta(entry) });
  // um item registrado do catálogo continua mostrando a própria imagem, salvo escolha em contrário
  return catalogo && !entry.coverType && (!capa || 'padrao' in capa) ? { item: catalogo } : capa;
}

export function ImagemRegistro({ entry, tamanho, ampliar }: { entry: Conhecimento; tamanho: number; ampliar?: boolean }) {
  const capa = useCapaDoRegistro(entry);
  // o título vem da mesma projeção da imagem: na prévia e para o jogador é o nome público
  const titulo = ampliar ? entry.title : undefined;
  if (capa !== undefined) {
    if (capa && 'arquivo' in capa) return <ImagemConhecida path={capa.arquivo} framing={capa.framing} tamanho={tamanho} ampliar={titulo}/>;
    // a imagem padrão do tipo é só uma capa: não se amplia como se fosse o mapa ou o documento da campanha
    const src = capa ? 'item' in capa ? capa.item : capa.padrao : null;
    return <RetratoQuadrado src={src} icone={src ? undefined : CircleHelp} tamanho={tamanho} ampliar={capa && 'item' in capa ? titulo : undefined}/>;
  }
  if (entry.imagePath) return <ImagemConhecida path={entry.imagePath} framing={entry.framing} tamanho={tamanho} ampliar={titulo}/>;
  const catalogo = !entry.imageDefinitionId || entry.systemId !== 'dnd5e-2014' ? null : entry.category === 'monster' ? imagemDoMonstro(entry.imageDefinitionId) : null;
  return <RetratoQuadrado src={catalogo} icone={catalogo ? undefined : entry.category === 'npc' ? UserRound : entry.category === 'location' ? iconeDoLocal(entry.fields?.type) : entry.category === 'monster' && (entry.imageDefinitionId || entry.revealed) ? iconeDeCriatura(String(entry.fields?.classification ?? '')) : CircleHelp} tamanho={tamanho} ampliar={titulo}/>;
}

/** Campos curtos que formam a linha abaixo do nome. */
const LINHA: Record<string, string[]> = { npc: [], monster: ['classification'], location: ['type', 'region'], organization: ['type'], discovery: ['type'], item: ['type'] };
const PAPEIS: readonly Papel[] = ['author', 'recipient', 'creator'];

function superiores(links: CodexLink[]) {
  return [...new Map(links.filter(l => l.kind === 'located' && l.outgoing && l.category === 'location')
    .map(l => [l.targetId, l])).values()];
}

function CaminhoDoLocal({ entry, pai, revisao, onAbrir }: { entry: Conhecimento; pai: CodexLink; revisao: Conhecimento[]; onAbrir: (s: TabSpec) => void }) {
  const api = useCodexApi(), { active } = useCampaigns();
  const cid = active?.campaign.id;
  const [caminho, setCaminho] = useState<{ api: typeof api; links: CodexLink[] }>();
  const ancestrais = caminho?.api === api ? caminho.links : [];

  useEffect(() => {
    if (!api || !cid) return;
    let vigente = true;
    const buscar = async () => {
      const vistos = new Set([entry.id, pai.targetId]);
      const caminho: CodexLink[] = [];
      let atual = pai.targetId;
      while (vigente) {
        const acima = superiores(await api.links(cid, atual));
        if (!vigente || acima.length !== 1 || vistos.has(acima[0].targetId)) break;
        caminho.unshift(acima[0]);
        atual = acima[0].targetId;
        vistos.add(atual);
      }
      return caminho;
    };
    void buscar().then(caminho => { if (vigente) setCaminho({ api, links: caminho }); }, () => { if (vigente) setCaminho(undefined); });
    return () => { vigente = false; };
  }, [api, cid, entry.id, pai.targetId, revisao]);

  return <nav aria-label="Hierarquia de locais" className="cd-caminho-local">
    {[...ancestrais, pai].map(l => <Fragment key={l.targetId}>
      <BotaoReferencia spec={registroSpec(l.targetId, l.title)} onAbrir={onAbrir}>{l.title}</BotaoReferencia>
      <span aria-hidden="true">›</span>
    </Fragment>)}
    <span aria-current="page">{entry.title}</span>
  </nav>;
}

export function VisaoRegistro({ entry, versaoPosse = entry, mostrarPosse, links, rows, trilha, topo, acoes, privado, complemento, estado, onOpenContent }: {
  complemento?: ReactNode;
  /** Estado de conhecimento (só o mestre), logo abaixo do cabeçalho. */ estado?: ReactNode;
  entry: Conhecimento;
  versaoPosse?: unknown;
  mostrarPosse: boolean;
  links: CodexLink[];
  rows: readonly LinhaCompendio[];
  trilha?: string; topo?: ReactNode; acoes?: ReactNode;
  /** Visão do mestre: acrescenta as notas privadas e as propriedades completas da definição. */
  privado?: boolean;
  onOpenContent: (s: TabSpec) => void;
}) {
  const naPaginaDoLocal = useContext(CartaEmbutidaContext) !== undefined && entry.category === 'location'; // o caminho já está no topo da página
  const campos: Campo[] = (CAMPOS[entry.category] ?? []).filter(f => privado || !f.soMestre);
  const campo = (id: string) => campos.find(f => f.id === id);
  const valor = (id: string) => (campo(id) ? entry.fields?.[id]?.trim() : '') || '';
  const { vagas } = separarVinculos(entry.category, links);
  const pais = entry.category === 'location' ? superiores(links) : [];
  const pai = pais.length === 1 ? pais[0] : undefined;
  const { active } = useCampaigns(), ciclo = useCiclo();
  const { items } = useConhecimento();
  const capaDoRegistro = useCapaDoRegistro(entry);
  const noLinha = LINHA[entry.category] ?? [];
  const descoberta = entry.category === 'discovery' || entry.category === 'item';
  const tipo = descoberta ? tipoDaDescoberta(entry) : undefined;
  const linha = noLinha.map(id => id === 'type' && descoberta ? tipo ? rotuloDoTipo(tipo) : '' : valor(id)).filter(Boolean).join(' · ');
  const apelido = valor('nickname');
  const curtos = campos.filter(f => !f.long && !f.autoria && f.id !== 'nickname' && (privado || f.id !== 'knownName') && !noLinha.includes(f.id));
  const fatos: Fato[] = [];
  const descobertaPropria = entry.category === 'discovery' || entry.category === 'item';
  for (const f of curtos) {
    if (f.id === 'region' && pai) continue;
    // A relação não duplica o mesmo destino em um fato e na lista de relacionados.
    // um campo preenchido por vínculo (naturalidade, residência) mostra direto o nome do registro vinculado, clicável; nunca vira um cartão à parte
    const vaga = vagas.find(v => v.campo === f.id);
    if (vaga) {
      const unicos = [...new Map(vaga.links.map(l => [l.targetId, l])).values()];
      fatos.push({ k: f.id, rotulo: f.label, valor: <>{unicos.map((l, i) => <Fragment key={l.targetId}>{i > 0 && ', '}<BotaoReferencia spec={l.category === 'character' ? identidadeSpec(l.targetId, l.title) : registroSpec(l.targetId, l.title)} onAbrir={onOpenContent}>{l.title}</BotaoReferencia></Fragment>)}</> });
    } else if (valor(f.id)) fatos.push({ k:f.id,rotulo:f.label,valor:valor(f.id) });
    else if (privado && entry.category === 'npc' && f.id === 'birthplace') fatos.push({ k: f.id, rotulo: f.label, valor: 'Desconhecida' });
  }
  // autoria: o registro escolhido (clicável) ou o texto livre; a menção a um registro oculto nunca chega ao jogador
  for (const papel of PAPEIS) {
    const link = descobertaPropria ? links.find(l => l.kind === papel && l.outgoing) : undefined, texto = valor(papel);
    if (link) {
      const spec = link.category === 'character' ? identidadeSpec(link.targetId, link.title) : registroSpec(link.targetId, link.title);
      fatos.push({ k: papel, rotulo: rotuloDoPapel(papel, tipo), valor: <BotaoReferencia spec={spec} onAbrir={onOpenContent}>{link.title}</BotaoReferencia> });
    } else if (texto) fatos.push({ k: papel, rotulo: rotuloDoPapel(papel, tipo), valor: texto });
  }
  // estado vital: o jogador só o recebe se revelado; 'desconhecido' é um valor, não a falta de informação
  const estadoDoNpc = entry.category === 'npc' ? entry.vitalStatus ?? (privado ? 'vivo' as const : undefined) : undefined;
  if (estadoDoNpc) fatos.push({ k: 'vitalStatus', rotulo: ROTULO_PESSOA.vitalStatus, valor: <RotuloVital estado={estadoDoNpc}/> });
  const descricao = deBlocos(entry.description ?? []).trim();
  // no documento, a descrição do objeto vem antes do texto escrito nele
  const doDocumento = entry.category === 'discovery' && ehDocumento(tipoDaDescoberta(entry));
  const apresentacao = doDocumento ? valor('context') : '';
  const longos = campos.filter(f => f.long && f.id !== 'inhabitants' && !(doDocumento && f.id === 'context') && valor(f.id));
  const textoHabitantes = valor('inhabitants');
  const criatura = entry.category === 'monster';
  const membros = entry.category === 'organization' ? links.filter(l => !l.outgoing && (l.kind === 'member' || l.kind === 'leader')) : [];
  // numa Descoberta, a autoria já está nos campos; nos demais registros, as Descobertas têm uma seção própria e recolhida
  // NPCs cujo vínculo principal está ligado a este local ou organização (o servidor só entrega o que o usuário pode ver)
  const companheirosDoServidor = useCompanheirosDoGrupo(), { grupos: vinculosDeNpc } = useGruposDeNpcs(), comerciantes = useComerciantes(!!privado);
  const npcsDoVinculo = ['location', 'organization'].includes(entry.category) ? [...new Set(vinculosDeNpc.filter(g => g.record === entry.id).flatMap(g => g.members))].map(id => items.find(i => i.id === id)).filter((n): n is Conhecimento => !!n).sort((a, b) => a.title.localeCompare(b.title, 'pt-BR')) : [];
  const subordinados = entry.category === 'location' ? links.filter(l => l.kind === 'located' && !l.outgoing && l.category === 'location') : [];
  const ehPessoa = (c: string) => c === 'npc' || c === 'character';
  const outros0 = links.filter(l => !subordinados.includes(l) && !membros.includes(l) && !vagas.some(v => v.links.includes(l)) && (descobertaPropria ? !(l.outgoing && ehPapel(l.kind)) : !ehDescobertaDoVinculo(l)));
  // Personagens do local/organização: vínculo principal dos NPCs + habitantes/naturais/relacionados que são personagens, sem repetir ninguém
  const pessoas: { id: string; title: string; category: string; spec: TabSpec; detalhe: string; selos: ('comerciante' | 'companheiro')[]; oculto: boolean }[] = [];
  if (['location', 'organization'].includes(entry.category)) {
    for (const n of npcsDoVinculo) pessoas.push({ id: n.id, title: n.title, category: n.category, spec: registroSpec(n.id, n.title), detalhe: [n.fields?.occupation?.trim(), n.fields?.race?.trim()].filter(Boolean).join(' · '), selos: comerciantes.has(n.id) ? ['comerciante'] : [], oculto: !n.visible });
    for (const l of outros0.filter(x => ehPessoa(x.category))) if (!pessoas.some(p => p.id === l.targetId)) {
      const i = items.find(x => x.id === l.targetId);
      pessoas.push({ id: l.targetId, title: l.title, category: l.category, spec: l.category === 'character' ? identidadeSpec(l.targetId, l.title) : registroSpec(l.targetId, l.title), detalhe: [i?.fields?.occupation?.trim(), i?.fields?.race?.trim()].filter(Boolean).join(' · '), selos: comerciantes.has(l.targetId) ? ['comerciante'] : [], oculto: l.revealed === false });
    }
    // ficha de personagem em estado NPC (ex.: Sofia): é membro do vínculo mas não tem registro no Compêndio, então vem das linhas da campanha
    for (const id of new Set(vinculosDeNpc.filter(g => g.record === entry.id).flatMap(g => g.members))) {
      if (items.some(i => i.id === id) || pessoas.some(p => p.id === id)) continue;
      const r = rows.find(x => x.id === id);
      if (r) pessoas.push({ id, title: r.title, category: r.category, spec: identidadeSpec(id, r.title), detalhe: r.pc ? [(r.pc as {raca?:string}).raca, (r.pc as {classeNaLista?:string}).classeNaLista ?? r.pc.classe, r.pc.nivel != null ? `nível ${r.pc.nivel}` : null].filter(Boolean).join(' · ') : r.subtitle ?? '', selos: ciclo.companheiroDe(id) ? ['companheiro'] : [], oculto: false });
    }
    pessoas.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  }
  const idsPessoas = new Set(pessoas.map(p => p.id));
  const outros = outros0.filter(l => !idsPessoas.has(l.targetId));
  const TIPOS_RELACIONADOS: [string, string][] = [['organization', 'Organizações'], ['location', 'Locais'], ['npc', 'Personagens'], ['character', 'Personagens'], ['discovery', 'Documentos'], ['item', 'Itens']];
  const gruposRelacionados = [...new Set([...TIPOS_RELACIONADOS.map(t => t[1]), 'Outros'])].map(titulo => ({ titulo, links: outros.filter(l => (TIPOS_RELACIONADOS.find(t => t[0] === l.category)?.[1] ?? 'Outros') === titulo) })).filter(g => g.links.length);
  // O jogador com identificação completa de um item recebe o ID e vê o mesmo componente da definição.
  const carregada = useDefinicao(entry.category, privado || criatura ? undefined : entry.definitionId, entry.systemId);
  // Se a campanha personalizou a definição, vale a ficha liberada pelo servidor, nunca o original do catálogo.
  const definicao = carregada?.kind === 'item' && (!entry.sheet?.length || mesmasSecoes(secoesDaDefinicao(carregada), entry.sheet)) ? carregada : undefined;
  const secoes = criatura ? [] : entry.sheet ?? [];
  const texto = (t: string) => <TextoNarrativo texto={t} rows={rows} onAbrir={onOpenContent}/>;
  // posse: só para objetos; o mestre a vê sempre, o jogador quando o servidor a entrega
  const comPosse = mostrarPosse && descoberta && (privado ? temPosse(entry) && !!objetoDe(entry) : entry.category === 'item' || entry.category === 'discovery');
  // mapas antigos guardaram a figura só como capa: sem imagem própria, a capa é o próprio mapa
  const arquivoDoMapa = tipo === 'Mapa' ? entry.imagePath || entry.coverPath : undefined;
  const mapaSemImagem = tipo === 'Mapa' && !arquivoDoMapa;
  const mostrar = !!(items.some(e => (e.category === 'discovery' || e.category === 'item') && e.id !== entry.id && citaRegistro(e, entry.id)) || fatos.length || descricao || apresentacao || longos.length || textoHabitantes || secoes.length || definicao || links.length || (privado && entry.secret?.trim()) || comPosse || tipo === 'Mapa');
  const visto = entry.category === 'npc' ? apresentarNome(entry.title, apelido || alcunhaDoNpc(entry.fields), exibicaoDoNpc(entry.fields)) : { nome: entry.title, alcunha: apelido && apelido !== entry.title ? apelido : null };
  // só o mestre: registro não publicado esconde tudo; publicado, cada chave não liberada é marcada
  const oculta = (k: string) => !!privado && (!entry.visible || !estaRevelada(entry.revealed ?? [], k));
  const indicador = (escondido: boolean) => <span className="cd-eye" role="img" aria-label={escondido?'Oculto dos jogadores':'Visível aos jogadores'} title={escondido?'Oculto dos jogadores':'Visível aos jogadores'}>{escondido?<EyeOff size={14}/>:<Eye size={14}/>}</span>;
  // indicador discreto por campo; documento tem uma decisão só (liberado ou não), no olho do cabeçalho
  const porCampo = !!privado && !ehRegistroDeDocumento(entry);
  const marca = (k: string) => porCampo ? indicador(oculta(k)) : oculta(k) ? <Oculto/> : null;
  const fatosMarcados = fatos.map(f => {
    const vaga = vagas.find(v => v.campo === f.k);
    const escondido = vaga ? !!privado && (!entry.visible || vaga.links.every(l => l.revealed === false)) : f.rotulo === 'Naturalidade' && !valor(f.k) ? false : oculta(f.k);
    if(porCampo) return {...f, valor:<>{f.valor} {indicador(escondido)}</>};
    return escondido ? { ...f, valor: <>{f.valor} <Oculto/></> } : f;
  });
  return <Carta trilha={trilha ?? nomesRegistro[entry.category]} topo={topo} acoes={acoes} nome={visto.nome}
    alcunha={visto.alcunha} linha={linha || (criatura ? null : entry.category === 'npc' ? null : nomesRegistro[entry.category])}
    formato={entry.category === 'location' ? 'panorama' : entry.category === 'organization' ? 'simbolo' : 'retrato'}
    imagem={capaDoRegistro === null ? undefined : <span className="cd-retrato-marcado"><ImagemRegistro entry={entry} tamanho={128} ampliar/><SeloDoRetrato entry={entry}/></span>}>
    {(mostrar || !!estado) && <>
      {estado}
      {pai && !naPaginaDoLocal && <CaminhoDoLocal key={`${active?.campaign.id}:${active?.role}:${entry.id}:${pai.targetId}`} entry={entry} pai={pai} revisao={items} onAbrir={onOpenContent}/>}
      {entry.category === 'npc'
        ? <CorpoDePessoa pessoa={{ companheiro: entry.fields?.companion === 'sim' || !!companheirosDoServidor?.has(entry.id), fatos: fatosMarcados, secoes: [
            ...(descricao ? [{ k: 'description', rotulo: ROTULO_PESSOA.description, marca: marca('description'), conteudo: texto(descricao) }] : []),
            ...longos.map(f => ({ k: f.id, rotulo: f.label, marca: marca(f.id), conteudo: texto(valor(f.id)) }))] }}/>
        : <FatosCarta fatos={fatosMarcados}/>}
      {comPosse && <Posse id={entry.id} versao={versaoPosse}>{nomes => <p>Em posse de {nomes}</p>}</Posse>}
      {tipo === 'Mapa' && (mapaSemImagem
        ? privado && <p className="muted">Este mapa ainda não tem imagem. Use Editar para adicionar.</p>
        : <section aria-label="Mapa" className="cd-mapa"><h2>Mapa</h2><MapaGrande path={arquivoDoMapa!} titulo={entry.title}/>
            <p className="muted">Toque na imagem para ampliar, arrastar, ajustar à tela ou usar a tela cheia.</p></section>)}
      {apresentacao && <section aria-label="Descrição"><h2>Descrição {marca('context')}</h2>{texto(apresentacao)}</section>}
      {descricao && (entry.category === 'discovery' && ehDocumento(tipo) ? <TextoDoDocumento blocos={entry.description ?? []} onAbrir={onOpenContent}/> : tipo === 'Mapa' ? <section aria-label="Descrição"><h2>Descrição {marca('description')}</h2>{texto(descricao)}</section> : entry.category === 'npc' ? null : texto(descricao))}
      {entry.category !== 'npc' && longos.map(f => !privado && f.id === 'rumor' && entry.category !== 'npc' ? <div key={f.id}>{texto(valor(f.id))}</div> : <section key={f.id}><h2>{f.label} {marca(f.id)}</h2>{texto(valor(f.id))}</section>)}
      {textoHabitantes && <section aria-label="Sobre os habitantes">
        <h2>Habitantes {marca('inhabitants')}</h2>
        {textoHabitantes && texto(textoHabitantes)}
      </section>}
      {definicao
        ? <div className="cd-definition"><DetalheItem item={definicao.item} descricao={definicao.descricao} personalizado={!!definicao.campanha} onOpenContent={onOpenContent} mostrarImagem={false}/></div>
        : secoes.length > 0 && <section aria-label={privado ? 'Propriedades' : 'Informações conhecidas'}><h2>{privado ? 'Propriedades' : 'Informações conhecidas'}</h2><dl className="cd-campos">{secoes.map(s => <div key={s.k}><dt>{s.l} {marca('sheet:' + s.k)}</dt><dd>{s.v}</dd></div>)}</dl></section>}
      {membros.length > 0 && <section className="cd-relations" aria-label="Membros">
        {/* a contagem vem dos vínculos; liderança é o cargo de um membro */}
        <h2>Membros ({new Set(membros.map(l => l.targetId)).size})</h2>
        <ListaVinculos marcarOcultos={privado} links={membros} rows={rows} onOpenContent={onOpenContent}/>
      </section>}
      {pessoas.length > 0 && <section className="cd-relations" aria-label="Personagens">
        <h2>Personagens ({pessoas.length})</h2>
        {/* a mesma linha da lista de Personagens: avatar redondo, nome, Função, selos e oculto apagado */}
        <CartoesCategoria padraoPersonagem enxuto view="lista" listLabel="Personagens" onOpen={onOpenContent} rows={pessoas.map(n => ({ ...(rows.find(r => r.id === n.id) ?? { id: n.id, body: '', category: n.category }), title: rows.find(r => r.id === n.id)?.title ?? n.title, subtitle: n.detalhe, spec: n.spec, ficha: undefined, selos: n.selos, estado: undefined, rodape: undefined, alcunha: rows.find(r => r.id === n.id)?.alcunha, seloManual: { visivel: !(privado && n.oculto), texto: 'Oculto dos jogadores' } }))}/>

      </section>}
      {subordinados.length > 0 && <section className="cd-relations" aria-label="Locais">
        <h2>Locais ({new Set(subordinados.map(l => l.targetId)).size})</h2>
        <CartoesCategoria padraoPersonagem avatarQuadrado enxuto view="lista" listLabel="Locais" onOpen={onOpenContent} rows={[...new Map(subordinados.map(l => [l.targetId, l])).values()].map(l => { const spec = registroSpec(l.targetId, l.title); return { ...(rows.find(r => r.id === l.targetId) ?? { id: l.targetId, body: '', category: l.category }), title: l.title, subtitle: items.find(i => i.id === l.targetId)?.fields?.type?.trim() ?? '', spec, ficha: undefined, selos: undefined, estado: undefined, rodape: undefined, alcunha: undefined, seloManual: { visivel: !(privado && subordinados.filter(x => x.targetId === l.targetId).every(x => x.revealed === false)), texto: 'Oculto dos jogadores' } }; })}/>
      </section>}
      {gruposRelacionados.map(g => <section key={g.titulo} className="cd-relations" aria-label={g.titulo}>
        <h2>{g.titulo} ({new Set(g.links.map(l => l.targetId)).size})</h2>
        <ListaVinculos marcarOcultos={privado} links={g.links} rows={rows} onOpenContent={onOpenContent} semCategoria/>
      </section>)}
      <DescobertasRelacionadas id={entry.id} links={links} items={items} onOpenContent={onOpenContent}/>
      {privado && !!entry.secret?.trim() && <details className="cd-private"><summary><h2>Notas do mestre</h2></summary><TextoNarrativo texto={entry.secret} rows={rows} onAbrir={onOpenContent}/></details>}
    </>}
    {complemento}
  </Carta>;
}
