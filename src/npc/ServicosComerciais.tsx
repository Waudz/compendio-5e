import {useDenominacoesDaCampanha} from '../RegistrosContext';
import {useState} from 'react';
import {BedDouble,Utensils,Plus,Pencil,Trash2} from 'lucide-react';
import { useEntregaComercial } from './EntregaComercial';
import {catalogoDeServicos,MODELOS_COMERCIAIS,prepararModelo,type Servico} from './modelosComerciais';
import {type Armazenamentos,type Deposito,textoDoPreco} from './Comercio';
import {Modal} from '../ui/Modal';
import {LinhaDeInventario} from '../itens/CartaoDoExemplar';
import {RetratoQuadrado} from '../RetratoCombate';
import {CabecalhoCategoria,FerramentasCategoria} from '../compendio/ComponentesCategoria';
import {SeletorDeImagem} from '../itens/CamposDeItem';
import {type ChaveMoeda} from '../moedas/moedas';
import {PRECO_MAXIMO} from '../itens/Movimentacao';
import {useSelecaoDe,BarraDeSelecao,type Selecao} from '../ui/SelecaoMultipla';
import {Aviso} from '../Diario';

const imagem=(s:Servico)=><RetratoQuadrado src={s.image} icone={s.category==='Hospedagem'?BedDouble:Utensils} tamanho={42}/>;
export function ImportarModeloComercial({armz,d,onFechar}:{armz:Armazenamentos;d:Deposito;onFechar:()=>void}){
 const unificarConsumo=!!useEntregaComercial();
 const [id,setId]=useState('taberna'),[itens,setItens]=useState(true),[servicos,setServicos]=useState(true),[ilimitado,setIlimitado]=useState(true),[ocupado,setOcupado]=useState(false);
 const importar=async()=>{if(ocupado)return;setOcupado(true);try{if(await armz.executar(()=>armz.api!.servicosComerciais!.importar(armz.cid!,d,prepararModelo(id,itens,servicos,ilimitado,unificarConsumo))))onFechar();}finally{setOcupado(false);}};
 return <Modal titulo="Importar modelo comercial" onFechar={onFechar} ocupado={ocupado} acoes={<><button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button><button type="button" className="btn-primary" disabled={ocupado||!armz.servicosV2||(!itens&&!servicos)} onClick={()=>void importar()}>Importar</button></>}>
  <label>Modelo<select value={id} onChange={e=>setId(e.target.value)}>{MODELOS_COMERCIAIS.filter(m=>m.id!=='personalizado').map(m=><option key={m.id} value={m.id}>{m.nome}</option>)}</select></label>
  <label className="mov-pagar"><input type="checkbox" checked={itens} onChange={e=>setItens(e.target.checked)}/>Mercadorias</label><label className="mov-pagar"><input type="checkbox" checked={servicos} onChange={e=>setServicos(e.target.checked)}/>Serviços</label><label className="mov-pagar"><input type="checkbox" checked={ilimitado} onChange={e=>setIlimitado(e.target.checked)}/>Mercadorias mundanas novas com disponibilidade ilimitada</label>
  <p>Itens, moedas, preços personalizados, serviços e vínculos existentes serão preservados. Registros já presentes não serão importados novamente.</p>{!armz.servicosV2&&<p role="status">Importar em comércio existente requer a atualização 0064 do banco.</p>}{armz.erro&&<Aviso erro t={armz.erro}/>}
 </Modal>;
}
/** Catálogo versionado: mesmos IDs usados pelos modelos e pela seleção de serviços. */
export function CatalogoServicos({onAdicionar}:{onAdicionar?:(s:Servico[])=>void}){
 const [busca,setBusca]=useState(''),[categoria,setCategoria]=useState(''),[vista,setVista]=useState<'lista'|'grade'>('lista'),[ordem,setOrdem]=useState('az');
 const todos=catalogoDeServicos();
 const itens=todos.filter(s=>(!categoria||s.category===categoria)&&s.name.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR'))).sort((a,b)=>(ordem==='za'?-1:1)*a.name.localeCompare(b.name,'pt-BR'));
 const sel=useSelecaoDe(itens.map(s=>s.id));
 return <><CabecalhoCategoria title="Serviços"/>
  <FerramentasCategoria query={busca} onQuery={setBusca} view={vista} onView={setVista} order={ordem} onOrder={setOrdem} sortOptions={[{value:'az',label:'Nome: A–Z'},{value:'za',label:'Nome: Z–A'}]}/>
  <label>Categoria<select value={categoria} onChange={e=>setCategoria(e.target.value)}><option value="">Todas</option>{[...new Set(todos.map(s=>s.category))].map(c=><option key={c}>{c}</option>)}</select></label>
  {onAdicionar&&<BarraDeSelecao selecao={sel} acoes={<button type="button" className="btn-primary" disabled={!sel.n} onClick={()=>onAdicionar(todos.filter(s=>sel.marcado(s.id)))}>Adicionar selecionados ({sel.n})</button>}/>}
  <ul className={`ficha-itens ${vista}`}>{itens.map(s=><LinhaDeInventario key={s.id} nome={s.name} imagem={imagem(s)} selecao={onAdicionar&&sel.ativa?{marcado:sel.marcado(s.id),onAlternar:()=>sel.alternar(s.id)}:undefined} controles={onAdicionar&&!sel.ativa?<button type="button" className="btn-secondary" onClick={()=>onAdicionar([s])}>Adicionar</button>:undefined}><p>{s.variation&&<><em>{s.variation}</em> · </>}{s.category} · {s.unit}</p><p>{textoDoPreco(s.price)}</p>{s.description&&<p>{s.description}</p>}</LinhaDeInventario>)}</ul>
  {!itens.length&&<p role="status">Nenhum serviço encontrado.</p>}
 </>;
}

export function ServicosDoComercio({armz,d,aoCobrar,busca="",vista="lista",selecao,categoria}: {categoria?:string;armz:Armazenamentos;d:Deposito;aoCobrar?: (s:Servico)=>void;busca?:string;vista?:'lista'|'grade';selecao?:Selecao}){
 const [adicionando,setAdicionando]=useState(false),[editando,setEditando]=useState<Servico|'novo'>(),[ocupado,setOcupado]=useState(false);
 const servicos=d.services??[],visiveis=servicos.filter(s=>(!categoria||s.category===categoria)&&s.name.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR')));
 const salvar=async(novos:Servico[])=>{if(ocupado)return false;setOcupado(true);try{return await armz.executar(()=>armz.api!.servicosComerciais!.salvar(armz.cid!,d,novos,d.unlimited??[]));}finally{setOcupado(false);}};
 if(!armz.servicos)return <p role="status">Os serviços ainda não estão disponíveis.</p>;
 return <div aria-label="Serviços oferecidos" role="group"><div className="ficha-titulo"><h2>{categoria??'Serviços'}</h2><div className="ficha-barra-itens"><button type="button" className="ficha-botao" aria-label="Adicionar serviços" disabled={ocupado} onClick={()=>setAdicionando(true)}><Plus size={13} aria-hidden="true"/> Adicionar</button><button type="button" className="ficha-botao" onClick={()=>setEditando('novo')}>Criar serviço</button></div></div>
  <ul className={`ficha-itens ${vista}`}>{visiveis.map(s=><LinhaDeInventario key={s.id} nome={s.variation||s.name} imagem={imagem(s)} onAbrir={()=>setEditando(s)} selecao={selecao?.ativa?{marcado:selecao.marcado(s.id),onAlternar:()=>selecao.alternar(s.id)}:undefined} controles={<><button type="button" className="btn-primary" disabled={ocupado||!aoCobrar} onClick={()=>aoCobrar?.(s)}>Cobrar</button><span className="comercio-preco">{textoDoPreco(s.price)}</span></>} acoes={[{rotulo:'Editar serviço',icone:Pencil,acao:()=>setEditando(s)},{rotulo:'Remover serviço',icone:Trash2,perigo:true,acao:()=>void salvar(servicos.filter(x=>x.id!==s.id))}]}><p>{s.variation?`${s.name} · `:''}{s.category} · {s.unit}</p>{s.description&&<p>{s.description}</p>}</LinhaDeInventario>)}</ul>
  {!servicos.length&&<p className="muted" role="status">Nenhum serviço oferecido.</p>}{armz.erro&&<Aviso erro t={armz.erro}/>}
  {adicionando&&<Modal titulo="Adicionar serviços" onFechar={()=>setAdicionando(false)} largura={800} ocupado={ocupado}><CatalogoServicos onAdicionar={async(lista)=>{const novos=lista.filter(s=>!servicos.some(x=>x.catalogId===s.id)).map(s=>({...s,catalogId:s.id,id:crypto.randomUUID()}));if(!novos.length||await salvar([...servicos,...novos]))setAdicionando(false);}}/></Modal>}
  {editando&&<EditarServico s={editando==='novo'?undefined:editando} onFechar={()=>setEditando(undefined)} usadas={[...new Set(servicos.map(x=>x.variation).filter((x):x is string=>!!x))]} onSalvar={async(s)=>{if(await salvar(editando==='novo'?[...servicos,s]:servicos.map(x=>x.id===s.id?s:x)))setEditando(undefined);}}/>}
 </div>;
}
function EditarServico({s,usadas=[],onSalvar,onFechar}:{s?:Servico;usadas?:string[];onSalvar:(s:Servico)=>Promise<void>;onFechar:()=>void}){
 const {lista:moedas,ativas}=useDenominacoesDaCampanha();
 const [r,setR]=useState<Servico>(s??{id:crypto.randomUUID(),name:'',category:'Personalizado',unit:'Por unidade',price:{v:0,u:'gp'}}),[v,setV]=useState(String(s?.price.v??'')),[ocupado,setOcupado]=useState(false);
 const mudar=(p:Partial<Servico>)=>setR({...r,...p}),ok=r.name.trim()&&r.category.trim()&&r.unit.trim()&&v.trim()&&Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=PRECO_MAXIMO;
 return <Modal titulo={s?'Editar serviço':'Criar serviço'} onFechar={onFechar} ocupado={ocupado} acoes={<><button type="button" className="btn-secondary" onClick={onFechar}>Cancelar</button><button type="button" className="btn-primary" disabled={!ok||ocupado||!ativas.includes(r.price.u)} onClick={async()=>{setOcupado(true);try{await onSalvar({...r,name:r.name.trim(),price:{...r.price,v:Number(v)}});}finally{setOcupado(false);}}}>Salvar</button></>}>
  <label>Nome<input value={r.name} maxLength={120} onChange={e=>mudar({name:e.target.value})}/></label><label>Categoria<input value={r.category} maxLength={80} onChange={e=>mudar({category:e.target.value})}/></label>
  <label>Nome neste comerciante (opcional)<input list="servico-variacoes" value={r.variation??''} maxLength={120} placeholder="Ex.: Pato assado" onChange={e=>mudar({variation:e.target.value||undefined})}/><datalist id="servico-variacoes">{usadas.map(u=><option key={u} value={u}/>)}</datalist><small className="muted">Aparece na lista no lugar do nome; o nome original fica embaixo. Pode mudar quando quiser.</small></label>
  <label>Descrição<textarea value={r.description??''} maxLength={8000} onChange={e=>mudar({description:e.target.value})}/></label><label>Unidade de cobrança<input value={r.unit} maxLength={80} onChange={e=>mudar({unit:e.target.value})}/></label>
  <div className="row"><label>Preço<input type="number" min={0} max={PRECO_MAXIMO} value={v} onChange={e=>setV(e.target.value)}/></label><label>Moeda<select value={r.price.u} onChange={e=>mudar({price:{...r.price,u:e.target.value as ChaveMoeda}})}>{!ativas.includes(r.price.u)&&<option value={r.price.u} disabled>Moeda desabilitada</option>}{moedas.map(m=><option key={m.chave} value={m.chave}>{m.sigla}</option>)}</select></label></div>
  <SeletorDeImagem imagem={r.image} lado={240} onChange={image=>mudar({image})}/>
 </Modal>;
}
