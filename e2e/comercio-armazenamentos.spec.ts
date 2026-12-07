// Comércios e recipientes: independentes de NPC e de local, o mesmo estoque pelos dois lados, menus sem corte e persistência após recarregar.
import {test,expect,openDemo,navigate,expectNoHorizontalOverflow,criarEncontro,campaignName} from './fixtures';
import type {Page} from '@playwright/test';
const portal=(page:Page,name:string)=>page.locator('.compendio-portal').and(page.getByRole('button',{name:new RegExp('^'+name+' ')}));
const movel=(page:Page)=>(page.viewportSize()?.width??1440)<=700;
async function campanha(page:Page){await navigate(page,'Compêndio');if(await page.locator('.cd-page:not(.cd-home)').filter({visible:true}).count())await page.getByRole('button',{name:movel(page)?'Voltar':'Voltar na aba',exact:true}).click();const aba=page.getByRole('group',{name:'Áreas do Compêndio'}).getByRole('button',{name:'Campanha',exact:true});if(await aba.count())await aba.click();}
async function criarRegistro(page:Page,categoria:'Personagens'|'Locais',titulo:string){
 await campanha(page);await portal(page,categoria).click();
 if(categoria==='Personagens'){await page.getByRole('button',{name:'Criar',exact:true}).click();await page.getByRole('menuitem',{name:'Criar NPC',exact:true}).click();}
 else await page.getByRole('button',{name:'Novo registro',exact:true}).click();
 const form=page.getByRole('dialog',{name:categoria==='Personagens'?'Novo NPC':'Novo registro',exact:true});
 await form.getByRole('textbox',{name:'Nome',exact:true}).fill(titulo);
 await form.getByRole('group',{name:'Descrição compartilhada',exact:true}).getByRole('textbox').fill('Descrição de '+titulo);
 await form.getByRole('button',{name:'Salvar',exact:true}).click();await expect(form).toBeHidden();
}
async function abrirRegistro(page:Page,categoria:'Personagens'|'Locais',titulo:string){
 await campanha(page);await portal(page,categoria).click();
 if(categoria==='Personagens'){const filtro=page.getByRole('combobox',{name:'Filtrar registros'});if(await filtro.isVisible())await filtro.selectOption('NPCs');else await page.getByRole('button',{name:'NPCs',exact:true}).click();}
 await page.locator('.cd-card-main').filter({hasText:titulo}).click();
}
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
 test.setTimeout(120000);
 await openDemo(page,'mestre');
 await criarRegistro(page,'Personagens','Gundren');await criarRegistro(page,'Locais','Forja de Julkoun');
 // o local mostra as seções, mesmo na janela de consulta (o bug: o comércio só aparecia na página inteira)
 await abrirRegistro(page,'Locais','Forja de Julkoun');
 const comercios=page.getByRole('region',{name:'Comércios',exact:true}),recipientes=page.getByRole('region',{name:'Recipientes',exact:true});
 await expect(comercios).toBeVisible();await expect(recipientes).toBeVisible();
 await comercios.getByRole('button',{name:'Criar comércio',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo comércio',exact:true});
 await novo.getByLabel('Nome',{exact:true}).fill('Ferraria');
 await novo.getByLabel('NPC responsável (opcional)').selectOption({label:'Gundren'});
 await expect(novo.getByLabel('Local (opcional)')).toHaveValue(/.+/);   // o local de onde foi criado já vem escolhido
 await novo.getByRole('button',{name:'Salvar',exact:true}).click();await expect(novo).toBeHidden();
 await expect(comercios.getByRole('button',{name:'Abrir Ferraria',exact:true})).toBeVisible();
 await expect(comercios.getByText('NPC: Gundren')).toBeVisible();await expect(comercios.getByText('0 mercadorias')).toBeVisible();
 await expectMenuInteiro(page,'Ações de Ferraria');
 // a loja: mercadorias à vista, moedas e ações; adicionar um item com preço do catálogo
 await comercios.getByRole('button',{name:'Abrir Ferraria',exact:true}).click();
 const loja=page.getByRole('dialog',{name:'Ferraria',exact:true});
 await expect(loja.getByRole('button',{name:'Comprar itens',exact:true})).toBeVisible();
 await loja.getByRole('button',{name:'Adicionar item',exact:true}).click();
 const busca=page.getByRole('dialog',{name:'Adicionar item a Ferraria',exact:true});
 await busca.getByLabel('Adicionar item a Ferraria').fill('espada longa');
 await busca.getByRole('button',{name:/^Adicionar Espada longa$/i}).click();
 await page.keyboard.press('Escape');
 await expect(loja.getByText('15 po')).toBeVisible();
 await expectNoHorizontalOverflow(page);
 await expectMenuInteiro(page,'Mais ações de Ferraria');
 await page.keyboard.press('Escape');
 // recipiente direto no local, sem NPC
 await expect(loja).toBeHidden();
 await recipientes.getByRole('button',{name:'Criar recipiente',exact:true}).click();
 const novoRec=page.getByRole('dialog',{name:'Novo recipiente',exact:true});
 await novoRec.getByLabel('Nome',{exact:true}).fill('Baú da forja');await novoRec.getByRole('button',{name:'Salvar',exact:true}).click();
 await expect(recipientes.getByRole('button',{name:'Abrir Baú da forja',exact:true})).toBeVisible();
 await expect(recipientes.getByText(/NPC:/)).toHaveCount(0);
 // o NPC lê o mesmo comércio (uma só loja, direto nas mercadorias)
 await abrirRegistro(page,'Personagens','Gundren');
 await page.getByRole('navigation',{name:/Páginas de/}).getByRole('button',{name:'Comércio',exact:true}).click();
 const doNpc=page.getByRole('region',{name:'Comércio de Gundren',exact:true});
 await expect(doNpc.getByText('15 po')).toBeVisible();await expect(doNpc.getByText(/Local: Forja de Julkoun/)).toBeVisible();
 // persistência após recarregar
 await page.reload();await expect(page.getByRole('navigation',{name:/^(Menu principal|Navegação mobile)$/})).toBeVisible();
 await abrirRegistro(page,'Locais','Forja de Julkoun');
 await expect(page.getByRole('region',{name:'Comércios',exact:true}).getByText('1 mercadoria')).toBeVisible();
 await expect(page.getByRole('region',{name:'Recipientes',exact:true}).getByRole('button',{name:'Abrir Baú da forja',exact:true})).toBeVisible();
 await info.attach('local',{body:await page.screenshot(),contentType:'image/png'});
});

