/** Apresentação das notificações: painel ancorado ao sino no desktop (sem escurecer a tela) e página inteira no celular.
 *  O conteúdo é o mesmo; a consulta de um acontecimento abre por cima, sem trocar a página nem a aba de origem. */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Backpack, Bell, CheckCheck, Flag, Map as Mapa, ScrollText, Skull, UserRound, X, type LucideIcon } from 'lucide-react';
import { ehCelular } from '../ui/celular';
import { registrarVoltar } from '../voltarInterno';
import { Carregando } from '../ui/Carregando';
import { MenuDeAcoes } from '../ui/MenuDeAcoes';
import type { TabSpec } from '../workspace';
import { AbrirCartaContext, ehConsulta, NaCartaContext } from './ConsultaCarta';
import './carta.css';
import './notificacoes.css';

const Panel = lazy(() => import('../Panel').then(m => ({ default: m.Panel })));

export type Acontecimento = { chave: string; quando: string; titulo: string; texto: string; categoria: string; lida: boolean; abrir: () => void; ler: () => void };
const ICONES: Record<string, LucideIcon> = { monster: Skull, npc: UserRound, character: UserRound, location: Mapa, organization: Flag, discovery: ScrollText, item: Backpack };

const periodo = (iso: string, agora = new Date()) => {
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((dia(agora) - dia(new Date(iso))) / 86400000);
  return dias <= 0 ? 'Hoje' : dias === 1 ? 'Ontem' : dias < 7 ? 'Nesta semana' : 'Anteriores';
};
const horario = (iso: string) => periodo(iso) === 'Hoje' || periodo(iso) === 'Ontem'
  ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : new Date(iso).toLocaleDateString('pt-BR');

export function PainelDeNotificacoes({ ancora, itens, naoLidas, ocupado, erro, onTodas, onFechar }: {
  ancora: RefObject<HTMLButtonElement | null>; itens: Acontecimento[]; naoLidas: number; ocupado: boolean; erro?: string; onTodas: () => void; onFechar: () => void;
}) {
  const celular = ehCelular(), caixa = useRef<HTMLDivElement>(null), [filtro, setFiltro] = useState<'todas' | 'novas'>('todas');
  // no celular o botão voltar do aparelho fecha a página; uma consulta aberta por cima tem a vez antes
  useEffect(() => celular ? registrarVoltar(() => { onFechar(); setTimeout(() => window.history.go(1), 0); return true; }) : undefined, []);
  useEffect(() => {
    caixa.current?.focus();
    if (celular) return;
    const fora = (e: PointerEvent) => { const alvo = e.target as Node; if (!caixa.current?.contains(alvo) && !ancora.current?.contains(alvo)) onFechar(); };
    document.addEventListener('pointerdown', fora, true);
    return () => document.removeEventListener('pointerdown', fora, true);
  }, []);
  const visiveis = filtro === 'novas' ? itens.filter(i => !i.lida) : itens;
  const grupos = ['Hoje', 'Ontem', 'Nesta semana', 'Anteriores'].map(g => [g, visiveis.filter(i => periodo(i.quando) === g)] as const).filter(([, l]) => l.length);
  const r = ancora.current?.getBoundingClientRect();
  const posicao = !celular && r ? { left: Math.min(r.right + 10, window.innerWidth - 396), top: Math.max(8, Math.min(r.top, window.innerHeight - 320)) } : undefined;
  return createPortal(<div ref={caixa} className={celular ? 'cd-notif cd-notif-pagina' : 'cd-notif cd-notif-painel'} style={posicao} role="dialog" aria-label="Notificações" tabIndex={-1}
    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onFechar(); ancora.current?.focus(); } }}>
    <header>
      {celular && <button type="button" className="cd-notif-icone" aria-label="Voltar" onClick={onFechar}><ArrowLeft size={20}/></button>}
      <h2>Notificações</h2>{naoLidas > 0 && <span className="cd-badge">{naoLidas > 99 ? '99+' : naoLidas}</span>}
      {!celular && <button type="button" className="cd-notif-icone" aria-label="Fechar" onClick={onFechar}><X size={16}/></button>}
    </header>
    <div className="cd-notif-ferramentas">
      <div role="group" aria-label="Filtrar notificações">{([['todas', 'Todas'], ['novas', 'Não lidas']] as const).map(([id, nome]) => <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{nome}</button>)}</div>
      {naoLidas > 0 && <button type="button" className="btn-link" disabled={ocupado} onClick={onTodas}><CheckCheck size={15} aria-hidden="true"/> {ocupado ? 'Marcando…' : 'Marcar todas como lidas'}</button>}
    </div>
    <div className="cd-notif-lista">
      {erro && <p role="alert">{erro}</p>}
      {!erro && !visiveis.length && <p className="muted">{filtro === 'novas' && itens.length ? 'Nenhuma notificação não lida.' : 'Nenhuma notificação.'}</p>}
      {grupos.map(([g, lista]) => <section key={g} aria-label={g}><h3>{g}</h3>{lista.map(i => {
        const Icone = ICONES[i.categoria] ?? Bell;
        return <article key={i.chave} className={i.lida ? undefined : 'nova'}>
          <button type="button" className="cd-notice-link" onClick={i.abrir}>
            <span className="cd-notif-figura" aria-hidden="true"><Icone size={18}/></span>
            <span className="cd-notif-texto"><strong>{i.titulo}</strong><small>{i.texto}</small><time dateTime={i.quando}>{horario(i.quando)}</time></span>
            {!i.lida && <span className="cd-notif-ponto"><span className="sr-only">Não lida</span></span>}
          </button>
          {!i.lida && <MenuDeAcoes rotulo={`Ações da notificação ${i.titulo}`} acoes={[{ rotulo: 'Marcar como lida', icone: CheckCheck, acao: i.ler }]}/>}
        </article>;
      })}</section>)}
    </div>
  </div>, document.body);
}

/** Consulta compartilhada sobre qualquer tela: a página de origem continua montada por baixo. */
export function ConsultaSobreposta({ spec, onFechar, onOpenContent }: { spec: TabSpec; onFechar: () => void; /** Navegação explícita (expandir ou ir a uma seção). */ onOpenContent: (s: TabSpec) => void }) {
  const [pilha, setPilha] = useState<TabSpec[]>([spec]), topo = pilha[pilha.length - 1];
  const voltar = () => setPilha(p => p.slice(0, -1));
  const sair = (s: TabSpec) => { onFechar(); onOpenContent(s); };
  const navegar = (s: TabSpec) => { if (ehConsulta(s)) setPilha(p => [...p, s]); else sair(s); };
  useEffect(() => registrarVoltar(() => { onFechar(); setTimeout(() => window.history.go(1), 0); return true; }), []);
  const conteudo: ReactNode = <Suspense fallback={<Carregando/>}><Panel key={`${topo.kind}:${topo.ref}`} kind={topo.kind} entity={topo.ref} onOpen={navegar} onOpenContent={navegar}/></Suspense>;
  return createPortal(<div className="carta-camada cd-consulta-global" onPointerDown={e => { if (e.target === e.currentTarget) onFechar(); }}>
    <div className="carta-janela" role="dialog" aria-label="Consulta do Compêndio" tabIndex={-1} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onFechar(); } }}>
      <NaCartaContext.Provider value={{ fechar: onFechar, expandir: () => sair(topo), voltar: pilha.length > 1 ? voltar : undefined }}>
        <AbrirCartaContext.Provider value={navegar}>{conteudo}</AbrirCartaContext.Provider>
      </NaCartaContext.Provider>
    </div>
  </div>, document.body);
}
