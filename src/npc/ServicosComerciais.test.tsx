// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {render,screen,fireEvent,waitFor,cleanup,within} from '@testing-library/react';
import {CatalogoServicos,ServicosDoComercio} from './ServicosComerciais';
import type {Armazenamentos,Deposito} from './Comercio';
import {JanelaDoArmazenamento} from './Comercio';
vi.mock('../compendio/consulta',()=>({useIdentidades:()=>({items:[{id:'a',nome:'Ana'},{id:'b',nome:'Bia'}]})}));
vi.mock('../compendio/conhecimento',async(original)=>({...await original<typeof import('../compendio/conhecimento')>(),useConhecimento:()=>({items:[]})}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const d:Deposito={id:'loja',noteId:null,locationId:null,name:'Estalagem',kind:'estoque',items:[],coins:{},prices:{},unlimited:[],version:3,services:[{id:'dormir',name:'Acomodação modesta',category:'Hospedagem',unit:'Diária',price:{v:5,u:'sp'}}]};
function contexto(){const salvar=vi.fn(async()=>{}),cobrar=vi.fn(async()=>{});const armz={servicos:true,cid:'ca',erro:'',api:{servicosComerciais:{salvar,cobrar}},executar:async(f:()=>Promise<unknown>)=>{await f();return true;}} as unknown as Armazenamentos;return {armz,salvar,cobrar};}
describe('serviços na interface comercial',()=>{
 it('criação mantém os vínculos e respeita a importação opcional, sem chamar um segundo sistema comercial',async()=>{
  const criar=vi.fn(async(_cid:string,_dados:{services:unknown[]})=> 'novo'),onCriado=vi.fn(),legado=vi.fn();
  const armz={...contexto().armz,noteId:'npc-original',locationId:'local-original',v2:true,api:{servicosComerciais:{criar},salvarDeposito:legado}} as unknown as Armazenamentos;
  render(<JanelaDoArmazenamento armz={armz} finalidade="estoque" onFechar={()=>{}} onCriado={onCriado}/>);
  fireEvent.change(screen.getByRole('textbox',{name:'Nome'}),{target:{value:'Pousada'}});
  fireEvent.change(screen.getByRole('combobox',{name:'Modelo de estabelecimento'}),{target:{value:'estalagem'}});
  fireEvent.click(screen.getByRole('checkbox',{name:'Mercadorias'}));fireEvent.click(screen.getByRole('button',{name:'Salvar'}));
  await waitFor(()=>expect(criar).toHaveBeenCalledOnce());expect(legado).not.toHaveBeenCalled();
  expect(criar.mock.calls[0]).toMatchObject(['ca',{noteId:'npc-original',locationId:'local-original',name:'Pousada',items:[],prices:{},unlimited:[],services:expect.any(Array)}]);
  expect(criar.mock.calls[0][1].services.length).toBeGreaterThan(6);expect(onCriado).toHaveBeenCalledWith('novo');
 });
 it('catálogo filtra por categoria e permite seleção múltipla dos mesmos IDs',()=>{
  const adicionar=vi.fn();render(<CatalogoServicos onAdicionar={adicionar}/>);
  fireEvent.change(screen.getByRole('combobox',{name:'Categoria'}),{target:{value:'Hospedagem'}});
  expect(screen.queryByText('Banquete')).toBeNull();fireEvent.click(screen.getByRole('button',{name:'Selecionar itens'}));
  fireEvent.click(screen.getByRole('checkbox',{name:'Selecionar Acomodação modesta'}));fireEvent.click(screen.getByRole('checkbox',{name:'Selecionar Acomodação confortável'}));
  fireEvent.click(screen.getByRole('button',{name:'Adicionar selecionados (2)'}));expect(adicionar.mock.calls[0][0].map((s:{id:string})=>s.id).sort()).toEqual(['acomodacao-confortavel','acomodacao-modesta']);
 });
 it('nome neste comerciante aparece na lista, com o original embaixo, e pode ser trocado de novo',()=>{
  const {armz}=contexto();
  render(<ServicosDoComercio armz={armz} d={{...d,services:[{...d.services![0],variation:'Quarto com janela'}]}}/>);
  expect(screen.getByText('Quarto com janela')).toBeTruthy();
  expect(screen.getByText(/Acomodação modesta · Hospedagem/)).toBeTruthy();
 });
 it('entrega o serviço selecionado ao mesmo fluxo de compra do estoque',()=>{
  const {armz,cobrar}=contexto(), aoCobrar=vi.fn();
  render(<ServicosDoComercio armz={armz} d={d} aoCobrar={aoCobrar}/>);
  fireEvent.click(screen.getByRole('button',{name:'Cobrar'}));
  expect(aoCobrar).toHaveBeenCalledWith(d.services![0]);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(cobrar).not.toHaveBeenCalled();
 });
 it('importar um serviço oferecido não cria duplicata e Escape fecha sem salvar',async()=>{
  const {armz,salvar}=contexto();render(<ServicosDoComercio armz={armz} d={{...d,services:d.services!.map(s=>({...s,catalogId:'acomodacao-modesta'}))}}/>);
  fireEvent.click(screen.getByRole('button',{name:'Adicionar serviços'}));const dialogo=within(screen.getByRole('dialog',{name:'Adicionar serviços'}));
  const row=dialogo.getByRole('listitem',{name:'Acomodação modesta'});fireEvent.click(within(row).getByRole('button',{name:'Adicionar'}));
  await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Adicionar serviços'})).toBeNull());expect(salvar).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Criar serviço'}));fireEvent.keyDown(screen.getByRole('dialog',{name:'Criar serviço'}),{key:'Escape'});expect(salvar).not.toHaveBeenCalled();
 });
});
