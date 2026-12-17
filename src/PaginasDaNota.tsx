// Abas de página de uma anotação: trocar, renomear, reordenar pela alça e acrescentar. O texto de cada página é do editor da anotação.
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, horizontalListSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MenuDeAcoes } from "./ui/MenuDeAcoes";
import { MAX_PAGINAS, tituloDaPagina, type Pagina } from "./paginasDaNota";

type Props = { paginas: Pagina[]; ativa: string; onAtiva: (id: string) => void; onRenomear: (id: string, titulo: string) => void; onMover: (de: number, para: number) => void; onAdicionar: () => void; onExcluir: (id: string) => void };

function Aba({ p, i, ativa, props, renomeando, setRenomeando }: { p: Pagina; i: number; ativa: boolean; props: Props; renomeando: boolean; setRenomeando: (b: boolean) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id });
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => { if (renomeando) campo.current?.select(); }, [renomeando]);
  const nome = tituloDaPagina(p, i);
  return <div ref={setNodeRef} role="presentation" className={`nota-aba${ativa ? " ativa" : ""}${isDragging ? " arrastando" : ""}`} style={{ transform: CSS.Translate.toString(transform), transition }}>
    <button type="button" className="nota-aba-alca" aria-label={`Mover ${nome}`} {...attributes} {...listeners}><GripVertical size={14} aria-hidden="true"/></button>
    {renomeando
      ? <input ref={campo} className="nota-aba-campo" aria-label="Nome da página" defaultValue={p.titulo} maxLength={60} placeholder={nome} autoFocus
          onBlur={e => { props.onRenomear(p.id, e.target.value); setRenomeando(false); }}
          onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setRenomeando(false); }}/>
      : <button type="button" role="tab" aria-selected={ativa} className="nota-aba-nome" onClick={() => props.onAtiva(p.id)} onDoubleClick={() => setRenomeando(true)}>{nome}</button>}
    {ativa && !renomeando && <MenuDeAcoes rotulo={`Ações de ${nome}`} acoes={[
      { rotulo: "Renomear", icone: Pencil, acao: () => setRenomeando(true) },
      ...(i > 0 ? [{ rotulo: "Mover para a esquerda", icone: ArrowLeft, acao: () => props.onMover(i, i - 1) }] : []),
      ...(i < props.paginas.length - 1 ? [{ rotulo: "Mover para a direita", icone: ArrowRight, acao: () => props.onMover(i, i + 1) }] : []),
      ...(props.paginas.length > 1 ? [{ rotulo: "Excluir página", icone: Trash2, perigo: true, separa: true, acao: () => props.onExcluir(p.id) }] : []),
    ]}/>}
  </div>;
}

export function PaginasDaNota(props: Props) {
  const { paginas, ativa } = props;
  const [renomeando, setRenomeando] = useState<string>();
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const fim = (e: DragEndEvent) => { if (!e.over || e.active.id === e.over.id) return; props.onMover(paginas.findIndex(p => p.id === e.active.id), paginas.findIndex(p => p.id === e.over!.id)); };
  return <div className="nota-paginas" role="tablist" aria-label="Páginas da anotação">
    <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={fim}>
      <SortableContext items={paginas.map(p => p.id)} strategy={horizontalListSortingStrategy}>
        {paginas.map((p, i) => <Aba key={p.id} p={p} i={i} ativa={p.id === ativa} props={props} renomeando={renomeando === p.id} setRenomeando={b => setRenomeando(b ? p.id : undefined)}/>)}
      </SortableContext>
    </DndContext>
    {paginas.length < MAX_PAGINAS && <button type="button" className="btn-link nota-aba-nova" onClick={props.onAdicionar}><Plus size={14} aria-hidden="true"/> Página</button>}
  </div>;
}
