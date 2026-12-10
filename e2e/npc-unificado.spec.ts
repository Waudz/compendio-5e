// NPC com e sem ficha: a MESMA casca (cabeçalho, navegação, largura) em todas as abas; adicionar a ficha não cria outro registro nem troca a identidade.
import {test,expect,openDemo,navigate,expectNoHorizontalOverflow} from './fixtures';
import type {Page} from '@playwright/test';
const portal=(page:Page,name:string)=>page.locator('.compendio-portal').and(page.getByRole('button',{name:new RegExp('^'+name+' ')}));
const movel=(page:Page)=>(page.viewportSize()?.width??1440)<=700;
async function irParaPersonagens(page:Page){
 await navigate(page,'Compêndio');
 if(await page.locator('.cd-page:not(.cd-home)').filter({visible:true}).count())await page.getByRole('button',{name:movel(page)?'Voltar':'Voltar na aba',exact:true}).click();
 const aba=page.getByRole('group',{name:'Áreas do Compêndio'});if(await aba.isVisible())await aba.getByRole('button',{name:/Campanha/}).click();
 await portal(page,'Personagens').click();
}
/** Posições relativas ao cabeçalho (descontam a barra de rolagem, que só existe quando o conteúdo é mais alto que a tela): distância do canto superior direito e tamanhos. */
const cabecalho=async(page:Page)=>page.evaluate(()=>{
 const raiz=document.querySelector('.ficha-cabecalho')!.getBoundingClientRect();
 const rel=(el:Element|null|undefined)=>{if(!el)return null;const r=el.getBoundingClientRect();return {direita:Math.round(raiz.right-r.right),topo:Math.round(r.top-raiz.top),w:Math.round(r.width),h:Math.round(r.height)};};
 const acoes=document.querySelector('.ficha-identidade .ficha-acoes')!;
 return {editar:rel([...acoes.querySelectorAll('button')].find(b=>/Editar/.test(b.textContent??''))),menu:rel(acoes.querySelector('[aria-label="Mais ações do NPC"]')),retrato:rel(document.querySelector('.ficha-identidade .ficha-retrato')),nome:rel(document.querySelector('.ficha-identidade h1'))};
});
async function trocar(page:Page,nav:string,aba:string){await page.getByRole('navigation',{name:nav}).getByRole('button',{name:aba,exact:true}).click();await expect(page.getByRole('navigation',{name:nav}).getByRole('button',{name:aba,exact:true})).toHaveAttribute('aria-current','true');}

test('NPC sem ficha e com ficha: cabeçalho idêntico em todas as abas; a ficha não cria outro NPC',async({page})=>{
 test.setTimeout(150000);
 await openDemo(page,'mestre');
 await irParaPersonagens(page);
 await page.getByRole('button',{name:'Criar',exact:true}).click();await page.getByRole('menuitem',{name:'Criar NPC',exact:true}).click();
 const form=page.getByRole('dialog',{name:'Novo NPC',exact:true});
 await form.getByRole('textbox',{name:'Nome',exact:true}).fill('Aldric');
 await form.getByRole('textbox',{name:'Alcunha',exact:true}).fill('O Guardião');await form.getByRole('radio',{name:'Nome e alcunha',exact:true}).check();
 await form.getByRole('textbox',{name:'Ocupação',exact:true}).fill('Vigia');
 await form.getByRole('button',{name:'Salvar',exact:true}).click();await expect(form).toBeHidden();
 // sem ficha: mesma casca, sem aba mecânica
 const semFicha='Páginas de Aldric';
 const abasSem=page.getByRole('navigation',{name:semFicha}).getByRole('button');
 await expect(abasSem).toHaveText(['Identidade','Inventário']);
 await expect(page.getByText('O Guardião').first()).toBeVisible();
 const inicial=await cabecalho(page);expect(inicial.editar).not.toBeNull();expect(inicial.menu).not.toBeNull();
 await trocar(page,semFicha,'Inventário');expect(await cabecalho(page)).toEqual(inicial);
 await trocar(page,semFicha,'Identidade');expect(await cabecalho(page)).toEqual(inicial);
 await expectNoHorizontalOverflow(page);
 // adiciona a ficha pelo mesmo menu
 await page.getByRole('button',{name:'Mais ações do NPC',exact:true}).click();await page.getByRole('menuitem',{name:'Adicionar ficha',exact:true}).click();
 const janela=page.getByRole('dialog',{name:'Ficha de Aldric'});
 await janela.getByRole('button',{name:'Modelo do Bestiário',exact:true}).click();
 await janela.getByRole('searchbox',{name:/Nome em português ou inglês|Buscar monstro/}).fill('Guarda');
 await janela.getByRole('button',{name:/^Vincular Guarda/}).first().click();
 await expect(janela).toBeHidden();
 const comFicha='Seções da ficha';
 await expect(page.getByRole('navigation',{name:comFicha}).getByRole('button')).toHaveText(['Ficha','Habilidades','Inventário','Identidade']);
 // a identidade do NPC prevalece: alcunha dele, não o nome da criatura-base
 await expect(page.locator('.ficha-identidade').getByText('O Guardião').first()).toBeVisible();
 await expect(page.locator('.ficha-identidade').getByText('Guard',{exact:true})).toHaveCount(0);
 await trocar(page,comFicha,'Ficha');const base=await cabecalho(page);
 expect(base.editar).toEqual(inicial.editar);   // o Editar e o menu não mudam de lugar ao ganhar a ficha
 expect(base.menu).toEqual(inicial.menu);
 expect(base.retrato).toEqual(inicial.retrato);
 for(const aba of ['Habilidades','Inventário','Identidade']){await trocar(page,comFicha,aba);expect(await cabecalho(page)).toEqual(base);}
 await expectNoHorizontalOverflow(page);
 // um só editor para identidade e ficha, o mesmo do Bestiário
 await trocar(page,comFicha,'Ficha');
 await page.locator('.ficha-identidade').getByRole('button',{name:/Editar/}).click();
 const editor=page.getByRole('dialog',{name:'Editar Aldric',exact:true});
 await expect(editor.getByRole('tab')).toHaveText(['Identidade','Estatísticas','Habilidades']);
 await editor.getByRole('tab',{name:'Estatísticas',exact:true}).click();
 const ca=editor.getByRole('spinbutton',{name:'Classe de Armadura',exact:true});await ca.fill('19');
 await editor.getByRole('button',{name:/^Salvar/}).filter({visible:true}).click();
 await expect(editor).toBeHidden();
 await expect(page.locator('.dnd-indicador').filter({hasText:'CA'}).first()).toContainText('19');
 await expect(page.locator('.ficha-identidade').getByText('O Guardião').first()).toBeVisible();
 // continua sendo UM registro
 await irParaPersonagens(page);
 const filtro=page.getByRole('combobox',{name:'Filtrar registros'});if(await filtro.isVisible())await filtro.selectOption('NPCs');else await page.getByRole('button',{name:'NPCs',exact:true}).click();
 await expect(page.locator('.cd-card-main').filter({hasText:'Aldric'})).toHaveCount(1);
});
