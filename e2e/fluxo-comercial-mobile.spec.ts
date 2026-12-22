import {test,expect,openDemo,navigate,expectNoHorizontalOverflow,campaignName,imagemDeTeste} from './fixtures';
import type {Page} from '@playwright/test';
const cid='11111111-1111-4111-8111-111111111111';
async function locais(page:Page){await navigate(page,'Compêndio');const campanha=page.getByRole('group',{name:'Áreas do Compêndio'}).getByRole('button',{name:'Campanha',exact:true});if(await campanha.count())await campanha.click();await page.locator('.compendio-portal').and(page.getByRole('button',{name:/^Locais /})).click();}
test('taberna diretamente no local: criar, vender, cobrar, editar e importar sem duplicação',async({page},info)=>{
 test.setTimeout(120000);await openDemo(page);
 await page.evaluate(()=>{localStorage.setItem('demo:moedas:v1',JSON.stringify(['cp','sp','gp']));localStorage.setItem('demo:codex:v2:npcinv',JSON.stringify([{noteId:'p1',items:[],coins:{cp:100,sp:100,gp:100},version:1,operacoes:[]}]));});
 await locais(page);await page.getByRole('button',{name:'Criar local',exact:true}).click();const novo=page.getByRole('dialog',{name:'Novo registro',exact:true});await novo.getByLabel('Nome',{exact:true}).fill('Taberna de demonstração');await novo.getByRole('combobox', { name: /^Tipo de local/ }).selectOption('Taverna');await novo.getByRole('button',{name:'Salvar',exact:true}).click();await expect(novo).toBeHidden();
 await page.getByRole('navigation',{name:'Páginas de Taberna de demonstração'}).getByRole('button',{name:'Inventário',exact:true}).click();await page.getByRole('button',{name:'Criar comércio',exact:true}).click();
 const criar=page.getByRole('dialog',{name:'Novo comércio',exact:true});await criar.getByLabel('Nome',{exact:true}).fill('Taberna da sessão');await criar.getByLabel('Modelo de estabelecimento').selectOption('taberna');await criar.getByRole('button',{name:'Salvar',exact:true}).click();await expect(criar).toBeHidden();
 await expect(page.getByText('Taberna da sessão',{exact:true}).first()).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);
 const cerveja=page.getByRole('listitem',{name:'Cerveja (caneca)',exact:true});await expect(cerveja.getByLabel('Estoque ilimitado')).toBeVisible();await cerveja.getByRole('button',{name:'Vender',exact:true}).click();
 const venda=page.getByRole('dialog',{name:'Realizar venda',exact:true});await venda.getByRole('combobox',{name:'Destinatário de Cerveja (caneca)',exact:true}).selectOption('p1');await expect(venda.getByRole('button',{name:'Venda',exact:true})).toHaveAttribute('aria-pressed','true');await venda.getByRole('button',{name:/^Confirmar venda/}).click();await page.getByRole('dialog',{name:'Venda concluída',exact:true}).getByRole('button',{name:'Concluir',exact:true}).click();await expect(venda).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('demo:codex:v2:npcinv')!)[0].coins.cp)).toBe(96);
 await page.getByRole('button',{name:'Adicionar serviços',exact:true}).click();const catalogo=page.getByRole('dialog',{name:'Adicionar serviços',exact:true});await catalogo.getByRole('combobox',{name:'Categoria',exact:true}).selectOption('Hospedagem');await catalogo.getByRole('listitem',{name:'Acomodação modesta',exact:true}).getByRole('button',{name:'Adicionar',exact:true}).click();await expect(catalogo).toBeHidden();
 await page.getByRole('listitem',{name:'Acomodação modesta',exact:true}).getByRole('button',{name:'Cobrar',exact:true}).click();const cobrar=page.getByRole('dialog',{name:'Realizar venda',exact:true});await cobrar.getByLabel('Destinatário de Acomodação modesta').selectOption('p1');await expect(cobrar.getByRole('option',{name:'PE',exact:true})).toHaveCount(0);await expect(cobrar.getByRole('option',{name:'PL',exact:true})).toHaveCount(0);await cobrar.getByRole('button',{name:/^Confirmar venda/}).click();await page.getByRole('dialog',{name:'Venda concluída',exact:true}).getByRole('button',{name:'Concluir',exact:true}).click();await expect(cobrar).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('demo:codex:v2:npcinv')!)[0].coins.sp)).toBe(95);
 const antes=await page.evaluate(()=>JSON.parse(localStorage.getItem('demo:codex:v2:depositos')!)[0]);await page.getByRole('button',{name:'Editar Taberna da sessão',exact:true}).click();const editar=page.getByRole('dialog',{name:'Editar comércio',exact:true});await editar.getByLabel('Nome',{exact:true}).fill('Taberna revisada');await editar.getByRole('button',{name:'Salvar',exact:true}).click();await expect(editar).toBeHidden();
 await page.getByRole('button',{name:'Ações de Taberna revisada',exact:true}).click();await page.getByRole('menuitem',{name:'Importar modelo comercial',exact:true}).click();const importar=page.getByRole('dialog',{name:'Importar modelo comercial',exact:true});await importar.getByRole('combobox',{name:'Modelo',exact:true}).selectOption('taberna');await importar.getByRole('button',{name:'Importar',exact:true}).click();await expect(importar).toBeHidden();
 const depois=await page.evaluate(()=>JSON.parse(localStorage.getItem('demo:codex:v2:depositos')!)[0]);expect(depois.items).toEqual(antes.items);expect(depois.prices).toEqual(antes.prices);expect(depois.services).toEqual(antes.services);expect(depois.coins).toEqual(antes.coins);
 await page.getByRole('button',{name:'Realizar venda',exact:true}).click();
 const pedido=page.getByRole('dialog',{name:'Realizar venda',exact:true});
 await expect(pedido.getByRole('button',{name:/^Confirmar venda/})).toBeDisabled();
 await pedido.getByLabel('Adicionar mercadoria ou serviço').fill('acomodação modesta');await pedido.getByLabel('Adicionar mercadoria ou serviço').press('Enter');
 await expect(pedido.getByLabel('Destinatário de Acomodação modesta')).toBeVisible();
 await pedido.screenshot({path:info.outputPath('carrinho-coletivo.png')});
 const viewport = page.viewportSize();
 if (viewport?.width === 390) {
  await page.setViewportSize({ ...viewport, width: 375 });
  await expect(pedido.getByLabel('Destinatário de Acomodação modesta')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await pedido.screenshot({path:info.outputPath('carrinho-375.png')});
  await page.setViewportSize(viewport);
 }
 await expectNoHorizontalOverflow(page);
 await page.keyboard.press('Escape');
 const servico = page.getByRole('listitem',{name:'Acomodação modesta',exact:true});
 const imagem = await servico.locator('.item-figura').boundingBox();
 const nomeServico = await servico.locator('.item-nome').boundingBox();
 if (imagem && nomeServico) expect(imagem.x + imagem.width).toBeLessThanOrEqual(nomeServico.x);
 await expectNoHorizontalOverflow(page);await page.screenshot({path:info.outputPath('comercio-direto.png')});await page.getByRole('button',{name:'Ações de Taberna revisada',exact:true}).click();await page.getByRole('menuitem',{name:'Excluir',exact:true}).click();const excluir=page.getByRole('dialog',{name:'Excluir Taberna revisada',exact:true});await excluir.getByRole('button',{name:'Excluir definitivamente',exact:true}).click();await expect(excluir).toBeHidden();await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('demo:codex:v2:depositos')!).length)).toBe(0);
});

