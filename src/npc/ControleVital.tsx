import { RodapeFormulario } from "../ui/RodapeFormulario";
import { confirmarApp } from "../ui/ConfirmarGlobal";
import {useState} from "react";
import {Modal} from "../ui/Modal";
import {MenuDeAcoes,type AcaoDeMenu} from "../ui/MenuDeAcoes";
import {SecaoNarrativa} from "../ui/SecaoNarrativa";
// Estado vital (vivo, morto, desconhecido): pertence à identidade, separado de PV e condições. Ícones neutros com texto.
import { CircleHelp, Heart, Skull,Pencil } from "lucide-react";
import { rotuloVital, useVidas, VITALIDADES, type EstadoVitalidade } from "./estado";

const ICONES = { vivo: Heart, morto: Skull, desconhecido: CircleHelp } as const;
export function RotuloVital({ estado }: { estado: EstadoVitalidade }) {
  const Icone = ICONES[estado];
  return <span className="rotulo-vital"><Icone size={13} aria-hidden="true"/> {rotuloVital(estado)}</span>;
}
/** Janela de troca do estado vital. A ação se chama "Alterar estado": ela não edita a identidade. */
export function JanelaDeEstado({ noteId, atual, onFechar }: { noteId: string; atual?: EstadoVitalidade; onFechar: () => void }) {
  const vidas = useVidas();
  const estado = vidas.mapa.get(noteId)?.estado ?? atual ?? "vivo";
  const [rascunho, setRascunho] = useState<EstadoVitalidade>(estado), [salvando, setSalvando] = useState(false);
  return <Modal titulo="Alterar estado" onFechar={onFechar} ocupado={salvando} acoes={<RodapeFormulario ocupado={salvando} onCancelar={onFechar} onSalvar={async () => {
    if (rascunho === 'morto' && estado !== 'morto' && !(await confirmarApp('Confirmar morte? A ficha, os PV e as condições serão preservados.', { titulo: 'Confirmar morte', acao: 'Confirmar morte', perigo: true }))) return;
    setSalvando(true); const ok = rascunho === estado || await vidas.definir(noteId, rascunho); setSalvando(false); if (ok) onFechar();
  }}/>}>
    <SecaoNarrativa titulo="Estado do personagem"><label>Estado<select value={rascunho} onChange={e => setRascunho(e.target.value as EstadoVitalidade)}>{VITALIDADES.map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label></SecaoNarrativa>
    {vidas.erro && <p role="alert">{vidas.erro}</p>}
  </Modal>;
}
/** Escolha do mestre. Não aparece enquanto o banco não aceita o estado vital. */
export function ControleVital({ noteId, atual, acoes = [] }: { acoes?: AcaoDeMenu[]; noteId: string; /** Quando a página já traz o estado do servidor. */ atual?: EstadoVitalidade }) {
  const vidas = useVidas();
  const [aberto, setAberto] = useState(false);
  if (!vidas.disponivel) return null;
  return <><MenuDeAcoes rotulo="Ações da identidade" acoes={[{ rotulo: 'Alterar estado', icone: Pencil, acao: () => setAberto(true) }, ...acoes]}/>
    {aberto && <JanelaDeEstado noteId={noteId} atual={atual} onFechar={() => setAberto(false)}/>}
  </>;
}
