// Abas de página de uma anotação, limpas: só os nomes. Tocar na aba troca de página; tocar na aba já aberta abre o menu dela
// (renomear, mover, excluir); pressionar e arrastar a aba reordena, só na horizontal. O texto de cada página é do editor da anotação.
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import { MenuFlutuante } from "./ui/MenuFlutuante";
import { useFecharMenu } from "./useFecharMenu";
import { MAX_PAGINAS, tituloDaPagina, type Pagina } from "./paginasDaNota";

type Props = { paginas: Pagina[]; ativa: string; onAtiva: (id: string) => void; onRenomear: (id: string, titulo: string) => void; onMover: (de: number, para: number) => void; onAdicionar: () => void; onExcluir: (id: string) => void };
const soHorizontal = ({ transform }: { transform: { x: number; y: number; scaleX: number; scaleY: number } }) => ({ ...transform, y: 0 });

function Aba({ p, i, ativa, props, renomeando, setRenomeando }: { p: Pagina; i: number; ativa: boolean; props: Props; renomeando: boolean; setRenomeando: (b: boolean) => void }) {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id });
  const campo = useRef<HTMLInputElement>(null), gatilho = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement | null>(null);
  const [aberto, setAberto] = useState(false);
  useFecharMenu(aberto, menu, gatilho, () => setAberto(false));
  useEffect(() => { if (renomeando) campo.current?.select(); }, [renomeando]);
  const nome = tituloDaPagina(p, i), ultima = props.paginas.length - 1;
  const itens = [
    { rotulo: "Renomear", icone: Pencil, acao: () => setRenomeando(true) },
    ...(i > 0 ? [{ rotulo: "Mover para a esquerda", icone: ArrowLeft, acao: () => props.onMover(i, i - 1) }] : []),
    ...(i < ultima ? [{ rotulo: "Mover para a direita", icone: ArrowRight, acao: () => props.onMover(i, i + 1) }] : []),
    ...(ultima > 0 ? [{ rotulo: "Excluir página", icone: Trash2, perigo: true, acao: () => props.onExcluir(p.id) }] : []),
  ];
  return <div ref={setNodeRef} role="presentation" className={`nota-aba${ativa ? " ativa" : ""}${isDragging ? " arrastando" : ""}`} style={{ transform: CSS.Translate.toString(transform && { ...transform, y: 0 }), transition }}>
    {renomeando
      ? <input ref={campo} className="nota-aba-campo" aria-label="Nome da página" defaultValue={p.titulo} maxLength={60} placeholder={nome} autoFocus
          onBlur={e => { props.onRenomear(p.id, e.target.value); setRenomeando(false); }}
          onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setRenomeando(false); }}/>
      : <button ref={gatilho} type="button" role="tab" aria-selected={ativa} aria-haspopup={ativa ? "menu" : undefined} aria-expanded={ativa ? aberto : undefined} className="nota-aba-nome" {...listeners}
          onClick={() => { if (ativa) setAberto(a => !a); else props.onAtiva(p.id); }} onDoubleClick={() => { setAberto(false); setRenomeando(true); }}
          title={ativa ? "Toque de novo para renomear, mover ou excluir" : undefined}
          onContextMenu={e => { if (!window.matchMedia?.("(pointer: fine)").matches) return; e.preventDefault(); if (!ativa) props.onAtiva(p.id); setAberto(true); }}>{nome}</button>}
    <MenuFlutuante aberto={aberto && ativa} ancora={{ gatilho }} rotulo={`Ações de ${nome}`} referencia={menu}>
      {itens.map((a, k) => <Fragment key={a.rotulo}>{a.perigo && k > 0 && <hr/>}<button type="button" role="menuitem" className={a.perigo ? "perigo" : ""} onClick={() => { setAberto(false); a.acao(); }}><a.icone size={14} aria-hidden="true"/> {a.rotulo}</button></Fragment>)}
    </MenuFlutuante>
  </div>;
}

export function PaginasDaNota(props: Props) {
  const { paginas, ativa } = props;
  const [renomeando, setRenomeando] = useState<string>();
  // no dedo, só depois de pressionar um instante (o toque curto troca de página e o deslize rola a barra); no mouse, ao arrastar um pouco
  const sensores = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } }));
  const fim = (e: DragEndEvent) => { if (!e.over || e.active.id === e.over.id) return; props.onMover(paginas.findIndex(p => p.id === e.active.id), paginas.findIndex(p => p.id === e.over!.id)); };
  return <div className="nota-paginas" role="tablist" aria-label="Páginas da anotação">
    <DndContext sensors={sensores} collisionDetection={closestCenter} modifiers={[soHorizontal]} onDragEnd={fim}>
      <SortableContext items={paginas.map(p => p.id)} strategy={horizontalListSortingStrategy}>
        {paginas.map((p, i) => <Aba key={p.id} p={p} i={i} ativa={p.id === ativa} props={props} renomeando={renomeando === p.id} setRenomeando={b => setRenomeando(b ? p.id : undefined)}/>)}
      </SortableContext>
    </DndContext>
    {paginas.length < MAX_PAGINAS && <button type="button" className="btn-link nota-aba-nova" onClick={props.onAdicionar}><Plus size={14} aria-hidden="true"/> Página</button>}
  </div>;
}
