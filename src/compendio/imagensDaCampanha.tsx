/** Capas das Descobertas: padrão do tipo (o original do aplicativo ou o enviado pela campanha), outro padrão, capa do item de origem,
 *  imagem própria ou nenhuma. A mesma resolução vale na Descoberta, nas listas e nos inventários, e só usa o que a projeção entregou. */
import { useEffect, useRef, useState } from 'react';
import { confirmarApp } from "../ui/ConfirmarGlobal";
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { imagemDoItem } from '../ficha/imagensCatalogo';
import type { Enquadramento } from '../imagem/enquadramento';
import { avisarConhecimento, useCodexApi, type ImagemDaGaleria } from './conhecimento';
import { useImagensPadrao } from './dadosDaCampanha';
import { imagemDoTipo, imagemPadrao, SEM_IMAGEM } from './imagensDescoberta';
import { TIPOS_DESCOBERTA } from './tiposDescoberta';

export type FonteDaCapa = { tipo?: string; coverType?: string; coverItem?: string; coverPath?: string; imagePath?: string; framing?: Enquadramento };
/** `arquivo`: imagem privada da campanha; `padrao`: capa genérica (não se amplia); `nenhuma`: não há o que mostrar. */
export type Capa = { arquivo: string; framing?: Enquadramento } | { padrao: string } | { item: string } | null;

export function resolverCapa(d: FonteDaCapa, escolhidas: Record<string, string>): Capa {
  // num mapa, o arquivo principal é o mapa em si: a capa própria fica em separado
  const propria = d.tipo === 'Mapa' ? d.coverPath : d.imagePath;
  if (propria) return { arquivo: propria, framing: d.tipo === 'Mapa' ? undefined : d.framing };
  if (d.coverType === SEM_IMAGEM) return null;
  if (!d.coverType && d.coverItem) { const url = imagemDoItem(d.coverItem); if (url) return { item: url }; }
  const url = imagemPadrao(d.coverType || d.tipo, escolhidas);
  return url ? { padrao: url } : null;
}
/** Capa herdável de um item: só quando o catálogo tem uma imagem própria dele (não a genérica de objeto de Descoberta). */
export const itemComImagem = (id: string | undefined) => (id && !id.startsWith('custom-') && !id.startsWith('unid-') && imagemDoItem(id) ? id : undefined);

