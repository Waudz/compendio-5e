/** Galeria de imagens de um item do catálogo na campanha (0035): várias imagens nomeadas, uma padrão. Reaproveita a galeria dos
 *  documentos (mesma tabela, mesmas funções de nome e exclusão, mesmo redimensionamento). Com `onEscolher`, a mesma janela também
 *  define a aparência de UM exemplar, sem alterar o item do catálogo. Só o mestre abre. */
import { useEffect, useRef, useState } from 'react';
import { Aviso } from '../Diario';
import { useCampaigns } from '../CampaignsContext';
import { useCodexApi, type ImagemDaGaleria } from '../compendio/conhecimento';
import { reduzir } from '../compendio/imagensDaCampanha';
import { Modal } from '../ui/Modal';
import { reiniciarImagensDeItens } from './imagensDeItens';

/** `true` quando o banco já tem a galeria por item (0035) e o usuário é mestre. */
export function useGaleriaDeItens() {
  const api = useCodexApi(), [ok, setOk] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (!api?.bancoDeGaleriasDeItens || !api.galeria || !api.adicionarImagemDeItem) { setOk(false); return; }
    void api.bancoDeGaleriasDeItens().then(v => { if (vivo) setOk(v); }, () => { if (vivo) setOk(false); });
    return () => { vivo = false; };
  }, [api]);
  return ok;
}

export function JanelaDeImagensDoItem({ itemId, nome, escolhida, onEscolher, onFechar }: {
  itemId: string; nome: string;
  /** Imagem que o exemplar usa agora (só no modo de escolha). */ escolhida?: string;
  /** `undefined` volta ao padrão do item. Presente = modo de escolha da aparência do exemplar. */ onEscolher?: (imageId: string | undefined) => void;
  onFechar: () => void;
}) {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const [lista, setLista] = useState<ImagemDaGaleria[]>([]), [ocupado, setOcupado] = useState(false), [erro, setErro] = useState(''), arquivo = useRef<HTMLInputElement>(null);
  const ler = () => { if (api?.galeria && cid) void api.galeria(cid).then(l => setLista(l.filter(g => g.itemId === itemId)), () => setErro('Não foi possível ler a galeria.')); };
  useEffect(ler, [api, cid, itemId]);   // eslint-disable-line react-hooks/exhaustive-deps
  const executar = <T,>(f: () => Promise<T>, depois?: (r: T) => void) => {
    setOcupado(true); setErro('');
    void f().then(r => { setOcupado(false); reiniciarImagensDeItens(); ler(); depois?.(r); }, e => { setOcupado(false); setErro(e instanceof Error ? e.message : 'Não foi possível salvar.'); });
  };
  const enviar = (f: File) => {
    if (!api?.adicionarImagemDeItem || !cid) return;
    executar(async () => api.adicionarImagemDeItem!(cid, itemId, f.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Imagem', await reduzir(f), lista.length === 0), id => { if (onEscolher) onEscolher(id); });
  };
  return <Modal titulo={onEscolher ? `Aparência de ${nome}` : `Imagens de ${nome}`} largura={640} sistema="sistema-dnd" onFechar={onFechar} ocupado={ocupado}
    acoes={<><button type="button" className="btn-secondary" disabled={ocupado} onClick={() => arquivo.current?.click()}>Adicionar imagem</button><button type="button" className="btn-primary" onClick={onFechar}>Fechar</button></>}>
    <p className="muted">{onEscolher ? 'Vale só para este exemplar; o item do catálogo não muda. ' : ''}A galeria vale só para esta campanha. A imagem original do catálogo é preservada.</p>
    {erro && <Aviso erro t={erro}/>}
    {onEscolher && <p><button type="button" className="btn-secondary" disabled={ocupado || !escolhida} onClick={() => onEscolher(undefined)}>Usar a imagem padrão do item</button></p>}
    <ul className="cd-galeria" aria-label={`Imagens de ${nome}`}>
      {lista.length === 0 && <li className="muted">Nenhuma imagem na galeria. Use Adicionar imagem.</li>}
      {lista.map(g => <li key={g.id}>
        <img src={g.image} alt={g.name}/>
        <input defaultValue={g.name} maxLength={80} aria-label={`Nome da imagem ${g.name}`} onBlur={e => { const n = e.target.value.trim(); if (n && n !== g.name && cid) executar(() => api!.renomearNaGaleria!(cid, g.id, n)); }}/>
        {onEscolher && (escolhida === g.id ? <small>Em uso</small> : <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Usar ${g.name} neste exemplar`} onClick={() => onEscolher(g.id)}>Usar neste exemplar</button>)}
        {g.isDefault ? <small>Padrão do item</small> : <button type="button" className="btn-secondary" disabled={ocupado} aria-label={`Usar ${g.name} como padrão do item`} onClick={() => cid && executar(() => api!.padraoDeItem!(cid, itemId, g.id))}>Usar como padrão</button>}
        <button type="button" className="btn-link" disabled={ocupado} aria-label={`Excluir imagem ${g.name}`} onClick={() => { if (cid && window.confirm(`Excluir a imagem "${g.name}" da galeria?${g.isDefault ? ' Ela é o padrão: o item volta à imagem original.' : ''} Exemplares que a usam voltam à imagem padrão.`)) executar(() => api!.removerDaGaleria!(cid, g.id)); }}>Excluir</button>
      </li>)}
    </ul>
    <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="Arquivo da imagem do item" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) enviar(f); }}/>
  </Modal>;
}

/** Escolha da imagem do exemplar na entrega (e na distribuição de loot). Só aparece quando o banco tem as galerias (0035). */
export function EscolherImagemDoExemplar({ galeria, nome, valor, onChange }: { galeria: string; nome: string; valor?: string; onChange: (imageId: string | undefined) => void }) {
  const ok = useGaleriaDeItens(), [aberto, setAberto] = useState(false);
  if (!ok) return null;
  return <div className="entrega-secao">
    <button type="button" className="btn-secondary" onClick={() => setAberto(true)}>{valor ? 'Trocar a imagem deste exemplar' : 'Escolher a imagem deste exemplar'}</button>
    {valor && <button type="button" className="btn-link" onClick={() => onChange(undefined)}>Usar a imagem padrão</button>}
    {aberto && <JanelaDeImagensDoItem itemId={galeria} nome={nome} escolhida={valor} onEscolher={id => { onChange(id); if (id) setAberto(false); }} onFechar={() => setAberto(false)}/>}
  </div>;
}
