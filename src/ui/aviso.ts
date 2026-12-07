/** Avisos temporários do app: flutuam sobre a tela (nunca deslocam o layout), são anunciados e somem sozinhos. Não são as notificações
 *  persistentes da campanha, e estados permanentes do personagem ficam nos próprios componentes. */
import './ui.css';

function mostrar(texto: string, erro: boolean): void {
  if (typeof document === 'undefined') return;
  let area = document.querySelector<HTMLElement>('.aviso-flutuante');
  if (!area) { area = document.createElement('div'); area.className = 'aviso-flutuante'; document.body.appendChild(area); }
  area.setAttribute('role', erro ? 'alert' : 'status');
  area.classList.toggle('erro', erro);
  area.textContent = texto;
  area.hidden = false;
  const alvo = area;
  window.clearTimeout(Number(alvo.dataset.tempo));
  // textos longos (resumo de descanso) ficam mais tempo
  alvo.dataset.tempo = String(window.setTimeout(() => { alvo.hidden = true; alvo.textContent = ''; }, Math.min(10000, Math.max(erro ? 6000 : 4000, texto.length * 60))));
}
/** Confirmação de uma operação concluída. */
export const avisarSucesso = (texto: string): void => mostrar(texto, false);
/** Operação recusada ou consequência que pede atenção. */
export const avisarAtencao = (texto: string): void => mostrar(texto, true);
