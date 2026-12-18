import {flushSync} from 'react-dom';
import {useContext,useEffect,useRef,useSyncExternalStore,type RefObject} from 'react';
import {OrigemAbaContext} from './abrirEmAba';
import {estaVisivel,registrarVoltar} from './voltarInterno';
const retornos=new Map<string,()=>void>(),ouvintes=new Set<()=>void>();let versao=0;
const avisar=()=>{versao++;ouvintes.forEach(f=>f());};
export const retornoLocal=(id:string)=>retornos.get(id);
/** Passos dentro de uma tela (registro aberto num explorador): vêm antes do histórico de páginas da aba, nos dois sentidos. */
export type PassosLocais={voltar?:()=>void;avancar?:()=>void};
const passos=new Map<string,PassosLocais>();
export const passosLocais=(id:string)=>passos.get(id);
export function registrarPassos(id:string,p:PassosLocais){passos.set(id,p);avisar();return()=>{if(passos.get(id)===p){passos.delete(id);avisar();}};}
export const useVersaoRetornoLocal=()=>useSyncExternalStore(f=>{ouvintes.add(f);return()=>{ouvintes.delete(f);};},()=>versao);
/** Detalhe interno mantém os dados montados; o único botão fica no cabeçalho do shell. */
export function useRetornoLocal(fechar:()=>void,raiz:RefObject<HTMLElement>){
 const origem=useContext(OrigemAbaContext),acao=useRef(fechar);acao.current=fechar;
 useEffect(()=>{
  if(!origem)return;
  // Sem entrada extra no histórico do navegador: o gesto "voltar" do sistema dispara popstate, o passo interno é desfeito e a entrada atual é refeita.
  // (Entradas extras ficavam mortas ao sair da tela e podiam ser puladas pelo Chrome, deixando o gesto fechar o PWA.)
  const estado=window.history.state;
  const ui=()=>{acao.current();};
  retornos.set(origem,ui);avisar();
  const remover=registrarVoltar(()=>{
   if(!estaVisivel(raiz.current))return false;
   // A tela já mostra a lista quando a entrada é refeita: o Chrome do Android guarda uma imagem da tela em cada entrada do histórico
   // e a usa na animação do gesto de voltar; sem isto ela guardava o registro que acabou de ser fechado (e o piscava).
   flushSync(()=>{acao.current();});window.history.pushState(estado,'',window.location.href);return true;
  });
  return()=>{remover();if(retornos.get(origem)===ui){retornos.delete(origem);avisar();}};
 },[origem,raiz]);
 return !!origem;
}
