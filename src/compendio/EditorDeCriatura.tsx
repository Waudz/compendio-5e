/** Editor único da criatura, por seções. São duas camadas distintas e cada uma salva a sua: a identidade é o registro
 *  narrativo da campanha; estatísticas e habilidades são a versão da definição nesta campanha. O catálogo original e as
 *  criaturas já colocadas em encontros não mudam por aqui. */
import { useEffect, useRef, useState } from 'react';
import { useGestoAbas } from '../ficha/gestoAbas';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { avisarConhecimento, useCodexApi, useConhecimento, type Conhecimento } from './conhecimento';
import type { Definicao } from './definicoes';
import { EditorDefinicao } from './EditorDefinicao';
import { JanelaDeConhecimento } from './GerenciarConhecimento';
import { EditorConhecimento, garantirRegistro } from './RegistrosCampanha';

export type SecaoDaCriatura = 'identidade' | 'estatisticas' | 'habilidades';
const SECOES: [SecaoDaCriatura, string][] = [['identidade', 'Sobre'], ['estatisticas', 'Estatísticas'], ['habilidades', 'Habilidades']];
type Camada = 'identidade' | 'ficha';

export function EditorDeCriatura({ definicao, registro, inicial, onFechar, onFichaSalva }: { definicao: Definicao; /** Registro narrativo da campanha: a criatura do Bestiário ou o NPC dono da ficha. */ registro?: Conhecimento; inicial: SecaoDaCriatura; onFechar: () => void; onFichaSalva?: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), { items } = useConhecimento();
  const [secao, setSecao] = useState<SecaoDaCriatura>(inicial);
  const [mudadas, setMudadas] = useState<Camada[]>([]), [salvas, setSalvas] = useState<Camada[]>([]);
  const visAtual = useRef(false), salvarVis = useRef<() => Promise<void>>(), [criando, setCriando] = useState(false), [erro, setErro] = useState('');
  // na fase de subida: na captura, a marcação re-renderizava antes do campo ler o valor e desfazia a primeira alteração
  const marcar = (camada: Camada) => () => setMudadas(x => (x.includes(camada) ? x : [...x, camada]));
  // salvar uma camada não pode descartar o rascunho da outra: a janela só fecha quando não há mais nada pendente
  const salvou = (camada: Camada) => {
    avisarConhecimento();
    const outra: Camada = camada === 'ficha' ? 'identidade' : 'ficha';
    const visPendente = visAtual.current && !(camada === 'identidade');   // a visibilidade da aba Sobre já foi gravada junto com o formulário
    if ((!mudadas.includes(outra) || salvas.includes(outra)) && !visPendente) return onFechar();
    if (!mudadas.includes(outra) || salvas.includes(outra)) return setSalvas(x => [...x, camada]);   // falta só salvar a visibilidade, logo abaixo
    setSalvas(x => [...x, camada]); setSecao(outra === 'ficha' ? 'estatisticas' : 'identidade');
  };
  const criar = async () => {
    if (!api || !active) return;
    setCriando(true); setErro('');
    try { await garantirRegistro(api, active.campaign.id, items, 'monster', definicao.id); avisarConhecimento(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível criar a identidade.'); }
    finally { setCriando(false); }
  };
  // o texto vem do catálogo: a identidade da campanha nasce sozinha ao abrir (oculta, sem revelar nada aos jogadores)
  const tentouCriar = useRef(false);
  useEffect(() => { if (!registro && api && active && !tentouCriar.current) { tentouCriar.current = true; void criar(); } });   // eslint-disable-line react-hooks/exhaustive-deps
  const naFicha = secao !== 'identidade';
  const gesto = useGestoAbas<SecaoDaCriatura>(SECOES.map(([id]) => id), secao, setSecao);
  const categoria = registro?.category === 'npc' ? 'npc' : 'monster', titulo = categoria === 'npc' ? 'Editar NPC' : 'Editar criatura';
  return <Modal titulo={titulo} rotulo={`Editar ${registro?.title ?? definicao.nome}`} onFechar={onFechar} largura={940} alturaFixa>
    <div className="ficha-subnav abas-padrao abas-fixas" role="tablist" aria-label="Seções da edição">{SECOES.map(([id, rotulo]) => <button key={id} type="button" role="tab" aria-selected={secao === id} className={secao === id ? 'active' : ''} onClick={() => setSecao(id)}>{rotulo}</button>)}</div>
    <div className={"editor-criatura-abas" + (!naFicha && registro && categoria === "monster" ? " com-visibilidade" : "")} {...gesto}>
    <div className="editor-criatura-identidade" hidden={naFicha} onInput={marcar('identidade')} onChange={marcar('identidade')}>
      {salvas.includes('identidade') ? <p role="status" className="muted">Sobre salvo.</p>
        : registro ? <EditorConhecimento embutido entry={registro} category={categoria} antesDeSalvar={categoria === 'monster' ? async () => { await salvarVis.current?.(); } : undefined} onDone={id => (id ? salvou('identidade') : onFechar())}/>
        : <section className="ficha-bloco">{erro ? <button type="button" className="btn-secondary" disabled={criando} onClick={() => void criar()}>Tentar de novo</button> : <p className="muted" role="status">Abrindo…</p>}</section>}
      {erro && <Aviso erro t={erro}/>}
    </div>
    <div hidden={!naFicha} onInput={marcar('ficha')} onChange={marcar('ficha')}>
      {salvas.includes('ficha') ? <p role="status" className="muted">Ficha salva.</p>
        : api?.saveDefinition ? <EditorDefinicao embutido={secao === 'identidade' ? 'oculto' : secao} inicial={definicao} titulo={titulo} onFechar={onFechar} onSalvo={() => { onFichaSalva?.(); salvou('ficha'); }}/>
        : <p className="muted">A ficha só pode ser personalizada em uma campanha com o catálogo disponível.</p>}
    </div>
    {categoria === 'monster' && registro && <div className="editor-criatura-visibilidade"><JanelaDeConhecimento id={registro.id} embutido aba={secao === 'identidade' ? 'sobre' : secao === 'estatisticas' ? 'estatisticas' : 'habilidades'} salvarRef={salvarVis} onAlterado={v => { visAtual.current = v; }} onFechar={onFechar}/></div>}
    </div>
  </Modal>;
}
