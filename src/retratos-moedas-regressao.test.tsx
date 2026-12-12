// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
const fonte=vi.hoisted(()=>({items:[] as {category:string;systemId:string;definitionId:string;imagePath:string}[]}));
vi.mock('./compendio/conhecimento',()=>({useConhecimento:()=>fonte}));
vi.mock('./compendio/RegistrosCampanha',()=>({ImagemConhecida:({path}:{path:string})=><img alt="Retrato do registro" src={path}/>}));
vi.mock('./RegistrosContext',()=>({useCapa:()=>null,useFichas:()=>null,useDenominacoesDaCampanha:()=>({ativas:['cp','sp','gp'],lista:[{chave:'cp',sigla:'PC'},{chave:'sp',sigla:'PP'},{chave:'gp',sigla:'PO'}]})}));
import {RetratoDeCriatura} from './RetratoCombate';
import {SeletorDeMoeda} from './itens/Movimentacao';
afterEach(()=>{cleanup();fonte.items=[];});
it('retratos antigos consultam a imagem atual do Bestiário e preservam a prioridade da instância',()=>{
 fonte.items=[{category:'monster',systemId:'dnd5e-2014',definitionId:'ettin',imagePath:'primeira.webp'}];
 const view=render(<RetratoDeCriatura id="ettin" tipoCriatura="Gigante"/>);
 expect(screen.getByAltText('Retrato do registro').getAttribute('src')).toBe('primeira.webp');
 fonte.items[0]={...fonte.items[0],imagePath:'nova.webp'};
 view.rerender(<RetratoDeCriatura id="ettin" tipoCriatura="Gigante"/>);
 expect(screen.getByAltText('Retrato do registro').getAttribute('src')).toBe('nova.webp');
 view.rerender(<RetratoDeCriatura id="ettin" tipoCriatura="Gigante" src="instancia.webp"/>);
 expect(view.container.querySelector('img')?.getAttribute('src')).toBe('instancia.webp');
});
it('seletor monetário compartilhado não oferece PE/PL; referência antiga permanece desabilitada',()=>{
 const mudar=vi.fn();render(<SeletorDeMoeda rotulo="Moeda" valor="ep" onChange={mudar}/>);
 const seletor=screen.getByRole('combobox',{name:'Moeda'}) as HTMLSelectElement;
 expect(Array.from(seletor.options).filter(o=>!o.disabled).map(o=>o.value)).toEqual(['cp','sp','gp']);
 expect(seletor.options[0].disabled).toBe(true);expect(seletor.value).toBe('ep');
 fireEvent.change(seletor,{target:{value:'gp'}});expect(mudar).toHaveBeenCalledWith('gp');
});
