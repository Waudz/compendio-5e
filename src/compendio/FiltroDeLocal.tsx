/** Filtro de Personagens por local: vale qualquer vínculo com o local ou com o que fica dentro dele (distritos, estabelecimentos,
 *  propriedades). Usa só os vínculos que o servidor entrega a quem pergunta, então relação secreta não aparece para o jogador. */
import { useEffect, useMemo, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { useCampaigns } from '../CampaignsContext';
import { Modal } from '../ui/Modal';
import { normalizar } from '../catalogue/nucleo/busca';
import { EVENTO_CODEX, useCodexApi, type CodexLink } from './conhecimento';
import { usePais } from './LocaisExplorador';
import { nomeDaRelacao, RELACOES } from './relacoes';
import type { LinhaCompendio } from './consulta';

export type LocalEscolhido = { id: string; nome: string };

/** Para cada personagem ligado ao local, por que ele apareceu. Nulo enquanto os vínculos são lidos. */
export function useLigadosAoLocal(local: string | undefined, locais: LinhaCompendio[]): ReadonlyMap<string, string[]> | null {
  const api = useCodexApi(), cid = useCampaigns().active?.campaign.id;
  const nomes = JSON.stringify(locais.map(l => [l.id, l.title]));
  const chave = `${cid}:${local}:${nomes}`;
  const [lido, setLido] = useState<{ chave: string; api: unknown; mapa: Map<string, string[]> }>();
  const [revisao, setRevisao] = useState(0);
  useEffect(() => {
    const atualizar = () => setRevisao(n => n + 1);
    window.addEventListener(EVENTO_CODEX, atualizar);
    return () => window.removeEventListener(EVENTO_CODEX, atualizar);
  }, []);
  useEffect(() => {
    if (!api || !cid || !local) return;
    const titulos = new Map(JSON.parse(nomes) as [string, string][]);
    let vivo = true;
    void (async () => {
      const mapa = new Map<string, string[]>(), vistos = new Set<string>([local]);
      let fila = [local];
      while (vivo && fila.length) {
        const lote = fila.splice(0, 8);
        await Promise.all(lote.map(async id => {
          const links = await api.links(cid, id).catch(() => [] as CodexLink[]);
          for (const l of links) {
            if (l.category === 'location') {
              // o que fica dentro deste local; um local oculto de quem lê não é percorrido
              if (l.kind === 'located' && !l.outgoing && titulos.has(l.targetId) && !vistos.has(l.targetId)) { vistos.add(l.targetId); fila = [...fila, l.targetId]; }
            } else if (l.category === 'npc' || l.category === 'character') {
              // lido do lado do personagem: "Reside em", e não "Habitante"
              const lado = l.outgoing ? null : RELACOES.find(r => r.kind === l.kind);
              const motivo = `${lado?.a ?? nomeDaRelacao(l.kind, l.relation)}: ${titulos.get(id) ?? ''}`, atuais = mapa.get(l.targetId) ?? [];
              if (!atuais.includes(motivo)) mapa.set(l.targetId, [...atuais, motivo]);
            }
          }
        }));
      }
      if (vivo) setLido({ chave, api, mapa });
    })();
    return () => { vivo = false; };
  }, [api, cid, local, nomes, chave, revisao]);
  return lido?.chave === chave && lido.api === api ? lido.mapa : null;
}

function JanelaDeLocais({ locais, valor, onEscolher, onFechar }: { locais: LinhaCompendio[]; valor: LocalEscolhido | null; onEscolher: (v: LocalEscolhido | null) => void; onFechar: () => void }) {
  const cid = useCampaigns().active?.campaign.id, pais = usePais(cid, locais), [busca, setBusca] = useState('');
  const arvore = useMemo(() => {
    const ordenados = [...locais].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
    const filhos = new Map<string, LinhaCompendio[]>();
    for (const l of ordenados) { const pai = pais?.get(l.id) ?? ''; filhos.set(pai, [...(filhos.get(pai) ?? []), l]); }
    const linhas: { l: LinhaCompendio; nivel: number }[] = [];
    const andar = (pai: string, nivel: number) => { for (const l of filhos.get(pai) ?? []) { linhas.push({ l, nivel }); andar(l.id, nivel + 1); } };
    andar('', 0);
    return linhas;
  }, [locais, pais]);
  const termo = normalizar(busca.trim());
  const visiveis = termo ? arvore.filter(x => normalizar(x.l.title).includes(termo)) : arvore;
  return <Modal titulo="Filtrar por local" largura={460} sistema="sistema-dnd" onFechar={onFechar} acoes={<button type="button" className="btn-secondary" onClick={onFechar}>Fechar</button>}>
    <input type="search" className="cd-local-busca" aria-label="Buscar local" placeholder="Buscar local…" value={busca} onChange={e => setBusca(e.target.value)}/>
    <p className="muted">Inclui o que fica dentro do local escolhido.</p>
    <ul className="cd-local-lista" aria-label="Locais">
      <li><button type="button" aria-pressed={!valor} onClick={() => onEscolher(null)}>Todos os locais</button></li>
      {visiveis.map(({ l, nivel }) => <li key={l.id}><button type="button" aria-pressed={valor?.id === l.id} style={{ paddingLeft: 10 + (termo ? 0 : nivel * 18) }} onClick={() => onEscolher({ id: l.id, nome: l.title })}>{l.title}</button></li>)}
      {!visiveis.length && <li className="muted">{locais.length ? 'Nenhum local com esse nome.' : 'Nenhum local disponível.'}</li>}
    </ul>
  </Modal>;
}

export function FiltroDeLocal({ locais, valor, onEscolher }: { locais: LinhaCompendio[]; valor: LocalEscolhido | null; onEscolher: (v: LocalEscolhido | null) => void }) {
  const [aberto, setAberto] = useState(false);
  return <span className="cd-filtro-local">
    <button type="button" className={'btn-secondary' + (valor ? ' ativo' : '')} aria-label={`Filtrar por local: ${valor?.nome ?? 'todos'}`} onClick={() => setAberto(true)}><MapPin size={14} aria-hidden="true"/><span>{valor?.nome ?? 'Local'}</span></button>
    {valor && <button type="button" className="btn-secondary" aria-label="Limpar filtro de local" title="Limpar filtro de local" onClick={() => onEscolher(null)}><X size={14} aria-hidden="true"/></button>}
    {aberto && <JanelaDeLocais locais={locais} valor={valor} onFechar={() => setAberto(false)} onEscolher={v => { onEscolher(v); setAberto(false); }}/>}
  </span>;
}
