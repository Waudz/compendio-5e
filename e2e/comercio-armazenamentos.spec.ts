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
 const grupoDescricao=form.getByRole('group',{name:'Descrição compartilhada',exact:true});
 if(await grupoDescricao.count())await grupoDescricao.getByRole('textbox').fill('Descrição de '+titulo);
 await form.getByRole('button',{name:'Salvar',exact:true}).click();await expect(form).toBeHidden();
}
async function abrirRegistro(page:Page,categoria:'Personagens'|'Locais',titulo:string){
 await campanha(page);await portal(page,categoria).click();
 if(categoria==='Personagens'){const filtro=page.getByRole('combobox',{name:'Filtrar registros'});const npcs=page.getByRole('button',{name:'NPCs',exact:true});if(await filtro.isVisible())await filtro.selectOption('NPCs');else if(await npcs.isVisible())await npcs.click();}
 if(categoria==='Locais'){const todos=page.getByRole('button',{name:'Todos os locais',exact:true});if(await todos.isVisible())await todos.click();}
 await page.locator('.cd-card-main').filter({hasText:titulo}).first().click();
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

test('comércio criado pelo local com NPC: o mesmo estoque pelo NPC, venda pelo local e persistência; recipiente sem NPC',async({page},info)=>{
 test.setTimeout(150000);
 await openDemo(page,'mestre');
 await criarRegistro(page,'Personagens','Gundren');await criarRegistro(page,'Locais','Forja de Julkoun');
 // o local guarda comércios e recipientes na aba Inventário, num só lugar
 await abrirRegistro(page,'Locais','Forja de Julkoun');await abrirInventario(page,'Forja de Julkoun');
 const estoques=page.getByRole('region',{name:'Estoques de Forja de Julkoun',exact:true});
 await estoques.getByRole('button',{name:'Criar comércio',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo comércio',exact:true});
 await novo.getByLabel('Nome',{exact:true}).fill('Ferraria');
 await novo.getByLabel('NPC responsável (opcional)').selectOption({label:'Gundren'});
 await expect(novo.getByLabel('Local (opcional)')).toHaveValue(/.+/);   // o local de onde foi criado já vem escolhido
 await novo.getByRole('button',{name:'Salvar',exact:true}).click();await expect(novo).toBeHidden();
 const loja=secao(estoques,'Ferraria');
 await expect(loja.locator('summary')).toContainText('Comércio');
 await expect(loja.getByText('As vendas vão para o saldo de Gundren, em Pertences pessoais.',{exact:true})).toBeVisible();   // o dinheiro é do NPC responsável
 await expect(loja.getByRole('region',{name:/^Moedas de /})).toHaveCount(0);   // sem carteira própria no comércio
 await expect(loja.getByText('Nenhuma mercadoria.',{exact:true})).toBeVisible();
 await expect(loja.getByRole('button',{name:'Realizar venda',exact:true})).toBeVisible();await expect(loja.getByRole('button',{name:'Comprar itens',exact:true})).toBeVisible();
 await expectMenuInteiro(page,'Ações de Ferraria');
 // adicionar um item com preço do catálogo
 await loja.getByRole('region',{name:'Mercadorias',exact:true}).getByRole('button',{name:'Adicionar item',exact:true}).click();
 const busca=page.getByRole('dialog',{name:'Adicionar item a Ferraria',exact:true});
 await busca.getByLabel('Adicionar item a Ferraria').fill('espada longa');
 await busca.getByRole('button',{name:/^Adicionar Espada longa$/i}).click();
 await busca.getByRole('button',{name:'Revisar',exact:true}).click();
 const preco=busca.getByRole('spinbutton',{name:'Preço de Espada longa'});
 await expect(preco).toHaveValue('15');   // vem do catálogo, editável antes de adicionar
 await preco.fill('18');
 await busca.getByRole('button',{name:'Adicionar (1)',exact:true}).click();
 await expect(loja.getByText('18 PO', { exact: true })).toBeVisible();
 await expectNoHorizontalOverflow(page);
 // recipiente direto no local, sem NPC
 await estoques.getByRole('button',{name:'Criar recipiente',exact:true}).click();
 const novoRec=page.getByRole('dialog',{name:'Novo recipiente',exact:true});
 await novoRec.getByLabel('Nome',{exact:true}).fill('Baú da forja');await novoRec.getByRole('button',{name:'Salvar',exact:true}).click();await expect(novoRec).toBeHidden();
 const bau=secao(estoques,'Baú da forja');
 await expect(bau.locator('summary')).toContainText('Recipiente');
 if(!(await bau.evaluate(el=>(el as HTMLDetailsElement).open)))await bau.locator('summary').click();
 await expect(bau.getByRole('region',{name:'Moedas de Gundren',exact:true})).toHaveCount(0);   // sem NPC, o dinheiro não é de Gundren
 await bau.getByRole('button',{name:'Adicionar item',exact:true}).click();
 const seletor=page.getByRole('dialog',{name:'Adicionar item a Baú da forja',exact:true});
 await seletor.getByLabel('Adicionar item a Baú da forja').fill('Chave de Julkoun');
 await seletor.getByRole('button',{name:'Criar item personalizado'}).click();
 const editor=page.getByRole('dialog',{name:'Criar item personalizado'});
 await expect(editor.getByLabel('Nome',{exact:true})).toHaveValue('Chave de Julkoun');
 await editor.getByRole('button',{name:'Selecionar',exact:true}).click();
 await expect(editor).toBeHidden();
 await seletor.getByRole('button',{name:'Revisar',exact:true}).click();
 await expect(seletor.getByRole('list',{name:'Itens selecionados'})).toContainText('Chave de Julkoun');
 await expectNoHorizontalOverflow(page);
 await info.attach('seletor-item-personalizado',{body:await page.screenshot(),contentType:'image/png'});
 await seletor.getByRole('button',{name:'Adicionar (1)',exact:true}).click();
 await expect(bau.getByText('Chave de Julkoun',{exact:true})).toBeVisible();
 // inventário próprio do local, separado dos recipientes
 await page.getByRole('button',{name:'Criar inventário do local',exact:true}).click();
 const inventario=paginaDoRecipiente(page,'Forja de Julkoun');   // abre como página na aba, com Voltar
 await expect(inventario.getByText('Nenhum item.',{exact:true})).toBeVisible();
 await inventario.getByRole('button',{name:'Adicionar item',exact:true}).click();
 const itensDoLocal=page.getByRole('dialog',{name:'Adicionar item a Forja de Julkoun',exact:true});
 await itensDoLocal.getByLabel('Adicionar item a Forja de Julkoun').fill('tocha');
 await itensDoLocal.getByRole('button',{name:'Adicionar Tocha',exact:true}).click();
 await itensDoLocal.getByRole('button',{name:'Adicionar (1)',exact:true}).click();
 await expect(inventario.getByText('Tocha',{exact:true})).toBeVisible();
 await expect(inventario.getByText('Chave de Julkoun',{exact:true})).toHaveCount(0);
 await expectNoHorizontalOverflow(page);
 await info.attach('inventario-do-local',{body:await page.screenshot(),contentType:'image/png'});
 await voltar(page);
 // o NPC lê o mesmo comércio no próprio inventário
 await abrirRegistro(page,'Personagens','Gundren');await abrirInventario(page,'Gundren');
 const doNpc=secao(page.getByRole('region',{name:'Estoques de Gundren',exact:true}),'Ferraria');
 if(!(await doNpc.evaluate(el=>(el as HTMLDetailsElement).open)))await doNpc.locator('summary').click();
 await expect(doNpc.getByText('18 PO', { exact: true })).toBeVisible();
 // persistência após recarregar
 await page.reload();await expect(page.getByRole('navigation',{name:/^(Menu principal|Navegação mobile)$/})).toBeVisible();
 await abrirRegistro(page,'Locais','Forja de Julkoun');await abrirInventario(page,'Forja de Julkoun');
 const depois=page.getByRole('region',{name:'Estoques de Forja de Julkoun',exact:true});
 await expect(secao(depois,'Ferraria')).toBeVisible();await expect(secao(depois,'Baú da forja')).toBeVisible();
 await page.getByRole('button',{name:'Abrir inventário do local',exact:true}).click();
 await expect(paginaDoRecipiente(page,'Forja de Julkoun').getByText('Tocha',{exact:true})).toBeVisible();
 await info.attach('local',{body:await page.screenshot(),contentType:'image/png'});
});

test('venda em lote: seleciona mercadorias no estoque e abre a caixa de venda com elas, ajusta o preço; a janela cabe na tela',async({page},info)=>{
 test.setTimeout(120000);
 await openDemo(page,'mestre');
 await criarRegistro(page,'Personagens','Mercador');await abrirRegistro(page,'Personagens','Mercador');
 await abrirInventario(page,'Mercador');
 await page.getByRole('button',{name:'Criar comércio',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo comércio',exact:true});await novo.getByLabel('Nome',{exact:true}).fill('Tenda');await novo.getByRole('button',{name:'Salvar',exact:true}).click();await expect(novo).toBeHidden();
 const loja=secao(page.getByRole('region',{name:'Estoques de Mercador',exact:true}),'Tenda');   // um só comércio já vem aberto
 await loja.getByRole('region',{name:'Mercadorias',exact:true}).getByRole('button',{name:'Adicionar item',exact:true}).click();
 const busca=page.getByRole('dialog',{name:'Adicionar item a Tenda',exact:true});
 for(const nome of ['espada longa','adaga','tocha']){
  await busca.getByLabel('Adicionar item a Tenda').fill(nome);
  await busca.getByRole('button',{name:new RegExp('^Adicionar '+nome+'$','i')}).click();
 }
 await busca.getByRole('button',{name:'Adicionar (3)',exact:true}).click();
 await expect(loja.locator('ul.ficha-itens > li')).toHaveCount(3);
 await expect(loja.locator('ul.ficha-itens > li').getByRole('button',{name:'Vender',exact:true})).toHaveCount(3);   // venda rápida por linha
 await expect(loja.getByRole('group',{name:'Seleção',exact:true})).toHaveCount(0);
 await loja.getByRole('button',{name:'Selecionar itens',exact:true}).click();await loja.getByRole('button',{name:'Selecionar todos',exact:true}).click();
 await expect(loja.getByText('3 selecionados')).toBeVisible();
 await loja.getByRole('checkbox',{name:'Selecionar Tocha'}).uncheck();
 await expect(loja.getByText('2 selecionados')).toBeVisible();
 await expectNoHorizontalOverflow(page);
 await loja.getByRole('group',{name:'Seleção',exact:true}).getByRole('button',{name:'Vender',exact:true}).click();
 const venda=page.getByRole('dialog',{name:'Realizar venda',exact:true});   // a mesma caixa de venda do botão "Realizar venda"
 const pedido=venda.getByRole('region',{name:'Pedido',exact:true});
 await expect(pedido.getByRole('listitem',{name:'Espada longa',exact:true})).toBeVisible();await expect(pedido.getByRole('listitem',{name:'Adaga',exact:true})).toBeVisible();
 await expect(pedido.getByRole('listitem',{name:'Tocha',exact:true})).toHaveCount(0);
 await expect(venda.getByRole('spinbutton',{name:'Preço unitário de Espada longa'})).toHaveValue('15');
 await venda.getByRole('button',{name:'Aumentar: Preço unitário de Espada longa'}).click();
 await expect(venda.getByLabel('Subtotal de Espada longa')).toHaveText('16 PO');
 await expect(venda.getByRole('button',{name:/^Confirmar venda · /})).toBeVisible();
 await expectNoHorizontalOverflow(page);
 // nada dentro da janela passa das bordas dela, nem no celular
 const caixa=(await venda.boundingBox())!,vp=page.viewportSize()!;
 expect(caixa.x).toBeGreaterThanOrEqual(-0.5);expect(caixa.x+caixa.width).toBeLessThanOrEqual(vp.width+0.5);
 const largura=await venda.evaluate(el=>({sw:el.scrollWidth,cw:el.clientWidth}));expect(largura.sw).toBeLessThanOrEqual(largura.cw+1);
 await page.screenshot({path:process.env.SHOTS?process.env.SHOTS+'/venda-'+info.project.name+'.png':undefined});
 await venda.getByRole('button',{name:'Fechar',exact:true}).click();await expect(venda).toBeHidden();
 await loja.getByRole('button',{name:'Comprar itens',exact:true}).click();
 const compra=page.getByRole('dialog',{name:'Comprar itens',exact:true});await expect(compra.getByRole('button',{name:'Continuar',exact:true})).toBeDisabled();
 await page.keyboard.press('Escape');
});

test('NPC sem comércio: opções discretas no Inventário, sem aba Comércio; o jogador não vê comércios',async({page})=>{
 await openDemo(page,'mestre');
 await criarRegistro(page,'Personagens','Sildar');
 await abrirRegistro(page,'Personagens','Sildar');
 await expect(page.getByRole('tab',{name:'Comércio',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Comércio',exact:true})).toHaveCount(0);
 await abrirInventario(page,'Sildar');
 const estoques=page.getByRole('region',{name:'Estoques de Sildar',exact:true});
 await expect(estoques.locator('details.arm-sec')).toHaveCount(0);   // nada vazio à vista, só as opções de criar
 await estoques.getByRole('button',{name:'Criar recipiente',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo recipiente',exact:true});
 await novo.getByLabel('Nome',{exact:true}).fill('Cofre de Sildar');await novo.getByRole('button',{name:'Salvar',exact:true}).click();await expect(novo).toBeHidden();
 await expect(secao(estoques,'Cofre de Sildar').locator('summary')).toContainText('Recipiente');
 await page.goto('?demo=jogador');await expect(page.getByRole('navigation',{name:/^(Menu principal|Navegação mobile)$/})).toBeVisible();
 await expect(page.getByText('Cofre de Sildar')).toHaveCount(0);
});

test('ofertas agrupadas pelo inventário mostram a quantidade física e permitem editar o preço',async({page},info)=>{
 test.setTimeout(90000);
 await page.route(/\/src\/dev\/codexDemo\.ts(?:\?|$)/,async route=>{
  const response=await route.fetch();
  const source=(await response.text()).replace('export function codexDemo(', 'function codexDemoBase(');
  await route.fulfill({response,body:source+`
export function codexDemo(...args) {
 const api=codexDemoBase(...args);
 let preco=2, version=1;
 api.comercioPorOfertas={
  listar:async (_cid,id)=>[{id:'ofertas',nome:'Mercado de Julkoun',version,vinculos:[id],financeiro:'bau'}],
  inventarios:async()=>[{id:'bau',nome:'Baú do mercado',itens:[
    {exemplar:{id:'a',itemId:'dagger',quantity:4},oferta:'a',valor:preco,moeda:'gp'}
  ]}],
  ofertar:async(_cid,_comercio,linhas)=>{ preco=linhas[0].valor; version++; }
 };
 return api;
}
`});
 });
 await openDemo(page,'mestre');
 await criarRegistro(page,'Locais','Mercado');
 await abrirRegistro(page,'Locais','Mercado');
 await abrirInventario(page,'Mercado');
 const loja=secao(page.getByRole('region',{name:'Estoques de Mercado',exact:true}),'Mercado de Julkoun');   // o comércio antigo, por ofertas, aparece no mesmo lugar
 await expect(loja.locator('summary')).toContainText('Comércio');
 const origem=loja.getByRole('region',{name:'Baú do mercado',exact:true});
 await expect(origem.getByText('Adaga',{exact:true})).toBeVisible();
 await expect(origem.getByLabel('Quantidade: 4')).toBeVisible();
 await expect(origem.getByText('2 PO',{exact:true})).toBeVisible();
 await expect(loja.getByLabel('Receber pagamentos em')).toHaveValue('bau');
 await loja.getByRole('button',{name:'Disponibilizar itens e editar preços',exact:true}).click();
 const editor=page.getByRole('dialog',{name:'Editar ofertas e preços'});
 await editor.getByRole('spinbutton',{name:'Preço de Adaga'}).fill('3');
 await editor.getByRole('button',{name:'Salvar ofertas',exact:true}).click();
 await expect(editor).toBeHidden();
 await expect(origem.getByText('3 PO', { exact: true })).toBeVisible();
 await expectNoHorizontalOverflow(page);
 await info.attach('comercio-por-ofertas',{body:await page.screenshot(),contentType:'image/png'});
});


test('índice de locais abre níveis e pesquisa descendentes recolhidos',async({page},info)=>{
 test.setTimeout(90000);
 await openDemo(page,'mestre');
 await criarRegistro(page,'Locais','Faerûn','Continente');
 await criarRegistro(page,'Locais','Costa da Espada','Região','Faerûn');
 await criarRegistro(page,'Locais','Julkoun','Vila','Costa da Espada');
 await criarRegistro(page,'Locais','Cabana de Goro','Residência','Julkoun');
 await campanha(page);await portal(page,'Locais').click();
 if((page.viewportSize()?.width??1440)<=700){
  // celular: a listagem completa abre direto, com o local superior em cada linha, sem tela de árvore
  await expect(page.getByRole('tree',{name:'Árvore de locais'})).toBeHidden();
  await expect(page.getByText('Cabana de Goro',{exact:true}).first()).toBeVisible();
  await expect(page.getByText(/Residência em Julkoun/).first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByText('Julkoun',{exact:true}).first().click();
  await expect(page.getByRole('navigation',{name:'Caminho dos locais'}).getByRole('button',{name:'Faerûn',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Voltar',exact:true}).click();
  await expect(page.getByRole('searchbox',{name:'Pesquisar nesta categoria'})).toBeVisible();
  return;
 }
 const arvore=page.getByRole('tree',{name:'Árvore de locais'});
 await expect(arvore).toBeVisible();
 await expect(arvore.getByText('Cabana de Goro',{exact:true})).toHaveCount(0);
 for(const nome of ['Faerûn','Costa da Espada','Julkoun'])await arvore.getByRole('button',{name:`Expandir ${nome}`,exact:true}).click();
 await expect(arvore.getByText('Cabana de Goro',{exact:true})).toBeVisible();
 await expectNoHorizontalOverflow(page);
 await page.screenshot({path:info.outputPath('indice-de-locais.png')});
 await arvore.getByRole('button',{name:'Julkoun',exact:true}).click();
 const caminho=page.getByRole('navigation',{name:'Caminho dos locais'});
 await expect(caminho.getByRole('button',{name:'Faerûn',exact:true})).toBeVisible();
 await expect(page.getByRole('tablist',{name:'Seções de Julkoun'})).toHaveCount(0);   // página única, sem abas
 await expect(page.getByRole('region',{name:'Locais'}).getByText('Cabana de Goro',{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath('local-com-hierarquia.png')});
});
