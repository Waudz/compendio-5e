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
 it('cobrança calcula totais individuais/coletivos e envia uma chave idempotente',async()=>{
  const {armz,cobrar}=contexto();render(<ServicosDoComercio armz={armz} d={d}/>);fireEvent.click(screen.getByRole('button',{name:'Cobrar'}));
  const dialogo=screen.getByRole('dialog',{name:'Cobrar Acomodação modesta'}),q=within(dialogo);
  expect(document.activeElement).toBe(dialogo);
  fireEvent.change(q.getByRole('combobox',{name:'Adicionar personagem'}),{target:{value:'a'}});fireEvent.change(q.getByRole('combobox',{name:'Adicionar personagem'}),{target:{value:'b'}});
  fireEvent.change(q.getByRole('spinbutton',{name:'Quantidade de Ana'}),{target:{value:'2'}});
  expect(q.getByText('Ana: 10 PP')).toBeTruthy();expect(q.getByText('Bia: 5 PP')).toBeTruthy();
  fireEvent.click(q.getByRole('button',{name:'Confirmar cobrança — 15 PP'}));await waitFor(()=>expect(cobrar).toHaveBeenCalledOnce());
  expect(cobrar).toHaveBeenCalledWith('ca',d,'dormir',{v:5,u:'sp'},[{character:'a',quantity:2},{character:'b',quantity:1}],expect.stringMatching(/^[a-f0-9-]{36}$/));
 });
 it('importar um serviço oferecido não cria duplicata e Escape fecha sem salvar',async()=>{
  const {armz,salvar}=contexto();render(<ServicosDoComercio armz={armz} d={{...d,services:d.services!.map(s=>({...s,catalogId:'acomodacao-modesta'}))}}/>);
  fireEvent.click(screen.getByRole('button',{name:'Adicionar serviços'}));const dialogo=within(screen.getByRole('dialog',{name:'Adicionar serviços'}));
  const row=dialogo.getByRole('listitem',{name:'Acomodação modesta'});fireEvent.click(within(row).getByRole('button',{name:'Adicionar'}));
  await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Adicionar serviços'})).toBeNull());expect(salvar).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Criar serviço'}));fireEvent.keyDown(screen.getByRole('dialog',{name:'Criar serviço'}),{key:'Escape'});expect(salvar).not.toHaveBeenCalled();
 });
});