export function useCapaPadrao() {
  const { dados } = useImagensPadrao();
  return {
    resolver: (d: FonteDaCapa) => resolverCapa(d, dados),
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

export function JanelaDeImagensPadrao({ onFechar, tipoInicial }: { onFechar: () => void; /** Abre já com a galeria deste tipo aberta ("Gerenciar imagens" do registro). */ tipoInicial?: string }) {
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
    if (comGaleria && api?.adicionarAGaleria && cid) executar(async () => { const url = await reduzir(f); await api.adicionarAGaleria!(cid, tipo, f.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Imagem', url, !galeria.some(g => g.tipo === tipo && g.isDefault)); });
    else gravar(tipo, () => reduzir(f));
  };
  const alterados = Object.keys(imagens.dados).length, todasDesativadas = TIPOS_DESCOBERTA.every(t => imagens.dados[t] === SEM_IMAGEM);
  return <Modal titulo="Imagens padrão" largura={720} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" disabled={!api?.definirImagemPadrao || todasDesativadas || ocupado} onClick={() => { void confirmarApp('Desativar as imagens padrão de todos os tipos?', { titulo: 'Desativar imagens', acao: 'Desativar', perigo: true }).then(ok => { if (ok) gravar(null, async () => SEM_IMAGEM); }); }}>Desativar todas</button>
    <button type="button" className="btn-secondary" disabled={!alterados || ocupado} onClick={() => { void confirmarApp('Restaurar as imagens originais de todos os tipos?', { titulo: 'Restaurar imagens', acao: 'Restaurar' }).then(ok => { if (ok) gravar(null, async () => null); }); }}>Restaurar todas</button>
    <button type="button" className="btn-primary" onClick={onFechar}>Fechar</button></>}>
    <p className="muted">Valem só para esta campanha. Descobertas com imagem própria não mudam.</p>
    {erro && <Aviso erro t={erro}/>}
    {!api?.definirImagemPadrao ? <p className="muted">Disponível depois da atualização 0027 do banco.</p> : <ul className="cd-imagens-padrao">{TIPOS_DESCOBERTA.map(tipo => {
      const atual = imagens.dados[tipo], desativada = atual === SEM_IMAGEM, doTipo = galeria.filter(g => g.tipo === tipo);
      return <li key={tipo} aria-label={tipo}>
        {desativada ? <span className="cd-capa-vazia" aria-hidden="true"/> : <img src={atual ?? imagemDoTipo(tipo) ?? ''} alt={`Imagem padrão: ${tipo}`}/>}
        <strong>{tipo}</strong>
        <small>{desativada ? 'Desativada' : atual ? 'Personalizada' : 'Original'}{comGaleria ? ` · ${doTipo.length} na galeria` : ''}</small>
        <span className="row">
          {comGaleria && <button type="button" className="btn-secondary" aria-expanded={aberto === tipo} aria-label={`Galeria de ${tipo}`} onClick={() => setAberto(aberto === tipo ? undefined : tipo)}>Galeria</button>}
          <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Enviar imagem de ${tipo}`} onClick={() => { alvo.current = tipo; arquivo.current?.click(); }}>{comGaleria ? 'Adicionar' : 'Enviar'}</button>
          {!desativada && <button type="button" className="btn-link" disabled={ocupado} aria-label={`Desativar imagem de ${tipo}`} onClick={() => gravar(tipo, async () => SEM_IMAGEM)}>Desativar</button>}
          {atual && <button type="button" className="btn-link" disabled={ocupado} aria-label={`Restaurar imagem original de ${tipo}`} onClick={() => comGaleria && api.padraoDaGaleria && cid ? executar(() => api.padraoDaGaleria!(cid, tipo, null)) : gravar(tipo, async () => null)}>Restaurar</button>}
        </span>
        {comGaleria && aberto === tipo && <ul className="cd-galeria" aria-label={`Imagens de ${tipo}`}>
          {doTipo.length === 0 && <li className="muted">Nenhuma imagem na galeria. Use Adicionar.</li>}
          {doTipo.map(g => <li key={g.id}>
            <img src={g.image} alt={g.name}/>
            <input defaultValue={g.name} maxLength={80} aria-label={`Nome da imagem ${g.name}`} onBlur={e => { const n = e.target.value.trim(); if (n && n !== g.name && cid) executar(() => api!.renomearNaGaleria!(cid, g.id, n)); }}/>
            {g.isDefault ? <small>Padrão</small> : <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Usar ${g.name} como padrão de ${tipo}`} onClick={() => cid && executar(() => api!.padraoDaGaleria!(cid, tipo, g.id))}>Usar como padrão</button>}
            <button type="button" className="btn-link" disabled={ocupado} aria-label={`Excluir imagem ${g.name}`} onClick={() => { if (!cid) return; void confirmarApp(`Excluir a imagem "${g.name}" da galeria?${g.isDefault ? ' Ela é o padrão: o tipo volta à imagem original.' : ''}`, { titulo: 'Excluir imagem', acao: 'Excluir', perigo: true }).then(ok => { if (ok) executar(() => api!.removerDaGaleria!(cid, g.id)); }); }}>Excluir</button>
          </li>)}
        </ul>}
      </li>;
    })}</ul>}
    <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Arquivo da imagem padrão" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) enviar(alvo.current, f); }}/>
  </Modal>;
}

/** Escolha visual da capa. Vazio acompanha o padrão do tipo; `item` usa a imagem do item de origem; 'nenhuma' não mostra imagem.
 *  A imagem personalizada é o envio de arquivo ao lado. */
export function SeletorDeCapa({ tipo, escolhida, doItem, onEscolher }: { tipo: string; /** '', tipo, 'item' ou 'nenhuma'. */ escolhida: string; doItem?: string; onEscolher: (v: string) => void }) {
  const capa = useCapaPadrao();
  const opcao = (valor: string, rotulo: string, url: string | null) => <button key={valor || 'tipo'} type="button" role="radio" aria-checked={escolhida === valor} onClick={() => onEscolher(valor)}>
    {url ? <img src={url} alt=""/> : <i className="cd-capa-vazia" aria-hidden="true"/>}<span>{rotulo}</span></button>;
  return <details className="cd-capas"><summary>Imagens padrão</summary>
    <div role="radiogroup" aria-label="Capa da Descoberta">
      {doItem && opcao('item', 'Do item', imagemDoItem(doItem))}
      {opcao('', 'Do tipo', capa.padrao(tipo))}
      {opcao(SEM_IMAGEM, 'Nenhuma', null)}
      {TIPOS_DESCOBERTA.filter(t => t !== tipo && capa.padrao(t)).map(t => opcao(t, t, capa.padrao(t)))}
    </div>
  </details>;
}
