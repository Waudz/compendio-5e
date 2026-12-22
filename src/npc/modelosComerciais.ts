/** Configurações de criação, nunca aplicadas a comércios existentes. IDs referenciam o catálogo canônico. */
import { srdItem } from '../catalogue/srd-2014-items';
import type { Deposito, Preco } from './Comercio';
import type { ItemDeNpc } from './InventarioNpc';

export type Servico = { id: string; catalogId?: string; name: string; category: string; description?: string; price: Preco; unit: string; image?: string; /** 0080: como o serviço se chama NESTE comerciante (o nome original continua sendo `name`). */ variation?: string };
const padroes = ['esquálida', 'pobre', 'modesta', 'confortável', 'rica', 'aristocrática'];
const ids = ['esqualida', 'pobre', 'modesta', 'confortavel', 'rica', 'aristocratica'];
const acomodacao: Preco[] = [{v:7,u:'cp'},{v:1,u:'sp'},{v:5,u:'sp'},{v:8,u:'sp'},{v:2,u:'gp'},{v:4,u:'gp'}];
const refeicao: Preco[] = [{v:3,u:'cp'},{v:6,u:'cp'},{v:3,u:'sp'},{v:5,u:'sp'},{v:8,u:'sp'},{v:2,u:'gp'}];
export const CONSUMO = ['carne','cerveja-galao','cerveja-caneca','pao','queijo','vinho-comum','vinho-fino'];
/** Correspondência exata de serviços antigos com mercadorias já presentes no catálogo. */
export const ehAlimentoComercial = (id: string) => [...CONSUMO, "refeicao-pobre", "refeicao-modesta", "banquete"].includes(id);
export const alimentoDoServico = (s: Servico) =>
  s.catalogId && ehAlimentoComercial(s.catalogId)
    ? srdItem(s.catalogId)
    : undefined;

