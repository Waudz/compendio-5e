import {describe,it,expect} from 'vitest';
import {MODELOS_COMERCIAIS,prepararModelo,catalogoDeServicos} from './modelosComerciais';
import {srdItem} from '../catalogue/srd-2014-items';
describe('modelos comerciais',()=>{
 it('todos os modelos referenciam registros existentes, sem IDs mágicos ilimitados',()=>{
  for(const m of MODELOS_COMERCIAIS){const r=prepararModelo(m.id,true,true,true);
   for(const i of r.items){expect(srdItem(i.itemId),`${m.nome}: ${i.itemId}`).toBeDefined();expect(r.unlimited.includes(i.id)).toBe(srdItem(i.itemId)?.raridade==='mundano');}
   expect(new Set(r.items.map(i=>i.itemId)).size).toBe(r.items.length);
  }
 });
 it('duas lojas têm exemplares, preços e serviços independentes',()=>{
  const a=prepararModelo('estalagem',true,true,true),b=prepararModelo('estalagem',true,true,true);
  expect(a.items[0].id).not.toBe(b.items[0].id);expect(a.services[0].id).not.toBe(b.services[0].id);
  a.prices[a.items[0].id].v=999;a.services[0].price={v:999,u:'gp'};
  expect(b.prices[b.items[0].id].v).not.toBe(999);expect(b.services[0].price.v).toBe(7);
 });
 it('importação opcional e estoque limitado não inventam mercadorias ou preços',()=>{
  expect(prepararModelo('estalagem',false,false,true)).toEqual({items:[],prices:{},services:[],unlimited:[]});
  expect(prepararModelo('ferreiro',true,false,false).unlimited).toEqual([]);
  const r=prepararModelo('magicos',true,false,true);expect(r.items.length).toBeLessThan(3);expect(r.unlimited).toEqual([]);
 });
 it('a tabela oficial conserva preços, unidades e referências de consumo',()=>{
  const c=catalogoDeServicos();expect(new Set(c.map(s=>s.id)).size).toBe(c.length);
  expect(c.find(s=>s.id==='acomodacao-aristocratica')).toMatchObject({price:{v:4,u:'gp'},unit:'Diária'});
  expect(c.find(s=>s.id==='refeicao-esqualida')).toMatchObject({price:{v:3,u:'cp'}});
  expect(c.find(s=>s.id==='cerveja-caneca')).toMatchObject({price:{v:4,u:'cp'}});
 });
});
