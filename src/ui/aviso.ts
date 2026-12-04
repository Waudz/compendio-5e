/** Aviso discreto de sucesso: aparece, é anunciado e some sozinho, sem pedir confirmação. */
import './ui.css';

export function avisarSucesso(texto: string): void {
  if (typeof document === 'undefined') return;
  let area = document.querySelector<HTMLElement>('.aviso-flutuante');
  if (!area) { area = document.createElement('div'); area.className = 'aviso-flutuante'; area.setAttribute('role', 'status'); document.body.appendChild(area); }
  area.textContent = texto;
  area.hidden = false;
  const alvo = area;
  window.clearTimeout(Number(alvo.dataset.tempo));
  alvo.dataset.tempo = String(window.setTimeout(() => { alvo.hidden = true; alvo.textContent = ''; }, 4000));
}