/** Consumo usa o ID do alimento físico: não cadastra outra mercadoria. */
export function catalogoDeServicos(): Servico[] {
 return [
  ...padroes.map((p,i)=>({id:`acomodacao-${ids[i]}`,name:`Acomodação ${p}`,category:'Hospedagem',price:acomodacao[i],unit:'Diária'})),
  ...padroes.map((p,i)=>({id:`refeicao-${ids[i]}`,name:`Refeição ${p}`,category:'Refeições',price:refeicao[i],unit:'Diária'})),
  {id:'banquete',name:'Banquete',category:'Refeições',price:{v:10,u:'gp'} as Preco,unit:'Por pessoa'},
  {id:'transporte-carruagem-entre-cidades',name:'Carruagem entre cidades',category:'Transporte',price:{v:3,u:'cp'} as Preco,unit:'Por 1,5 km'},
  {id:'transporte-carruagem-na-cidade',name:'Carruagem dentro da cidade',category:'Transporte',price:{v:1,u:'cp'} as Preco,unit:'Por corrida'},
  {id:'transporte-passagem-de-navio',name:'Passagem de navio',category:'Transporte',price:{v:1,u:'sp'} as Preco,unit:'Por 1,5 km'},
  {id:'mensageiro',name:'Mensageiro',category:'Transporte',price:{v:2,u:'cp'} as Preco,unit:'Por 1,5 km'},
  {id:'pedagio-estrada',name:'Pedágio de estrada ou portão',category:'Transporte',price:{v:1,u:'cp'} as Preco,unit:'Por passagem'},
  {id:'mao-de-obra-especializada',name:'Trabalhador especializado',category:'Mão de obra',price:{v:2,u:'gp'} as Preco,unit:'Diária'},
  {id:'mao-de-obra-comum',name:'Trabalhador sem especialização',category:'Mão de obra',price:{v:2,u:'sp'} as Preco,unit:'Diária'},
  ...CONSUMO.flatMap(id=>{const i=srdItem(id);return i?.custo?[{id,name:i.nome,category:'Consumo imediato',price:{...i.custo} as Preco,unit:'Por unidade'}]:[];}),
 ];
}
type Modelo = { id: string; nome: string; itens: readonly string[]; servicos: readonly string[] };
const comida = ['pao','queijo','carne','cerveja-caneca','cerveja-galao','vinho-comum','vinho-fino'];
const refeicoes = ids.map(id=>`refeicao-${id}`);
export const MODELOS_COMERCIAIS: readonly Modelo[] = [
 {id:'personalizado',nome:'Personalizado (vazio)',itens:[],servicos:[]},
 {id:'estalagem',nome:'Estalagem',itens:comida,servicos:[...ids.map(id=>`acomodacao-${id}`),...refeicoes,'banquete',...CONSUMO]},
 {id:'taberna',nome:'Taberna',itens:comida,servicos:[...refeicoes,'banquete',...CONSUMO]},
 {id:'mercearia',nome:'Mercearia',itens:['pao','queijo','carne','trigo','farinha','sal','rations-1-day','waterskin'],servicos:[]},
 {id:'ferreiro',nome:'Ferreiro',itens:['dagger','handaxe','mace','spear','shortsword','longsword','battleaxe','warhammer','shield','chain-shirt','chain-mail'],servicos:[]},
 {id:'armazem',nome:'Armazém geral',itens:['backpack','bedroll','blanket','rope-hempen-50-feet','torch','tinderbox','waterskin','rations-1-day','crowbar','hammer','piton'],servicos:[]},
 {id:'alquimista',nome:'Alquimista',itens:['acid-vial','alchemists-fire-flask','antitoxin-vial','healers-kit','potion-of-healing'],servicos:[]},
 // Seleção deliberadamente pequena; nada de importar automaticamente o catálogo mágico inteiro.
 {id:'magicos',nome:'Loja de artigos mágicos',itens:['potion-of-healing'],servicos:[]},
 {id:'estabulo',nome:'Estábulo',itens:['mule','pony','horse-riding','bit-and-bridle','saddle-riding','saddlebags','animal-feed-1-day'],servicos:[]},
 {id:'transportadora',nome:'Transportes e mensageiros',itens:[],servicos:['transporte-carruagem-entre-cidades','transporte-carruagem-na-cidade','transporte-passagem-de-navio','mensageiro','pedagio-estrada']},
 {id:'agenciador',nome:'Agência de trabalhadores',itens:[],servicos:['mao-de-obra-especializada','mao-de-obra-comum']},
];
export function prepararModelo(id:string, mercadorias:boolean, servicos:boolean, ilimitado:boolean, unificarConsumo=false) {
 const m=MODELOS_COMERCIAIS.find(m=>m.id===id);if(!m)throw Error('Modelo indisponível.');
 const items:ItemDeNpc[]=[], prices:Record<string,Preco>={}, unlimited:string[]=[];
 if(mercadorias)for(const id of m.itens){const def=srdItem(id);if(!def)throw Error(`Registro do modelo indisponível: ${id}`);
  const i:ItemDeNpc={id:crypto.randomUUID(),itemId:id,quantity:1,equipped:false,origin:'acquired'};items.push(i);
  if(def.custo)prices[i.id]={...def.custo} as Preco;
  if(ilimitado&&def.raridade==='mundano')unlimited.push(i.id);
 }
 const catalogo=catalogoDeServicos();
 return {items,prices,unlimited,services:servicos?m.servicos.filter(id=>!(unificarConsumo&&mercadorias&&m.itens.includes(id)&&ehAlimentoComercial(id))).map(id=>{const s=catalogo.find(s=>s.id===id);if(!s)throw Error(`Serviço indisponível: ${id}`);return {...s,price:{...s.price},catalogId:id,id:crypto.randomUUID()};}):[]};
}
/** Importação explícita e aditiva: nunca troca preços, identidades ou estado dos exemplares existentes. */
export function mesclarModelo(d:Deposito,modelo:ReturnType<typeof prepararModelo>){
 const novos=modelo.items.filter(i=>!d.items.some(a=>a.itemId===i.itemId));
 const servicos=modelo.services.filter(s=>!(d.services??[]).some(a=>(a.catalogId&&a.catalogId===s.catalogId)||a.name.trim().toLocaleLowerCase('pt-BR')===s.name.trim().toLocaleLowerCase('pt-BR')));
 return {items:[...d.items,...novos],prices:{...Object.fromEntries(novos.filter(i=>modelo.prices[i.id]).map(i=>[i.id,modelo.prices[i.id]])),...d.prices},services:[...(d.services??[]),...servicos],unlimited:[...(d.unlimited??[]),...modelo.unlimited.filter(id=>novos.some(i=>i.id===id))]};
}
