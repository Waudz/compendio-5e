import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { acaoDeAbas, ehCelular } from "./ui/celular";

export type MenuItem = { label: string; onSelect: () => void; disabled?: boolean; danger?:boolean } | "-";
export type MenuState = { x: number; y: number; items: MenuItem[] };

export function ContextMenu({ menu: pedido, onClose }: { menu: MenuState; onClose: () => void }) {
  const itens = ehCelular() ? pedido.items.filter(i => i === "-" || !acaoDeAbas(i.label)) : pedido.items;
  // sem separadores sobrando depois de retirar as ações de aba
  const menu = { ...pedido, items: itens.filter((i, n) => i !== "-" || (n > 0 && n < itens.length - 1 && itens[n - 1] !== "-")) };
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const away = (e: Event) => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("pointerdown", away, true); window.addEventListener("keydown", esc); window.addEventListener("blur", onClose); window.addEventListener("resize", onClose);
    ref.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    return () => { window.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", esc); window.removeEventListener("blur", onClose); window.removeEventListener("resize", onClose); if (previous?.isConnected && (document.activeElement === document.body || root?.contains(document.activeElement))) previous.focus({ preventScroll: true }); };
  }, [onClose]);
  const keys = (e: ReactKeyboardEvent) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const items = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
      : (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  };
  const x = Math.min(menu.x, window.innerWidth - 250), y = Math.min(menu.y, window.innerHeight - menu.items.length * 34 - 12);
  return <div className="ctx" role="menu" ref={ref} onKeyDown={keys} style={{ left: Math.max(4, x), top: Math.max(4, y) }} onContextMenu={e => e.preventDefault()}>
    {menu.items.map((it, i) => it === "-" ? <hr key={i}/> :
      <button type="button" key={i} role="menuitem" className={it.danger?"danger":undefined} disabled={it.disabled} onClick={() => { onClose(); it.onSelect(); }}>{it.label}</button>)}
  </div>;
}
