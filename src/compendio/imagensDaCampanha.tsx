/** Capas das Descobertas: padrão do tipo (o original do aplicativo ou o enviado pela campanha), outro padrão, capa do item de origem,
 *  imagem própria ou nenhuma. A mesma resolução vale na Descoberta, nas listas e nos inventários, e só usa o que a projeção entregou. */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Images, Plus } from 'lucide-react';
import { confirmarApp } from "../ui/ConfirmarGlobal";
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { imagemDoItem } from '../ficha/imagensCatalogo';
import type { Enquadramento } from '../imagem/enquadramento';
import { avisarConhecimento, useCodexApi, type ImagemDaGaleria } from './conhecimento';
import { useImagensPadrao } from './dadosDaCampanha';
import { bytesDaDataUrl, ehDataUrl } from '../imagem/imagensNoStorage';
import { imagemDoTipo, imagemPadrao, SEM_IMAGEM } from './imagensDescoberta';
import { ehDocumento, TIPOS_DESCOBERTA, TIPOS_DOCUMENTO } from './tiposDescoberta';

const nomeNaTela = (t: string) => t === 'Diário encontrado' ? 'Diário' : t;

export type FonteDaCapa = { tipo?: string; coverType?: string; coverItem?: string; coverPath?: string; imagePath?: string; framing?: Enquadramento };
/** `arquivo`: imagem privada da campanha; `padrao`: capa genérica (não se amplia); `nenhuma`: não há o que mostrar. */
export type Capa = { arquivo: string; framing?: Enquadramento } | { padrao: string } | { item: string } | null;

export function resolverCapa(d: FonteDaCapa, escolhidas: Record<string, string>): Capa {
  // num mapa, o arquivo principal é o mapa em si: a capa própria fica em separado
  // (mapa sem imagem própria: a figura guardada como capa é o próprio mapa, não a capa do cartão)
  const propria = d.tipo === 'Mapa' ? (d.imagePath ? d.coverPath : undefined) : d.imagePath;
  if (propria) return { arquivo: propria, framing: d.tipo === 'Mapa' ? undefined : d.framing };
  if (d.coverType === SEM_IMAGEM) return null;
  if (!d.coverType && d.coverItem) { const url = imagemDoItem(d.coverItem); if (url) return { item: url }; }
  const url = imagemPadrao(d.coverType || d.tipo, escolhidas);
  return url ? { padrao: url } : null;
}
/** Capa herdável de um item: só quando o catálogo tem uma imagem própria dele (não a genérica de objeto de Descoberta). */
export const itemComImagem = (id: string | undefined) => (id && !id.startsWith('custom-') && !id.startsWith('unid-') && imagemDoItem(id) ? id : undefined);

/** Enquanto as imagens da campanha não chegam, a capa fica em branco: o desenho original não aparece só para ser trocado. */
const EM_BRANCO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export function useCapaPadrao() {
  const { dados, aguardando } = useImagensPadrao();
  return {
    resolver: (d: FonteDaCapa): Capa => { const c = resolverCapa(d, dados); return aguardando && c && 'padrao' in c ? { padrao: EM_BRANCO } : c; },
    padrao: (tipo?: string) => imagemPadrao(tipo, dados),
  };
}

export const LIMITE_IMAGEM_PADRAO = 400000;
/** Reduz a imagem no próprio aparelho: a configuração da campanha guarda só uma versão pequena. */
export async function reduzir(arquivo: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(arquivo.type) || !arquivo.size || arquivo.size > 5242880) throw Error('Use JPEG, PNG ou WebP de até 5 MiB.');
  const bitmap = await createImageBitmap(arquivo).catch(() => { throw Error('Não foi possível abrir a imagem. O arquivo pode estar corrompido.'); });
  for (const lado of [512, 384, 256]) {
    const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
    const tela = document.createElement('canvas');
    tela.width = Math.max(1, Math.round(bitmap.width * escala)); tela.height = Math.max(1, Math.round(bitmap.height * escala));
    tela.getContext('2d')!.drawImage(bitmap, 0, 0, tela.width, tela.height);
    const url = tela.toDataURL('image/webp', 0.85);
    if (url.length <= LIMITE_IMAGEM_PADRAO) return url;
  }
  throw Error('Não foi possível reduzir a imagem. Tente outra.');
}

export function JanelaDeImagensPadrao(p: { onFechar: () => void; /** Abre já com a galeria deste tipo aberta ("Gerenciar imagens" do registro). */ tipoInicial?: string; /** Aberta de um documento: a foto escolhida vai só para ele. */ onUsar?: (foto: File) => void }) {
  return <ImagensPadrao {...p}/>;
}