test('criatura preparada: imagem atual do Bestiário, habilidades próprias e tesouro consultável sem iniciar',async({page},info)=>{
 test.setTimeout(90000);
 await page.addInitScript(({cid,png})=>{
  localStorage.setItem('demo:moedas:v1',JSON.stringify(['cp','sp','gp']));
  localStorage.setItem('demo-nuvem:encontros:'+cid,JSON.stringify({versao:1,valor:[{id:'crom-teste',nome:'Portões de Crom — teste',participantes:[{id:'ettin-teste',nome:'Ettin de teste',quantidade:1,ref:{tipo:'monstro',id:'ettin'},pv:99,ca:17,habilidades:{tracos:[{n:'Traço de Crom',t:'Traço próprio preservado.'}],acoes:[{n:'Machado de Crom',t:'Ataque personalizado preservado.'}]},loot:[{id:'pao',itemId:'pao',nome:'Pão',quantidade:2},{id:'gp',moeda:'gp',nome:'Ouro',quantidade:5}]}]}]}));
  localStorage.setItem('demo:codex:v2',JSON.stringify([{id:'22222222-2222-4222-8222-222222222222',category:'monster',systemId:'dnd5e-2014',title:'Ettin',definitionId:'ettin',imagePath:cid+'/ettin.webp',version:1,visible:false,revealed:[],announced:[],fields:{},description:[]}]));
  localStorage.setItem('demo:codex:v2:uploads',JSON.stringify([[cid+'/ettin.webp','data:image/png;base64,'+png]]));
 },{cid,png:imagemDeTeste});
 await page.goto('?demo=mestre&nuvem=1');await expect(page.getByRole('heading',{name:campaignName,exact:true})).toBeVisible();await navigate(page,'Encontros');await page.getByRole('button',{name:'Abrir encontro Portões de Crom — teste',exact:true}).click();
 const enc=page.getByRole('region',{name:'Página do encontro Portões de Crom — teste'});const retrato=enc.locator('.retrato-monstro img,.enc-criatura .retrato img').first();
 await expect(enc.locator('.enc-criatura img').first()).toBeVisible();await expect.poll(()=>enc.locator('.enc-criatura img').first().evaluate((i:HTMLImageElement)=>i.complete&&i.naturalWidth>0)).toBe(true);void retrato;
 await enc.getByRole('button',{name:'Abrir ficha completa de Ettin de teste',exact:true}).click();await expect(page.getByRole('heading',{name:'Ettin de teste',exact:true})).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.getByTestId('ficha-pv')).toHaveText('99 / 99');
 await expect(page.getByText('Traço de Crom',{exact:true})).toBeVisible();await expect(page.getByText('Machado de Crom',{exact:true})).toBeVisible();   // as habilidades próprias ficam na aba Ficha
 await page.getByRole('button',{name:'Tesouro',exact:true}).click();await expect(page.getByRole('listitem',{name:'Pão (um)',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Editar tesouro',exact:true})).toBeVisible();await expect(page.getByRole('spinbutton',{name:'Moedas de ouro (PO)',exact:true})).toHaveValue('5');
 await expectNoHorizontalOverflow(page);await page.screenshot({path:info.outputPath('criatura-tesouro.png')});await page.getByRole('button',{name:'Detalhes de Pão (um)',exact:true}).click();const item=page.getByRole('dialog');await expect(item.getByRole('heading',{name:'Pão (um)',exact:true})).toBeVisible();await item.getByRole('button',{name:'Fechar',exact:true}).click();await expect(page.getByLabel('Resultado total do teste')).toHaveCount(0);
 const dados=await page.evaluate(cid=>JSON.parse(localStorage.getItem('demo-nuvem:encontros:'+cid)!),cid);expect(dados.valor[0].atual).toBeUndefined();expect(dados.valor[0].participantes[0].pv).toBe(99);expect(dados.valor[0].participantes[0].habilidades.acoes[0].n).toBe('Machado de Crom');
});
