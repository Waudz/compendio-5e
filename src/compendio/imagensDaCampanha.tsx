/** Capas das Descobertas: padrão do tipo (o original do aplicativo ou o enviado pela campanha), outro padrão, capa do item de origem,
 *  imagem própria ou nenhuma. A mesma resolução vale na Descoberta, nas listas e nos inventários, e só usa o que a projeção entregou. */
import { useRef, useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { imagemDoItem } from '../ficha/imagensCatalogo';
import type { Enquadramento } from '../imagem/enquadramento';
import { avisarConhecimento, useCodexApi } from './conhecimento';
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
async function reduzir(arquivo: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(arquivo.type) || !arquivo.size || arquivo.size > 5242880) throw Error('Use JPEG, PNG ou WebP de até 5 MiB.');
  const bitmap = await createImageBitmap(arquivo);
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

export function JanelaDeImagensPadrao({ onFechar }: { onFechar: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), imagens = useImagensPadrao();
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const arquivo = useRef<HTMLInputElement>(null), alvo = useRef('');
  const gravar = (tipo: string | null, imagem: () => Promise<string | null>) => {
    if (!api?.definirImagemPadrao || !active) return;
    setOcupado(true); setErro('');
    void imagem().then(url => api.definirImagemPadrao!(active.campaign.id, tipo, url)).then(
      () => { setOcupado(false); imagens.reler(); avisarConhecimento(); },
      e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); });
  };
  const alterados = Object.keys(imagens.dados).length, todasDesativadas = TIPOS_DESCOBERTA.every(t => imagens.dados[t] === SEM_IMAGEM);
  return <Modal titulo="Imagens padrão" largura={720} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" disabled={!api?.definirImagemPadrao || todasDesativadas || ocupado} onClick={() => { if (window.confirm('Desativar as imagens padrão de todos os tipos?')) gravar(null, async () => SEM_IMAGEM); }}>Desativar todas</button>
    <button type="button" className="btn-secondary" disabled={!alterados || ocupado} onClick={() => { if (window.confirm('Restaurar as imagens originais de todos os tipos?')) gravar(null, async () => null); }}>Restaurar todas</button>
    <button type="button" className="btn-primary" onClick={onFechar}>Fechar</button></>}>
    <p className="muted">Valem só para esta campanha. Descobertas com imagem própria não mudam.</p>
    {erro && <Aviso erro t={erro}/>}
    {!api?.definirImagemPadrao ? <p className="muted">Disponível depois da atualização 0027 do banco.</p> : <ul className="cd-imagens-padrao">{TIPOS_DESCOBERTA.map(tipo => {
      const atual = imagens.dados[tipo], desativada = atual === SEM_IMAGEM;
      return <li key={tipo} aria-label={tipo}>
        {desativada ? <span className="cd-sem-imagem" aria-hidden="true"/> : <img src={atual ?? imagemDoTipo(tipo) ?? ''} alt={`Imagem padrão: ${tipo}`}/>}
        <strong>{tipo}</strong>
        <small>{desativada ? 'Desativada' : atual ? 'Personalizada' : 'Original'}</small>
        <span className="row">
          <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Enviar imagem de ${tipo}`} onClick={() => { alvo.current = tipo; arquivo.current?.click(); }}>Enviar</button>
          {!desativada && <button type="button" className="btn-link" disabled={ocupado} aria-label={`Desativar imagem de ${tipo}`} onClick={() => gravar(tipo, async () => SEM_IMAGEM)}>Desativar</button>}
          {atual && <button type="button" className="btn-link" disabled={ocupado} aria-label={`Restaurar imagem original de ${tipo}`} onClick={() => gravar(tipo, async () => null)}>Restaurar</button>}
        </span></li>;
    })}</ul>}
    <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Arquivo da imagem padrão" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) gravar(alvo.current, () => reduzir(f)); }}/>
  </Modal>;
}

/** Escolha visual da capa. Vazio acompanha o padrão do tipo; `item` usa a imagem do item de origem; 'nenhuma' não mostra imagem.
 *  A imagem personalizada é o envio de arquivo ao lado. */
export function SeletorDeCapa({ tipo, escolhida, doItem, onEscolher }: { tipo: string; /** '', tipo, 'item' ou 'nenhuma'. */ escolhida: string; doItem?: string; onEscolher: (v: string) => void }) {
  const capa = useCapaPadrao();
  const opcao = (valor: string, rotulo: string, url: string | null) => <button key={valor || 'tipo'} type="button" role="radio" aria-checked={escolhida === valor} onClick={() => onEscolher(valor)}>
    {url ? <img src={url} alt=""/> : <i className="cd-sem-imagem" aria-hidden="true"/>}<span>{rotulo}</span></button>;
  return <details className="cd-capas"><summary>Imagens padrão</summary>
    <div role="radiogroup" aria-label="Capa da Descoberta">
      {doItem && opcao('item', 'Do item', imagemDoItem(doItem))}
      {opcao('', 'Do tipo', capa.padrao(tipo))}
      {opcao(SEM_IMAGEM, 'Nenhuma', null)}
      {TIPOS_DESCOBERTA.filter(t => t !== tipo && capa.padrao(t)).map(t => opcao(t, t, capa.padrao(t)))}
    </div>
  </details>;
}