/** Imagens padrão dos documentos. Em janela (aberta de um documento) ou dentro das Configurações da campanha (sem `onFechar`). */
export function ImagensPadrao({ onFechar, tipoInicial, onUsar }: { onFechar?: () => void; tipoInicial?: string; onUsar?: (foto: File) => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), imagens = useImagensPadrao(), cid = active?.campaign.id;
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(''), [aberto, setAberto] = useState<string | undefined>(tipoInicial);
  const [galeria, setGaleria] = useState<ImagemDaGaleria[]>([]), [comGaleria, setComGaleria] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null), alvo = useRef('');
  const lerGaleria = () => { if (api?.galeria && cid) void api.galeria(cid).then(setGaleria, () => setErro('Não foi possível ler a galeria.')); };
  useEffect(() => {
    let vivo = true;
    if (!api?.bancoDeGalerias) { setComGaleria(false); return; }
    void api.bancoDeGalerias().then(ok => { if (vivo) { setComGaleria(ok); if (ok) lerGaleria(); } }, () => { if (vivo) setComGaleria(false); });
    return () => { vivo = false; };
  }, [api, cid]);   // eslint-disable-line react-hooks/exhaustive-deps
  const executar = (f: () => Promise<unknown>) => {
    setOcupado(true); setErro('');
    void f().then(() => { setOcupado(false); imagens.reler(); lerGaleria(); avisarConhecimento(); },
      e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); });
  };
  const gravar = (tipo: string | null, imagem: () => Promise<string | null>) => {
    if (!api?.definirImagemPadrao || !active) return;
    executar(() => imagem().then(url => api.definirImagemPadrao!(active.campaign.id, tipo, url)));
  };
  const enviar = (tipo: string, f: File) => {
    if (comGaleria && api?.adicionarAGaleria && cid) executar(async () => {
      const url = await reduzir(f);
      try { await api.adicionarAGaleria!(cid, tipo, f.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Imagem', url, !galeria.some(g => g.tipo === tipo && g.isDefault)); }
      // a galeria do banco ainda não aceita "Bilhete" (migração 0055): a imagem vira o padrão da campanha
      catch (e) { if (tipo !== 'Bilhete' || !api.definirImagemPadrao) throw e; await api.definirImagemPadrao(cid, tipo, url); }
    });
    else gravar(tipo, () => reduzir(f));
  };
  const tipos = tipoInicial && !ehDocumento(tipoInicial) ? TIPOS_DESCOBERTA : TIPOS_DOCUMENTO;
  const alterados = tipos.filter(t => imagens.dados[t]).length, todasDesativadas = tipos.every(t => imagens.dados[t] === SEM_IMAGEM);
  /** Grava o mesmo valor em cada tipo da lista, sem tocar nos que não aparecem nela. */
  const gravarVarios = (alvos: readonly string[], valor: string | null) => {
    if (!api?.definirImagemPadrao || !cid) return;
    executar(async () => { for (const t of alvos) await api.definirImagemPadrao!(cid, t, valor); });
  };
  const acoes = <>{!(comGaleria && aberto) && <>
    <button type="button" className="btn-secondary" disabled={!api?.definirImagemPadrao || todasDesativadas || ocupado} onClick={() => { void confirmarApp('Desativar as imagens padrão de todos os tipos?', { titulo: 'Desativar imagens', acao: 'Desativar', perigo: true }).then(ok => { if (ok) gravarVarios(tipos, SEM_IMAGEM); }); }}>Desativar todas</button>
    <button type="button" className="btn-secondary" disabled={!alterados || ocupado} onClick={() => { void confirmarApp('Restaurar as imagens originais de todos os tipos?', { titulo: 'Restaurar imagens', acao: 'Restaurar' }).then(ok => { if (ok) gravarVarios(tipos.filter(x => imagens.dados[x]), null); }); }}>Restaurar todas</button></>}
    {onFechar && <button type="button" className="btn-primary" onClick={onFechar}>Fechar</button>}</>;
  const corpo = <>
    <p className="muted">{onUsar ? '"Usar neste documento" troca só a imagem dele; "Usar como padrão" vale para todos do mesmo tipo.' : 'Valem só para esta campanha. Documentos com imagem própria não mudam.'}</p>
    {erro && <Aviso erro t={erro}/>}
    {comGaleria && aberto ? (() => {
      const daGaleria = galeria.filter(g => g.tipo === aberto);
      return <div className="cd-galeria-tela">
        <div className="cd-galeria-topo"><button type="button" className="btn-secondary" onClick={() => setAberto(undefined)}><ArrowLeft size={14} aria-hidden="true"/> Todos os tipos</button><h3>{nomeNaTela(aberto)}</h3>
          <button type="button" className="btn-primary" disabled={ocupado} aria-label={`Enviar imagem de ${aberto}`} onClick={() => { alvo.current = aberto; arquivo.current?.click(); }}><Plus size={14} aria-hidden="true"/> Adicionar</button></div>
        <ul className="cd-galeria" aria-label={`Imagens de ${aberto}`}>
          {daGaleria.length === 0 && <li className="muted">Nenhuma imagem na galeria. Use Adicionar.</li>}
          {daGaleria.map(g => <li key={g.id}>
            <img src={g.image} alt={g.name}/>
            <input defaultValue={g.name} maxLength={80} aria-label={`Nome da imagem ${g.name}`} onBlur={e => { const n = e.target.value.trim(); if (n && n !== g.name && cid) executar(() => api!.renomearNaGaleria!(cid, g.id, n)); }}/>
            {onUsar && <button type="button" className="btn-primary" disabled={ocupado} aria-label={`Usar ${g.name} neste documento`} onClick={() => void arquivoDaGaleria(g).then(onUsar, () => setErro('Não foi possível abrir a imagem.'))}>Usar neste documento</button>}
            {g.isDefault ? <small>Padrão do tipo</small> : <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Usar ${g.name} como padrão de ${aberto}`} onClick={() => cid && executar(() => api!.padraoDaGaleria!(cid, aberto, g.id))}>Usar como padrão</button>}
            <button type="button" className="btn-link" disabled={ocupado} aria-label={`Excluir imagem ${g.name}`} onClick={() => { if (!cid) return; void confirmarApp(`Excluir a imagem "${g.name}" da galeria?${g.isDefault ? ' Ela é o padrão: o tipo volta à imagem original.' : ''}`, { titulo: 'Excluir imagem', acao: 'Excluir', perigo: true }).then(ok => { if (ok) executar(() => api!.removerDaGaleria!(cid, g.id)); }); }}>Excluir</button>
          </li>)}
        </ul>
      </div>;
    })() :
    !api?.definirImagemPadrao ? <p className="muted">Disponível depois da atualização 0027 do banco.</p> : <ul className="cd-imagens-padrao">{tipos.map(tipo => {
      const atual = imagens.dados[tipo], desativada = atual === SEM_IMAGEM, doTipo = galeria.filter(g => g.tipo === tipo);
      return <li key={tipo} aria-label={tipo}>
        {desativada ? <span className="cd-capa-vazia" aria-hidden="true"/> : <img src={atual ?? imagemDoTipo(tipo) ?? ''} alt={`Imagem padrão: ${tipo}`}/>}
        <strong>{nomeNaTela(tipo)}</strong>
        <small>{desativada ? 'Desativada' : atual ? 'Personalizada' : 'Original'}{comGaleria ? ` · ${doTipo.length} na galeria` : ''}</small>
        <span className="row">
          {comGaleria && <button type="button" className="btn-secondary" aria-label={`Galeria de ${tipo}`} onClick={() => setAberto(tipo)}>Galeria</button>}
          <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Enviar imagem de ${tipo}`} onClick={() => { alvo.current = tipo; arquivo.current?.click(); }}>{comGaleria ? 'Adicionar' : 'Enviar'}</button>
          {!desativada && <button type="button" className="btn-link" disabled={ocupado} aria-label={`Desativar imagem de ${tipo}`} onClick={() => gravar(tipo, async () => SEM_IMAGEM)}>Desativar</button>}
          {atual && <button type="button" className="btn-link" disabled={ocupado} aria-label={`Restaurar imagem original de ${tipo}`} onClick={() => comGaleria && api.padraoDaGaleria && cid ? executar(() => api.padraoDaGaleria!(cid, tipo, null)) : gravar(tipo, async () => null)}>Restaurar</button>}
        </span>
      </li>;
    })}</ul>}
    <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Arquivo da imagem padrão" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) enviar(alvo.current, f); }}/>
  </>;
  if (onFechar) return <Modal titulo="Imagens padrão" largura={720} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={acoes}>{corpo}</Modal>;
  return <div className="sistema-dnd config-imagens">{corpo}<div className="row config-acoes">{acoes}</div></div>;
}

/** Imagem da galeria como arquivo, para virar a imagem própria do documento: em texto (antiga) ou já no Storage (0068). */
const TIPO_DA_EXTENSAO: Record<string, string> = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
const tipoDaGaleria = (g: ImagemDaGaleria) => ehDataUrl(g.image) ? bytesDaDataUrl(g.image).tipo : TIPO_DA_EXTENSAO[/\.(\w+)$/.exec(g.image)?.[1] ?? ''] ?? 'image/webp';
const nomeDoArquivoDaGaleria = (g: ImagemDaGaleria) => `${g.name}.${tipoDaGaleria(g).split('/')[1]}`;
async function arquivoDaGaleria(g: ImagemDaGaleria): Promise<File> {
  const tipo = tipoDaGaleria(g);
  const corpo = ehDataUrl(g.image) ? bytesDaDataUrl(g.image).bytes as unknown as BlobPart : await (await fetch(g.image)).blob();
  return new File([corpo], nomeDoArquivoDaGaleria(g), { type: tipo });
}

/** Escolha visual da capa, numa janela própria. Vazio acompanha o padrão do tipo; `item` usa a imagem do item de origem; 'nenhuma'
 *  não mostra imagem. Uma foto da galeria vira a imagem própria deste registro. */
export function SeletorDeCapa({ tipo, escolhida, doItem, onEscolher, onImagem, fotoPropria, arquivo }: { tipo: string; /** '', tipo, 'item' ou 'nenhuma'. */ escolhida: string; doItem?: string; onEscolher: (v: string) => void; onImagem?: (arquivo: File) => void; /** O registro usa uma foto só dele: nenhum padrão fica marcado. */ fotoPropria?: boolean; /** Nome do arquivo escolhido agora, para marcar a foto da galeria. */ arquivo?: string }) {
  const capa = useCapaPadrao(), api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [aberto, setAberto] = useState(false), [galeria, setGaleria] = useState<ImagemDaGaleria[]>([]);
  const tipos = ehDocumento(tipo) ? TIPOS_DOCUMENTO : TIPOS_DESCOBERTA;
  useEffect(() => {
    let vivo = true;
    if (!aberto || !cid || !api?.galeria || !api.bancoDeGalerias) return;
    void api.bancoDeGalerias().then(ok => ok ? api.galeria!(cid) : []).then(g => { if (vivo) setGaleria(g); }, () => {});
    return () => { vivo = false; };
  }, [aberto, api, cid]);
  const daGaleria = galeria.filter(g => tipos.includes(g.tipo));
  const grupos = [[`Fotos de ${nomeNaTela(tipo)}`, daGaleria.filter(g => g.tipo === tipo)], ['Outras fotos da galeria', daGaleria.filter(g => g.tipo !== tipo)]] as const;
  const opcao = (valor: string, rotulo: string, url: string | null) => <button key={valor || 'tipo'} type="button" role="radio" aria-checked={!fotoPropria && escolhida === valor} onClick={() => { onEscolher(valor); setAberto(false); }}>
    {url ? <img src={url} alt=""/> : <i className="cd-capa-vazia" aria-hidden="true"/>}<span>{rotulo}</span></button>;
  return <>
    <button type="button" className="btn-secondary cd-capas-abrir" onClick={() => setAberto(true)}><Images size={14} aria-hidden="true"/> Imagens prontas</button>
    {aberto && <Modal titulo="Escolher imagem" largura={640} sistema="sistema-dnd" onFechar={() => setAberto(false)} acoes={<button type="button" className="btn-secondary" onClick={() => setAberto(false)}>Fechar</button>}>
      <div className="cd-capas">
        {fotoPropria && <p className="muted">Este documento usa uma foto própria. Escolha outra abaixo ou volte a um padrão.</p>}
        {onImagem && grupos.map(([titulo, fotos]) => fotos.length > 0 && <section key={titulo}><h3>{titulo}</h3>
          <ul aria-label={titulo}>{fotos.map(g => <li key={g.id}><button type="button" aria-pressed={!!arquivo && nomeDoArquivoDaGaleria(g) === arquivo} onClick={() => { void arquivoDaGaleria(g).then(f => { onImagem(f); setAberto(false); }, () => {}); }}>
            <img src={g.image} alt=""/><span>{g.name}</span></button></li>)}</ul></section>)}
        <h3>Padrão de cada tipo</h3>
        <div role="radiogroup" aria-label="Capa da Descoberta">
          {doItem && opcao('item', 'Do item', imagemDoItem(doItem))}
          {opcao('', 'Do tipo', capa.padrao(tipo))}
          {opcao(SEM_IMAGEM, 'Nenhuma', null)}
          {tipos.filter(t => t !== tipo && capa.padrao(t)).map(t => opcao(t, nomeNaTela(t), capa.padrao(t)))}
        </div>
      </div>
    </Modal>}
  </>;
}
