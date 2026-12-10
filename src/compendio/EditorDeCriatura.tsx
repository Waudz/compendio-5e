/** Editor único da criatura, por seções. São duas camadas distintas e cada uma salva a sua: a identidade é o registro
 *  narrativo da campanha; estatísticas e habilidades são a versão da definição nesta campanha. O catálogo original e as
 *  criaturas já colocadas em encontros não mudam por aqui. */
import { useState } from 'react';
import { useCampaigns } from '../CampaignsContext';
import { Aviso } from '../Diario';
import { Modal } from '../ui/Modal';
import { avisarConhecimento, useCodexApi, useConhecimento, type Conhecimento } from './conhecimento';
import type { Definicao } from './definicoes';
import { EditorDefinicao } from './EditorDefinicao';
import { EditorConhecimento, garantirRegistro } from './RegistrosCampanha';

export type SecaoDaCriatura = 'identidade' | 'estatisticas' | 'habilidades';
const SECOES: [SecaoDaCriatura, string][] = [['identidade', 'Identidade'], ['estatisticas', 'Estatísticas'], ['habilidades', 'Habilidades']];
type Camada = 'identidade' | 'ficha';

export function EditorDeCriatura({ definicao, registro, inicial, onFechar }: { definicao: Definicao; registro?: Conhecimento; inicial: SecaoDaCriatura; onFechar: () => void }) {
  const api = useCodexApi(), { active } = useCampaigns(), { items } = useConhecimento();
  const [secao, setSecao] = useState<SecaoDaCriatura>(inicial);
  const [mudadas, setMudadas] = useState<Camada[]>([]), [salvas, setSalvas] = useState<Camada[]>([]);
  const [criando, setCriando] = useState(false), [erro, setErro] = useState('');
  const marcar = (camada: Camada) => () => setMudadas(x => (x.includes(camada) ? x : [...x, camada]));
  // salvar uma camada não pode descartar o rascunho da outra: a janela só fecha quando não há mais nada pendente
  const salvou = (camada: Camada) => {
    avisarConhecimento();
    const outra: Camada = camada === 'ficha' ? 'identidade' : 'ficha';
    if (!mudadas.includes(outra) || salvas.includes(outra)) return onFechar();
    setSalvas(x => [...x, camada]); setSecao(outra === 'ficha' ? 'estatisticas' : 'identidade');
  };
  const criar = async () => {
    if (!api || !active) return;
    setCriando(true); setErro('');
    try { await garantirRegistro(api, active.campaign.id, items, 'monster', definicao.id); avisarConhecimento(); }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível criar a identidade.'); }
    finally { setCriando(false); }
  };
  const naFicha = secao !== 'identidade';
  return <Modal titulo="Editar criatura" rotulo={`Editar ${registro?.title ?? definicao.nome}`} onFechar={onFechar} largura={940} alturaFixa>
    <div className="ficha-subnav abas-padrao" role="tablist" aria-label="Seções da edição">{SECOES.map(([id, rotulo]) => <button key={id} type="button" role="tab" aria-selected={secao === id} className={secao === id ? 'active' : ''} onClick={() => setSecao(id)}>{rotulo}</button>)}</div>
    <div hidden={naFicha} onInputCapture={marcar('identidade')} onChangeCapture={marcar('identidade')}>
      {salvas.includes('identidade') ? <p role="status" className="muted">Identidade salva.</p>
        : registro ? <EditorConhecimento embutido entry={registro} category="monster" onDone={id => (id ? salvou('identidade') : onFechar())}/>
        : <section className="ficha-bloco"><p className="muted">Esta criatura ainda não tem identidade na campanha. Criar não revela nada aos jogadores nem altera o catálogo.</p>
            <button type="button" className="btn-primary" disabled={criando || !api} onClick={() => void criar()}>{criando ? 'Criando…' : 'Criar identidade na campanha'}</button></section>}
      {erro && <Aviso erro t={erro}/>}
    </div>
    <div hidden={!naFicha} onInputCapture={marcar('ficha')} onChangeCapture={marcar('ficha')}>
      {salvas.includes('ficha') ? <p role="status" className="muted">Ficha salva.</p>
        : api?.saveDefinition ? <EditorDefinicao embutido={secao === 'identidade' ? 'oculto' : secao} inicial={definicao} titulo="Editar criatura" onFechar={onFechar} onSalvo={() => salvou('ficha')}/>
        : <p className="muted">A ficha só pode ser personalizada em uma campanha com o catálogo disponível.</p>}
    </div>
  </Modal>;
}
