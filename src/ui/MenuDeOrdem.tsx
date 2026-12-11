import { ArrowUpDown, Check } from "lucide-react";
import { useRef, useState } from "react";
import { useFecharMenu } from "../useFecharMenu";
import { MenuFlutuante } from "./MenuFlutuante";
import "./ui.css";

/** Ordenação compacta: ícone com menu de opções (a mesma em todas as barras de filtros e inventários). */
export function MenuDeOrdem({opcoes,valor,onEscolher}:{opcoes:{value:string;label:string}[];valor:string;onEscolher:(v:string)=>void}){
 const [aberto,setAberto]=useState(false),menu=useRef<HTMLDivElement>(null),gatilho=useRef<HTMLButtonElement>(null);
 useFecharMenu(aberto,menu,gatilho,()=>setAberto(false));
 const atual=opcoes.find(o=>o.value===valor)?.label??opcoes[0]?.label??'';
 return <span className="menu-acoes cd-order-menu"><button ref={gatilho} type="button" className="cd-order-botao" aria-label={`Ordenar: ${atual}`} title={`Ordenar: ${atual}`} aria-haspopup="menu" aria-expanded={aberto} onClick={()=>setAberto(a=>!a)}><ArrowUpDown size={16} aria-hidden="true"/></button>
  <MenuFlutuante aberto={aberto} ancora={{gatilho}} rotulo="Ordenar" referencia={menu}>{opcoes.map(o=><button key={o.value} type="button" role="menuitemradio" aria-checked={o.value===valor} onClick={()=>{setAberto(false);onEscolher(o.value);gatilho.current?.focus();}}><Check size={14} aria-hidden="true" style={{visibility:o.value===valor?'visible':'hidden'}}/> {o.label}</button>)}</MenuFlutuante></span>;
}

