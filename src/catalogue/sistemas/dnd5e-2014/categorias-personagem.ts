/** Categorias de regras do SRD 2014, compartilhando a fonte versionada do criador. */
import type { CategoriaDef } from '../../nucleo/tipos';
import { textoEditorial } from '../../editorial';
import dados from '../../../criador/data/character-2014.json';
import '../../../criador/dominios-extra';
import '../../../criador/subclasses-extra';
import { label2014 } from '../../../criador/regras-2014';

type Classe = (typeof dados.classes)[number];
type Subclasse = (typeof dados.subclasses)[number];
type Raca = (typeof dados.races)[number];
const nomes: Record<string,string> = {
 barbarian:'Bárbaro',bard:'Bardo',cleric:'Clérigo',druid:'Druida',fighter:'Guerreiro',monk:'Monge',paladin:'Paladino',ranger:'Patrulheiro',rogue:'Ladino',sorcerer:'Feiticeiro',warlock:'Bruxo',wizard:'Mago',
 berserker:'Berserker',lore:'Colégio do Conhecimento',life:'Domínio da Vida',tempest:'Domínio da Tempestade',knowledge:'Domínio do Conhecimento',light:'Domínio da Luz',nature:'Domínio da Natureza',trickery:'Domínio da Enganação',war:'Domínio da Guerra',land:'Círculo da Terra',champion:'Campeão','open-hand':'Caminho da Mão Aberta',devotion:'Juramento de Devoção',hunter:'Caçador',thief:'Ladrão',draconic:'Linhagem Dracônica',fiend:'O Corruptor',evocation:'Escola de Evocação',
 dwarf:'Anão',elf:'Elfo',halfling:'Halfling',human:'Humano',dragonborn:'Draconato',gnome:'Gnomo','half-elf':'Meio-elfo','half-orc':'Meio-orc',tiefling:'Tiefling'
};
const slug = (id:string) => id.split('/').pop() ?? id;
// quem não está na lista acima (raças e subclasses fora do SRD) usa o mesmo nome do criador e da ficha
const nome = (id:string) => nomes[slug(id)] ?? label2014(id.includes('/') ? id : slug(id));
const ordenacao = <T,>(nomeDe:(x:T)=>string) => [{id:'nome',rotulo:'Nome',comparar:(a:T,b:T)=>nomeDe(a).localeCompare(nomeDe(b),'pt-BR')}];
const nomeClasse = (c:Classe) => nome(c.id);
export const categoriaClasses:CategoriaDef<Classe> = {
 id:'classes',rotulo:'Classes',rotuloItem:'Classe',
 carregar:async()=>dados.classes,dadosEmMemoria:()=>dados.classes,
 idDe:c=>c.id,nomeDe:nomeClasse,nomesAlternativos:c=>[slug(c.id)],
 subtituloDe:()=>"",
 resumoDe:c=>textoEditorial("classes",c.id)??"",
 corpoDe:c=>c.data.levels.flatMap(n=>n.features.map(id=>dados.features.find(f=>f.id===id)?.nome??slug(id))).join(' '),
 filtros:[],ordenacoes:ordenacao(nomeClasse)
};
const nomeSubclasse=(s:Subclasse)=>nome(s.id);
export const categoriaSubclasses:CategoriaDef<Subclasse> = {
 id:'subclasses',rotulo:'Subclasses',rotuloItem:'Subclasse',
 carregar:async()=>dados.subclasses,dadosEmMemoria:()=>dados.subclasses,
 idDe:s=>s.id,nomeDe:nomeSubclasse,nomesAlternativos:s=>[slug(s.id)],
 subtituloDe:()=>"",resumoDe:s=>textoEditorial("classes",s.id)??s.descricao,
 corpoDe:s=>textoEditorial("classes",s.id)??s.descricao,
 filtros:[{id:'classe',rotulo:'Classe',tipo:'selecao',opcoes:dados.classes.map(c=>({valor:c.id,rotulo:nomeClasse(c)})),extrair:s=>s.parent}],
 ordenacoes:ordenacao(nomeSubclasse)
};
const nomeRaca=(r:Raca)=>nome(r.index);
export const categoriaRacas:CategoriaDef<Raca> = {
 id:'racas',rotulo:'Raças',rotuloItem:'Raça',
 carregar:async()=>dados.races,dadosEmMemoria:()=>dados.races,
 idDe:r=>r.index,nomeDe:nomeRaca,nomesAlternativos:r=>[r.name],
 subtituloDe:()=>"",
 resumoDe:r=>textoEditorial("racas",r.index)??"",
 corpoDe:r=>r.traits.map(t=>t.name).join(' '),
 filtros:[],ordenacoes:ordenacao(nomeRaca)
};
