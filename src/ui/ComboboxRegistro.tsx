/** Um só campo para "registro existente ou texto livre": digitar pesquisa; escolher um resultado vincula; o que não existe fica como
 *  texto (nenhum registro é criado); apagar desfaz o vínculo. Nada é gravado aqui: quem salva é o formulário. */
import { ChevronDown, Link2, MapPin, Plus, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { normalizar } from "../catalogue/nucleo/busca";
import "./ui.css";

export type OpcaoDeRegistro = { id: string; title: string; detalhe?: string };

export function ComboboxRegistro({ rotulo, texto, escolhido, opcoes, onEscolher, onTexto, maximo = 120, placeholder = "Pesquisar ou escrever…", grupo = "Registros cadastrados", icone: Icone = MapPin }: {
  rotulo: string;
  /** Texto livre atual (usado quando não há registro escolhido). */
  texto: string;
  escolhido: { id: string; title: string } | null;
  /** Só o que este usuário pode ver e que é compatível com o campo. */
  opcoes: readonly OpcaoDeRegistro[];
  onEscolher: (o: OpcaoDeRegistro) => void;
  /** Digitação ou limpeza: desfaz o vínculo escolhido. */
  onTexto: (t: string) => void;
  maximo?: number; placeholder?: string; grupo?: string; icone?: LucideIcon;
}) {
  const id = useId(), lista = `${id}-lista`;
  const [aberto, setAberto] = useState(false), [ativo, setAtivo] = useState(-1), [digitou, setDigitou] = useState(false);
  const valor = escolhido ? escolhido.title : texto;
  const caixaDaLista = useRef<HTMLDivElement>(null);
  // em formulários longos (e no celular, sob o rodapé fixo) a lista aberta é trazida para a área visível
  useEffect(() => { if (aberto) caixaDaLista.current?.scrollIntoView?.({ block: "nearest" }); }, [aberto, valor]);
  // ao reabrir um campo preenchido, a lista mostra tudo; só a digitação filtra
  const termo = digitou ? normalizar(valor.trim()) : "";
  const achados = opcoes.filter(o => !termo || normalizar(o.title).includes(termo)).slice(0, 30);
  const livre = !escolhido && valor.trim() && !opcoes.some(o => normalizar(o.title) === normalizar(valor.trim())) ? valor.trim() : "";
  const total = achados.length + (livre ? 1 : 0);
  const fechar = () => { setAberto(false); setAtivo(-1); setDigitou(false); };
  const confirmar = (i: number) => {
    if (i >= 0 && i < achados.length) onEscolher(achados[i]);
    else if (livre) onTexto(livre);
    fechar();
  };
  return <div className="combo-registro" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) fechar(); }}>
    <label htmlFor={id}>{rotulo}</label>
    <span className="combo-caixa">
      <input id={id} type="text" role="combobox" aria-label={rotulo} aria-expanded={aberto} aria-controls={lista} aria-autocomplete="list" aria-activedescendant={ativo >= 0 ? `${lista}-${ativo}` : undefined}
        autoComplete="off" maxLength={maximo} placeholder={placeholder} value={valor}
        onChange={e => { setDigitou(true); setAberto(true); setAtivo(-1); onTexto(e.target.value); }}
        onClick={() => setAberto(true)}
        onKeyDown={e => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAberto(true); if (total) setAtivo(a => (a + (e.key === "ArrowDown" ? 1 : -1) + total) % total); }
          else if (e.key === "Enter" && aberto) { e.preventDefault(); if (ativo >= 0) confirmar(ativo); else fechar(); }
          else if (e.key === "Escape" && aberto) { e.preventDefault(); e.stopPropagation(); fechar(); }
        }}/>
      {escolhido && <span className="combo-vinculado" role="img" aria-label="Vinculado a um registro" title="Vinculado a um registro"><Link2 size={14}/></span>}
      <button type="button" className="combo-seta" tabIndex={-1} aria-label={`Mostrar opções de ${rotulo}`} onMouseDown={e => e.preventDefault()} onClick={() => setAberto(a => !a)}><ChevronDown size={16} aria-hidden="true"/></button>
    </span>
    <div ref={caixaDaLista} className="combo-lista" id={lista} role="listbox" aria-label={`${grupo}: ${rotulo}`} hidden={!aberto}>
      {aberto && <>
        <p className="combo-grupo" aria-hidden="true">{achados.length ? grupo : "Nenhum registro compatível"}</p>
        {achados.map((o, i) => <button key={o.id} type="button" tabIndex={-1} id={`${lista}-${i}`} role="option" aria-selected={escolhido?.id === o.id} className={"combo-opcao" + (ativo === i ? " ativa" : "")}
          onMouseDown={e => e.preventDefault()} onClick={() => confirmar(i)}><Icone size={14} aria-hidden="true"/><span>{o.title}{o.detalhe && <small> · {o.detalhe}</small>}</span><Link2 size={13} aria-hidden="true"/></button>)}
        {livre && <button type="button" tabIndex={-1} id={`${lista}-${achados.length}`} role="option" aria-selected={false} className={"combo-opcao combo-livre" + (ativo === achados.length ? " ativa" : "")}
          onMouseDown={e => e.preventDefault()} onClick={() => confirmar(achados.length)}><Plus size={14} aria-hidden="true"/><span>Usar “{livre}” como texto livre</span></button>}
      </>}
    </div>
  </div>;
}
