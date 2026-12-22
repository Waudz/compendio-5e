// Comércios e recipientes: independentes de NPC e de local, o mesmo estoque pelos dois lados, menus sem corte e persistência após recarregar.
import {test,expect,openDemo,navigate,expectNoHorizontalOverflow} from './fixtures';
import type {Page,Locator} from '@playwright/test';
const portal=(page:Page,name:string)=>page.locator('.compendio-portal').and(page.getByRole('button',{name:new RegExp('^'+name+' ')}));
const movel=(page:Page)=>(page.viewportSize()?.width??1440)<=700;
async function campanha(page:Page){await navigate(page,'Compêndio');if(await page.locator('.cd-page:not(.cd-home)').filter({visible:true}).count())await page.getByRole('button',{name:movel(page)?'Voltar':'Voltar na aba',exact:true}).dispatchEvent('click');const aba=page.getByRole('group',{name:'Áreas do Compêndio'}).getByRole('button',{name:'Campanha',exact:true});if(await aba.count())await aba.click();}
async function criarRegistro(page:Page,categoria:'Personagens'|'Locais',titulo:string,tipo='Estabelecimento',pai?:string){
 await campanha(page);await portal(page,categoria).click();
 if(categoria==='Personagens'){await page.getByRole('button',{name:'Criar',exact:true}).click();await page.getByRole('menuitem',{name:'Criar NPC',exact:true}).click();}
 else await page.getByRole('button',{name:'Criar local',exact:true}).click();
 const form=page.getByRole('dialog',{name:categoria==='Personagens'?'Novo NPC':'Novo registro',exact:true});
 await form.getByRole('textbox',{name:'Nome',exact:true}).fill(titulo);
 if(categoria==='Locais')await form.getByRole('combobox', { name: /^Tipo de local/ }).selectOption(tipo);
 if(pai){
  await form.getByRole('combobox',{name:'Local superior',exact:true}).fill(pai);
  await form.getByRole('option',{name:new RegExp('^'+pai)}).click();
 }
 const g=form.getByRole('group',{name:'Descrição compartilhada',exact:true});if(await g.count())await g.getByRole('textbox').fill('Descrição de '+titulo);
 await form.getByRole('button',{name:'Salvar',exact:true}).click();await expect(form).toBeHidden();
}
async function abrirRegistro(page:Page,categoria:'Personagens'|'Locais',titulo:string){
 await campanha(page);await portal(page,categoria).click();
 if(categoria==='Personagens'){const filtro=page.getByRole('combobox',{name:'Filtrar registros'});const npcs=page.getByRole('button',{name:'NPCs',exact:true});if(await filtro.isVisible())await filtro.selectOption('NPCs');else if(await npcs.isVisible())await npcs.click();}
 if(categoria==='Locais'){const todos=page.getByRole('button',{name:'Todos os locais',exact:true});if(await todos.isVisible())await todos.click();}
 await page.locator('.cd-card-main').filter({hasText:titulo}).click();
}
/** Abre a aba Inventário da página do registro (local ou NPC). */
async function abrirInventario(page:Page,nome:string){
 const abas=page.getByRole('tablist',{name:'Seções de '+nome,exact:true});
 const secao=page.getByRole('button',{name:'Expandir Inventário e comércio'});
 if(await secao.count())await secao.click();
 else if(await abas.count())await abas.getByRole('tab',{name:'Inventário',exact:true}).click();
 else await page.getByRole('navigation',{name:/Páginas de/}).getByRole('button',{name:'Inventário',exact:true}).click();
}
/** Um comércio ou recipiente da lista de estoques (seção recolhível pelo nome). */
const secao=(onde:Locator,nome:string)=>onde.locator('details.arm-sec').filter({has:onde.page().locator('summary > span',{hasText:new RegExp('^'+nome+'$')})});
/** Um recipiente aberto como página na aba principal. */
const paginaDoRecipiente=(page:Page,nome:string)=>page.getByRole('region',{name:nome,exact:true}).filter({has:page.getByRole('region',{name:'Resumo do recipiente',exact:true})});
async function voltar(page:Page){await (movel(page)?page.locator('button[aria-label="Voltar"]'):page.getByRole('button',{name:'Voltar na aba',exact:true})).dispatchEvent('click');}
/** O menu de reticências abre inteiro dentro da tela e não cria barra de rolagem na janela. */
async function expectMenuInteiro(page:Page,gatilho:string){
 await page.getByRole('button',{name:gatilho,exact:true}).click();
 const menu=page.getByRole('menu',{name:gatilho,exact:true});await expect(menu).toBeVisible();
 const caixa=(await menu.boundingBox())!,vp=page.viewportSize()!;
 expect(caixa.x).toBeGreaterThanOrEqual(0);expect(caixa.y).toBeGreaterThanOrEqual(0);
 expect(caixa.x+caixa.width).toBeLessThanOrEqual(vp.width+0.5);expect(caixa.y+caixa.height).toBeLessThanOrEqual(vp.height+0.5);
 await page.keyboard.press('Escape');
}

