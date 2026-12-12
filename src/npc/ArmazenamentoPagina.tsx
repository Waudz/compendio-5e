import {useContext} from 'react';
import {VoltarPaginaContext} from '../voltarPagina';
import {useCampaigns} from '../CampaignsContext';
import {FichaDoDeposito,useArmazenamentos} from './Comercio';
import {ListaDeRecipientes} from '../RecipientesDoEncontro';
import {useEscopo} from '../CombateCompartilhado';
import {useLojaEncontros} from '../Encontros';
import {useNuvem} from '../nuvem';
import {normalizarLoot} from '../estadoEncontro';
export function ArmazenamentoPagina({id}:{id:string}){
 const voltar=useContext(VoltarPaginaContext),{active}=useCampaigns(),armz=useArmazenamentos({});
 if(active?.role!=='mestre')return <p>Sem permissão para consultar este recipiente.</p>;
 const d=armz.lista.find(d=>d.id===id);
 if(!d)return <p role="status">{armz.erro||(!armz.rev?'Carregando recipiente…':'Recipiente indisponível ou excluído.')}</p>;
 return <FichaDoDeposito emPagina armz={armz} d={d} onFechar={()=>voltar?.()}/>;
}
export function RecipientePreparadoPagina({id}:{id:string}){
 const voltar=useContext(VoltarPaginaContext),escopo=useEscopo(),nuvem=useNuvem(),loja=useLojaEncontros(escopo.userId,escopo.campaignId,escopo.podeGerenciar,nuvem);
 const pos=id.indexOf('__'),encId=id.slice(0,pos),recipienteId=id.slice(pos+2),enc=loja.estado.status==='pronto'?loja.estado.valor.find(e=>e.id===encId):undefined;
 if(!escopo.podeGerenciar)return <p>Sem permissão.</p>;
 if(!enc)return <p role="status">Encontro indisponível.</p>;
 return <ListaDeRecipientes enc={enc} emPagina consultaId={recipienteId} aoVoltar={()=>voltar?.()} criando={false} onCriado={()=>{}} coleta={loja.coleta} salvar={n=>loja.aplicar(l=>l.map(e=>e.id===n.id?normalizarLoot(n,e):e))}/>;
}