test('venda em lote: seleciona mercadorias no estoque, ajusta quantidade e preço na janela única e conclui; a janela cabe na tela',async({page},info)=>{
 test.setTimeout(120000);
 await openDemo(page,'mestre');
 await criarRegistro(page,'Personagens','Mercador');await abrirRegistro(page,'Personagens','Mercador');
 await page.getByRole('navigation',{name:/Páginas de/}).getByRole('button',{name:'Inventário',exact:true}).click();
 await page.getByRole('button',{name:'Criar comércio',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo comércio',exact:true});await novo.getByLabel('Nome',{exact:true}).fill('Tenda');await novo.getByRole('button',{name:'Salvar',exact:true}).click();
 await page.getByRole('navigation',{name:/Páginas de/}).getByRole('button',{name:'Comércio',exact:true}).click();
 const loja=page.getByRole('region',{name:'Comércio de Mercador',exact:true});
 for(const nome of ['espada longa','adaga','tocha']){
  await loja.getByRole('button',{name:'Adicionar item',exact:true}).click();
  const busca=page.getByRole('dialog',{name:'Adicionar item a Tenda',exact:true});
  await busca.getByLabel('Adicionar item a Tenda').fill(nome);await busca.getByRole('button',{name:new RegExp('^Adicionar '+nome+'$','i')}).click();await page.keyboard.press('Escape');
 }
 await expect(loja.locator('ul.ficha-itens > li')).toHaveCount(3);
 await expect(loja.getByRole('button',{name:'Vender',exact:true})).toHaveCount(0);
 await loja.getByRole('button',{name:'Selecionar itens',exact:true}).click();await loja.getByRole('button',{name:'Selecionar todos',exact:true}).click();
 await expect(loja.getByText('3 selecionados')).toBeVisible();
 await loja.getByRole('checkbox',{name:'Selecionar Tocha'}).uncheck();
 await expect(loja.getByText('2 selecionados')).toBeVisible();
 await expectNoHorizontalOverflow(page);
 await loja.getByRole('button',{name:'Vender',exact:true}).click();
 const venda=page.getByRole('dialog',{name:'Vender itens',exact:true});
 await expect(venda.getByText('Tenda · 2 mercadorias selecionadas')).toBeVisible();
 await expect(venda.getByRole('spinbutton',{name:'Preço unitário de Espada longa'})).toHaveValue('15');
 await venda.getByRole('button',{name:'Aumentar: Preço unitário de Espada longa'}).click();
 await expect(venda.getByLabel('Total da venda')).toContainText('PO');
 await expect(venda.getByLabel('Descontar moedas automaticamente')).not.toBeChecked();
 await expectNoHorizontalOverflow(page);
 // nada dentro da janela passa das bordas dela, nem no celular
 const caixa=(await venda.boundingBox())!,vp=page.viewportSize()!;
 expect(caixa.x).toBeGreaterThanOrEqual(-0.5);expect(caixa.x+caixa.width).toBeLessThanOrEqual(vp.width+0.5);
 const largura=await venda.evaluate(el=>({sw:el.scrollWidth,cw:el.clientWidth}));expect(largura.sw).toBeLessThanOrEqual(largura.cw+1);
 await page.screenshot({path:process.env.SHOTS?process.env.SHOTS+'/venda-'+info.project.name+'.png':undefined});
 await venda.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(venda).toBeHidden();
 await loja.getByRole('button',{name:'Comprar itens',exact:true}).click();
 const compra=page.getByRole('dialog',{name:'Comprar itens',exact:true});await expect(compra.getByRole('button',{name:'Continuar',exact:true})).toBeDisabled();
 await page.keyboard.press('Escape');
});

test('NPC sem comércio: opção discreta no Inventário, sem aba vazia; o jogador não vê comércios',async({page})=>{
 await openDemo(page,'mestre');
 await criarRegistro(page,'Personagens','Sildar');
 await abrirRegistro(page,'Personagens','Sildar');
 await expect(page.getByRole('navigation',{name:/Páginas de/}).getByRole('button',{name:'Comércio',exact:true})).toHaveCount(0);
 await page.getByRole('navigation',{name:/Páginas de/}).getByRole('button',{name:'Inventário',exact:true}).click();
 await page.getByRole('button',{name:'Criar recipiente',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo recipiente',exact:true});
 await novo.getByLabel('Nome',{exact:true}).fill('Cofre de Sildar');await novo.getByRole('button',{name:'Salvar',exact:true}).click();
 await page.getByRole('navigation',{name:/Páginas de/}).getByRole('button',{name:'Comércio',exact:true}).click();
 await expect(page.getByRole('region',{name:'Recipientes',exact:true}).getByRole('button',{name:'Abrir Cofre de Sildar',exact:true})).toBeVisible();
 await page.goto('?demo=jogador');await expect(page.getByRole('navigation',{name:/^(Menu principal|Navegação mobile)$/})).toBeVisible();
 await expect(page.getByText('Cofre de Sildar')).toHaveCount(0);
});

test('recipiente do Compêndio num encontro: vincular, coletar do mesmo recipiente sem copiar, e o conteúdo some do original',async({page})=>{
 test.setTimeout(120000);
 await page.goto('?demo=mestre&nuvem=1');await expect(page.getByRole('heading',{name:campaignName,exact:true})).toBeVisible();
 await criarRegistro(page,'Locais','Masmorra');await abrirRegistro(page,'Locais','Masmorra');
 await page.getByRole('region',{name:'Recipientes',exact:true}).getByRole('button',{name:'Criar recipiente',exact:true}).click();
 const novo=page.getByRole('dialog',{name:'Novo recipiente',exact:true});await novo.getByLabel('Nome',{exact:true}).fill('Baú da masmorra');await novo.getByRole('button',{name:'Salvar',exact:true}).click();
 await page.getByRole('button',{name:'Abrir Baú da masmorra',exact:true}).click();
 const bau=page.getByRole('dialog',{name:'Baú da masmorra',exact:true});
 await bau.getByRole('button',{name:'Adicionar item',exact:true}).click();
 const busca=page.getByRole('dialog',{name:'Adicionar item a Baú da masmorra',exact:true});
 await busca.getByLabel('Adicionar item a Baú da masmorra').fill('espada longa');await busca.getByRole('button',{name:/^Adicionar Espada longa$/i}).click();await page.keyboard.press('Escape');
 await expect(bau.getByRole('listitem',{name:'Espada longa',exact:true})).toBeVisible();
 // um recipiente não tem ações comerciais: sem preço na lista; a ação é receber itens e, com seleção, transferir
 await expect(bau.getByRole('button',{name:'Receber itens',exact:true})).toBeVisible();await expect(bau.getByText('15 po')).toHaveCount(0);
 await bau.getByRole('button',{name:'Fechar',exact:true}).click();
 await navigate(page,'Encontros');
 const enc=await criarEncontro(page,'Cripta');
 await enc.getByText('Recipientes',{exact:true}).first().click();
 await enc.getByRole('button',{name:'Vincular recipiente',exact:true}).click();
 await page.getByRole('dialog',{name:'Vincular recipiente',exact:true}).getByRole('button',{name:'Vincular Baú da masmorra',exact:true}).click();
 const secao=enc.getByRole('region',{name:'Recipiente Baú da masmorra',exact:true});
 await expect(secao).toBeVisible();
 const coletar=secao.getByRole('button',{name:'Coletar Espada longa de Baú da masmorra',exact:true});
 await expect(coletar).toBeEnabled();await coletar.click();
 await expect(secao.getByText('Vazio.')).toBeVisible();                          // saiu do recipiente original
 await enc.getByText('Tesouros gerais',{exact:true}).first().click();
 await expect(enc.getByRole('region',{name:'Tesouros gerais',exact:true}).getByText(/Espada longa/).first()).toBeVisible();   // virou recompensa do encontro, pronta para distribuir
 // a consulta do local continua aberta na aba Locais (no celular, a consulta é uma página): ela deve ter se atualizado sozinha
 if(movel(page))await abrirRegistro(page,'Locais','Masmorra');else await page.getByRole('tab',{name:'Locais',exact:true}).click();
 await expect(page.getByRole('region',{name:'Recipientes',exact:true}).getByText('0 itens')).toBeVisible();
});