test('comércio: estoque 0 escurece a foto e mostra "Sem estoque" ao lado do Vender sem deslocá-lo, e o preço se edita na própria linha',async({page})=>{
 test.setTimeout(150000);
 await openDemo(page,'mestre');
 await criarRegistro(page,'Personagens','Gundren');await criarRegistro(page,'Locais','Forja de Julkoun');
 await abrirRegistro(page,'Locais','Forja de Julkoun');await abrirInventario(page,'Forja de Julkoun');
 const estoques=page.getByRole('region',{name:'Estoques de Forja de Julkoun',exact:true});
 await estoques.getByRole('button',{name:'Criar comércio',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo comércio',exact:true});
 await novo.getByLabel('Nome',{exact:true}).fill('Ferraria');
 await novo.getByLabel('NPC responsável (opcional)').selectOption({label:'Gundren'});
 await novo.getByRole('button',{name:'Salvar',exact:true}).click();await expect(novo).toBeHidden();
 const loja=secao(estoques,'Ferraria');
 for(const n of ['espada longa','adaga','tocha']){
  await loja.getByRole('region',{name:'Mercadorias',exact:true}).getByRole('button',{name:'Adicionar item',exact:true}).click();
  const busca=page.getByRole('dialog',{name:'Adicionar item a Ferraria',exact:true});
  await busca.getByLabel('Adicionar item a Ferraria').fill(n);
  await busca.getByRole('button',{name:/^Adicionar /i}).first().click();
  await busca.getByRole('button',{name:'Adicionar (1)',exact:true}).click();
  await expect(busca).toBeHidden();
 }
 // zerar estoque da adaga pelo contador
 const adaga=loja.locator('li.item-cartao').filter({hasText:'Adaga'});
 await adaga.getByRole('button',{name:/Diminuir/}).click();
 await page.waitForTimeout(900);
 await expect(adaga.getByText('Sem estoque',{exact:true}).filter({visible:true})).toBeVisible();   // ao lado do Vender no PC, sob o nome no celular
 await expect(adaga.locator('.item-figura')).toHaveCSS('opacity','0.4');   // a foto escurece, mas o nome segue abrindo o item
 await expect(adaga.getByRole('button',{name:/Detalhes de Adaga/})).toBeEnabled();
 const pre=(await loja.locator('li.item-cartao').filter({hasText:'Espada longa'}).locator('.comercio-preco').boundingBox())!.x,pre2=(await adaga.locator('.comercio-preco').boundingBox())!.x;
 expect(Math.abs(pre-pre2)).toBeLessThan(1);   // preço e contador também ficam alinhados
 await page.screenshot({path:'/tmp/sem-estoque-'+test.info().project.name+'.png',fullPage:true});
 const x1=(await loja.locator('li.item-cartao').filter({hasText:'Espada longa'}).getByRole('button',{name:'Vender',exact:true}).boundingBox())!.x,x2=(await adaga.getByRole('button',{name:'Vender',exact:true}).boundingBox())!.x;
 expect(Math.abs(x1-x2)).toBeLessThan(1);   // o botão fica no mesmo lugar nas duas linhas
 await expect(adaga.getByRole('button',{name:'Vender',exact:true})).toBeDisabled();
 // preço inline
 const botao=adaga.getByRole('button',{name:/Editar preço/});
 await botao.click();
 await expect(page.getByRole('dialog')).toHaveCount(0);
 const campo=adaga.getByRole('spinbutton',{name:/Preço de/});
 await expect(campo).toBeVisible();
 await campo.fill('7');await campo.press('Enter');
 await expect(adaga.getByRole('button',{name:/Editar preço/})).toContainText('7 PO');
 await expectNoHorizontalOverflow(page);
});
