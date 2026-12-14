import { MOEDAS, type ChaveMoeda, type Carteira } from "../moedas/moedas";
export type Parcela = { id: string; cobre: number };
export function valorEmCobre(precos: readonly {v:number;u:ChaveMoeda}[]): number {
  return precos.reduce((s,p)=>s+p.v*MOEDAS.find(m=>m.chave===p.u)!.valorEmCobre,0);
}
export function dividirPagamento(total:number, ids:readonly string[], ativas:readonly ChaveMoeda[]): Parcela[] {
  const unidade = MOEDAS.find(m=>ativas.includes(m.chave))?.valorEmCobre;
  if (!unidade || !Number.isSafeInteger(total) || total<0 || total%unidade || !ids.length || new Set(ids).size!==ids.length) throw new Error("Divisão de pagamento inválida.");
  const n=total/unidade, base=Math.floor(n/ids.length), resto=n%ids.length;
  return ids.map((id,i)=>({id,cobre:(base+(i<resto?1:0))*unidade}));
}
export function validarPagamento(total:number, parcelas:readonly Parcela[], carteiras:Readonly<Record<string,Carteira>>, ativas:readonly ChaveMoeda[]): boolean {
  const unidade=MOEDAS.find(m=>ativas.includes(m.chave))?.valorEmCobre;
  return !!unidade && Number.isSafeInteger(total) && total>=0 && parcelas.length>0 && new Set(parcelas.map(p=>p.id)).size===parcelas.length &&
    parcelas.reduce((s,p)=>s+p.cobre,0)===total && parcelas.every(p=>Number.isSafeInteger(p.cobre)&&p.cobre>=0&&p.cobre%unidade===0&&!!carteiras[p.id]&&p.cobre<=MOEDAS.reduce((s,m)=>s+(ativas.includes(m.chave)?(carteiras[p.id]?.[m.chave]??0)*m.valorEmCobre:0),0));
}
