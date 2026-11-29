/** Capas das Descobertas: padrão do tipo (o original do aplicativo ou o enviado pela campanha), outra capa padrão escolhida ou imagem
 *  própria. A mesma resolução vale na Descoberta e no inventário. */
import { useRef, useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { avisarConhecimento, useCodexApi } from './conhecimento';
import { useImagensPadrao } from './dadosDaCampanha';
import { imagemDoTipo } from './imagensDescoberta';
import { TIPOS_DESCOBERTA } from './tiposDescoberta';

/** `capa(tipo, escolhida)`: a imagem padrão vigente do tipo mostrado. */
export function useCapaPadrao() {
  const { dados } = useImagensPadrao();
  return (tipo?: string, escolhida?: string): string | null => { const t = escolhida || tipo; return t ? dados[t] ?? imagemDoTipo(t) : null; };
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
  const alterados = Object.keys(imagens.dados).length;
  return <Modal titulo="Imagens padrão" largura={720} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado} acoes={<>
    <button type="button" className="btn-secondary" disabled={!alterados || ocupado} onClick={() => { if (window.confirm('Restaurar as imagens originais de todos os tipos?')) gravar(null, async () => null); }}>Restaurar todas</button>
    <button type="button" className="btn-primary" onClick={onFechar}>Fechar</button></>}>
    <p className="muted">Valem só para esta campanha. Descobertas com imagem própria não mudam.</p>
    {erro && <Aviso erro t={erro}/>}
    {!api?.definirImagemPadrao ? <p className="muted">Disponível depois da atualização 0027 do banco.</p> : <ul className="cd-imagens-padrao">{TIPOS_DESCOBERTA.map(tipo => <li key={tipo}>
      <img src={imagens.dados[tipo] ?? imagemDoTipo(tipo) ?? ''} alt={`Imagem padrão: ${tipo}`}/>
      <strong>{tipo}</strong>
      <span className="row">
        <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Enviar imagem de ${tipo}`} onClick={() => { alvo.current = tipo; arquivo.current?.click(); }}>Enviar</button>
        {imagens.dados[tipo] && <button type="button" className="btn-link" disabled={ocupado} aria-label={`Restaurar imagem de ${tipo}`} onClick={() => gravar(tipo, async () => null)}>Restaurar</button>}
      </span></li>)}</ul>}
    <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Arquivo da imagem padrão" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) gravar(alvo.current, () => reduzir(f)); }}/>
  </Modal>;
}

/** Escolha visual entre as imagens padrão. Vazio = acompanha o padrão do tipo. */
export function SeletorDeCapa({ tipo, escolhida, onEscolher }: { tipo: string; escolhida: string; onEscolher: (t: string) => void }) {
  const capa = useCapaPadrao();
  return <details className="cd-capas"><summary>Imagens padrão</summary>
    <div role="radiogroup" aria-label="Capa padrão da Descoberta">
      <button type="button" role="radio" aria-checked={!escolhida} onClick={() => onEscolher('')}><img src={capa(tipo) ?? ''} alt=""/><span>Do tipo</span></button>
      {TIPOS_DESCOBERTA.filter(t => t !== tipo).map(t => <button key={t} type="button" role="radio" aria-checked={escolhida === t} onClick={() => onEscolher(t)}><img src={capa(t) ?? ''} alt=""/><span>{t}</span></button>)}
    </div>
  </details>;
}
