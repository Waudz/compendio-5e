import AxeBuilder from '@axe-core/playwright';
import {test,expect,openDemo,navigate,expectNoHorizontalOverflow} from './fixtures';
import type {Page,Locator} from '@playwright/test';
// o contador de novidades entra no mesmo título: o cartão é achado pelo começo do nome acessível
const portal=(page:Page,name:string)=>page.locator('.compendio-portal').and(page.getByRole('button',{name:new RegExp('^'+name+' ')}));
/** Volta como outro usuário depois da primeira visita: a área de trabalho de cada um é restaurada onde estava (por isso não vale `openDemo`, que exige o Início). */
async function reabrir(page:Page,role:'mestre'|'jogador'){await page.goto(`?demo=${role}`);await expect(page.getByRole('navigation',{name:/^(Menu principal|Navegação mobile)$/})).toBeVisible();}
async function home(page:Page){await navigate(page,'Compêndio');if(await page.locator('.cd-page:not(.cd-home)').filter({visible:true}).count())await page.getByRole('button',{name:(page.viewportSize()?.width??1440)<=700?'Voltar':'Voltar na aba',exact:true}).dispatchEvent('click');}
async function campaign(page:Page){const tab=page.getByRole('group',{name:'Áreas do Compêndio'}).getByRole('button',{name:'Campanha',exact:true}).filter({visible:true});if(await tab.count())await tab.first().click({timeout:3000}).catch(()=>{});}
async function create(page:Page,category:string,title:string,publish=true,secret=''){
 await home(page);await campaign(page);await portal(page,category).click();if(category==='Personagens'){await page.getByRole('button',{name:'Criar',exact:true}).click();await page.getByRole('menuitem',{name:'Criar NPC',exact:true}).click();}else await page.getByRole('button',{name:category==='Documentos'?'Criar documento':'Criar local',exact:true}).click();
 const doc=category==='Documentos';const form=page.getByRole('dialog',{name:doc?'Novo documento':category==='Personagens'?'Novo NPC':'Novo registro',exact:true});await form.getByRole('textbox',{name:'Nome',exact:true}).fill(title);if(category==='Personagens'){await form.getByRole('button',{name:'Mais campos',exact:true}).click();await form.getByText('Só mestre',{exact:true}).click();}else{const conteudo=doc?form.getByRole('group',{name:'Conteúdo',exact:true}).getByRole('textbox'):form.getByRole('group',{name:'Descrição compartilhada',exact:true}).getByRole('textbox');await conteudo.fill('Descrição pública de '+title);}await form.getByRole('group',{name:doc?'Anotações privadas do mestre':'Notas do mestre',exact:true}).getByRole('textbox').fill(secret);await form.getByRole('button',{name:'Salvar',exact:true}).click();await expect(form).toBeHidden();await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();
 const registro=page.locator('.cd-record-page, [data-testid="locais"]').filter({has:page.getByRole('heading',{name:title,exact:true})});
 // documentos têm uma decisão só: liberar
 if(publish&&doc){await registro.getByRole('button',{name:'Mais ações do registro',exact:true}).click();await page.getByRole('menuitem',{name:'Liberar documento',exact:true}).click();
  // a liberação é uma ação do menu: depois de liberar, o mesmo menu oferece retirá-la
  await registro.getByRole('button',{name:'Mais ações do registro',exact:true}).click();await expect(page.getByRole('menuitem',{name:'Retirar liberação',exact:true})).toBeVisible();await page.keyboard.press('Escape');}
 else if(publish)await revealAll(registro);
}
/** Torna o registro visível aos jogadores pelo editor: "Aparece para os jogadores" e todos os campos liberados. */
async function revealAll(record:Locator){const page=record.page();await record.getByRole('button',{name:/^Editar( identidade| registro)?$/}).or(page.locator('.ficha-cabecalho').getByRole('button',{name:/^Editar( identidade| registro)?$/})).filter({visible:true}).first().click();const editor=page.getByRole('dialog',{name:/^Editar (registro|NPC)$/});
 const aparece=editor.getByRole('switch',{name:/Aparece para os jogadores/});await expect(aparece).toBeVisible();if(await aparece.getAttribute('aria-checked')!=='true')await aparece.click();
 await editor.getByRole('button',{name:'Mostrar tudo',exact:true}).click();
 await editor.getByRole('button',{name:'Salvar',exact:true}).click();await expect(editor).toBeHidden();}
/** No computador o controle "Voltar na aba" fica só para leitores de tela (o gesto visual é Alt+Seta): aciona-se direto. */
async function voltarNaAba(page:Page){await page.getByRole('button',{name:'Voltar na aba',exact:true}).dispatchEvent('click');}
/** Sai de uma consulta aberta pela lista: no computador é a carta; no celular, uma página. */
async function sairDaConsulta(page:Page){if((page.viewportSize()?.width??0)<=700)await page.getByRole('button',{name:'Voltar',exact:true}).click();else await voltarNaAba(page);}

test('largura do painel: duas áreas largas, abas em dois grupos e no celular',async({page},info)=>{
 await openDemo(page,'mestre');await navigate(page,'Compêndio');const root=page.locator('.cd-home');await expect(root).toBeVisible();
 const width=await root.evaluate(el=>el.clientWidth-parseFloat(getComputedStyle(el).paddingLeft)-parseFloat(getComputedStyle(el).paddingRight));
 await expect(root).toHaveAttribute('data-wide',String(width>=760));
 if(width>=760){const a=await page.getByRole('region',{name:'Campanha',exact:true}).boundingBox(),b=await page.getByRole('region',{name:'Regras',exact:true}).boundingBox();expect(a!.x).toBeLessThan(b!.x);expect(Math.abs(a!.y-b!.y)).toBeLessThan(2);}
 else {await page.getByRole('button',{name:'Regras',exact:true}).click();await expect(portal(page,'Magias')).toBeVisible();}
 if((page.viewportSize()?.width??0)>700){await page.getByRole('navigation',{name:'Menu principal'}).getByRole('button',{name:'Bestiário',exact:true}).click({modifiers:['Control']});await expect(page.getByRole('complementary',{name:'Painel de consulta'})).toBeVisible();await expect(root).toHaveAttribute('data-wide',String((await root.evaluate(el=>el.clientWidth-parseFloat(getComputedStyle(el).paddingLeft)-parseFloat(getComputedStyle(el).paddingRight)))>=760));
  await page.getByRole('searchbox',{name:'Pesquisar em todo o Compêndio'}).fill('rapieira');await page.locator('.cd-result').filter({hasText:'Rapieira'}).first().click({button:'right'});await page.getByRole('menuitem',{name:'Abrir no painel lateral',exact:true}).click();
  const painel=page.getByRole('complementary',{name:'Painel de consulta'});await expect(painel.getByRole('heading',{name:'Rapieira',exact:true})).toBeVisible();
  await expect(painel).toHaveCount(1);
  const p=(await painel.boundingBox())!,t=(await page.locator('.workspace-principal').boundingBox())!;
  expect(p.x).toBeGreaterThanOrEqual(t.x+t.width-1);   // o painel fica ao lado da área principal, nunca sobre ela
  await painel.getByRole('button',{name:'Fechar consulta'}).click();await expect(painel).toBeHidden();await expect(page.getByRole('searchbox',{name:'Pesquisar em todo o Compêndio'})).toHaveValue('rapieira');}
 await expectNoHorizontalOverflow(page);await info.attach('home-por-painel',{body:await page.screenshot(),contentType:'image/png'});
});

test('pesquisa global ignora acentos, abre página própria e mantém consulta ao retornar',async({page})=>{
 await openDemo(page,'mestre');await create(page,'Locais','Julkoun');
 // O registro recém-criado não fica selecionado em outra aba: esta prova é do retorno da consulta.
 if((page.viewportSize()?.width??0)<=700)await page.getByRole('button',{name:'Voltar',exact:true}).click();
 else await voltarNaAba(page);
 await home(page);
 const rules=page.getByRole('group',{name:'Áreas do Compêndio'}).getByRole('button',{name:'Regras',exact:true}).filter({visible:true});if(await rules.count())await rules.click();
 const search=page.getByRole('searchbox',{name:'Pesquisar em todo o Compêndio',exact:true});await search.fill('JÚLKOÙN');await expect(page.getByRole('heading',{name:'Campanha · Locais',exact:true})).toBeVisible();await page.locator('.cd-result').filter({hasText:'Julkoun'}).click();await expect(page.getByRole('heading',{name:'Julkoun',exact:true})).toBeVisible();
 await sairDaConsulta(page);
 await expect(search).toHaveValue('JÚLKOÙN');await search.fill('rapieira');await expect(page.getByRole('heading',{name:'Regras · Itens',exact:true})).toBeVisible();await expect(page.locator('.cd-result').filter({hasText:'Rapieira'})).toBeVisible();await expectNoHorizontalOverflow(page);
});

test('NPC narrativo, vínculos bidirecionais, segredo e notificações por usuário',async({page},info)=>{
 test.setTimeout(60000);
 await openDemo(page,'mestre');await create(page,'Personagens','Aldren',false,'SEGREDO DO MESTRE');await create(page,'Locais','Julkoun');
 await page.getByRole('button',{name:/^Editar( identidade| registro)?$/}).click();const editorDoLocal=page.getByRole('dialog',{name:'Editar registro',exact:true});await editorDoLocal.getByRole('button',{name:'Vincular registro',exact:true}).click();const link=editorDoLocal.getByRole('group',{name:'Vincular registro',exact:true});await link.getByRole('searchbox',{name:'Pesquisar registro',exact:true}).fill('ÁLDRÉN');await link.getByRole('list',{name:'Resultados de registros'}).getByRole('button',{name:'Aldren NPC',exact:true}).click();await link.getByRole('combobox',{name:'Tipo de relação',exact:true}).selectOption({label:'Habitante'});await link.getByRole('checkbox',{name:'Revelar este vínculo aos jogadores'}).check();await link.getByRole('button',{name:'Vincular',exact:true}).click();await expect(link).toBeHidden();await editorDoLocal.getByRole('button',{name:'Salvar',exact:true}).click();await expect(editorDoLocal).toBeHidden();
 const current=page.locator('.cd-record-page, [data-testid="locais"]').filter({has:page.getByRole('heading',{name:'Julkoun',exact:true})});await expect(page.getByRole('heading',{name:/^Personagens \(1\)/}).filter({visible:true})).toBeVisible();await expect(page.getByRole('button',{name:/^Aldren/}).filter({visible:true}).first()).toBeVisible();
 await reabrir(page,'jogador');await navigate(page,'Compêndio');await campaign(page);await portal(page,'Locais').click();if(await page.getByRole('button',{name:'Todos os locais',exact:true}).isVisible())await page.getByRole('button',{name:'Todos os locais',exact:true}).click();await page.locator('.cd-card-main').filter({hasText:'Julkoun'}).click();await expect(page.getByRole('heading',{name:'Julkoun',exact:true})).toBeVisible();await expect(page.getByText('SEGREDO DO MESTRE',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:/^Aldren(?: |$)/})).toHaveCount(0);
 await reabrir(page,'mestre');await navigate(page,'Compêndio');await campaign(page);await portal(page,'Personagens').click();await page.locator('.cd-card-main').filter({hasText:'Aldren'}).click();const npc=page.locator('.cd-record-page, [role=dialog][aria-label="Consulta do Compêndio"]').filter({has:page.getByRole('heading',{name:'Aldren',exact:true})}).first().or(page.getByRole('region',{name:'Detalhes de Aldren'})).first();await expect(npc.getByRole('button',{name:'Julkoun',exact:true}).first()).toBeVisible();await expect(npc.getByRole('heading',{name:'Relacionados',exact:true})).toHaveCount(0);await revealAll(npc);
 await create(page,'Documentos','Carta de Dain');await reabrir(page,'jogador');await navigate(page,'Compêndio');await campaign(page);await expect(portal(page,'Documentos').locator('.cd-badge')).toHaveText('1 novidade');await page.getByRole('button',{name:/^Notificações,/}).filter({visible:true}).click();const notices=page.getByRole('dialog',{name:'Notificações',exact:true});await notices.locator('.cd-notice-link').filter({hasText:'Carta de Dain'}).click();await expect(page.getByRole('heading',{name:'Carta de Dain',exact:true})).toBeVisible();await page.reload();await navigate(page,'Compêndio');await campaign(page);await expect(portal(page,'Documentos').locator('.cd-badge')).toHaveCount(0);await expectNoHorizontalOverflow(page);
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations).toEqual([]);await info.attach('compendio-final',{body:await page.screenshot(),contentType:'image/png'});
});


test('marcar todas como lidas persiste após recarregar e atualiza Descobertas',async({page},info)=>{
 await openDemo(page,'mestre');await create(page,'Documentos','Carta um');await create(page,'Documentos','Carta dois');
 await reabrir(page,'jogador');await navigate(page,'Compêndio');await campaign(page);
 await expect(portal(page,'Documentos').locator('.cd-badge')).toHaveText('2 novidades');
 await page.getByRole('button',{name:/^Notificações,/}).filter({visible:true}).click();
 const dialog=page.getByRole('dialog',{name:'Notificações',exact:true});
 await dialog.getByRole('button',{name:'Marcar todas como lidas',exact:true}).click();
 await expect(dialog.getByRole('button',{name:'Marcar todas como lidas',exact:true})).toHaveCount(0);
 await expect(dialog.getByText('Não lida',{exact:true})).toHaveCount(0);await expect(dialog.getByText(/^Nova descoberta ·/)).toHaveCount(2);
 await info.attach('notificacoes-lidas',{body:await page.screenshot(),contentType:'image/png'});
 await page.reload();await navigate(page,'Compêndio');await campaign(page);
 await expect(portal(page,'Documentos').locator('.cd-badge')).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Notificações',exact:true}).filter({visible:true})).toBeVisible();
 await expectNoHorizontalOverflow(page);
});

test('relação com personalizada: inversa no outro registro e relação personalizada preservada na edição',async({page})=>{
 test.setTimeout(90000);
 // vínculos de personagem com personagem estão desligados (decisão de 15/12): a relação própria vale entre NPC e local
 await openDemo(page,'mestre');await create(page,'Personagens','Aldren',false);await create(page,'Personagens','Mira',false);
 await page.getByRole('button',{name:/^Editar( identidade| registro)?$/}).first().click();
 const editorNpc=page.getByRole('dialog',{name:'Editar NPC',exact:true});await editorNpc.getByRole('button',{name:/^(\+ Relacionar alguém|Relacionados)/}).click();await editorNpc.getByRole('button',{name:'Vincular registro',exact:true}).click();
 const proibido=editorNpc.getByRole('group',{name:'Vincular registro',exact:true});await proibido.getByRole('searchbox',{name:'Pesquisar registro',exact:true}).fill('Aldren');
 await expect(proibido.getByRole('list',{name:'Resultados de registros'}).getByRole('button',{name:'Aldren NPC',exact:true})).toHaveCount(0);
 await editorNpc.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(editorNpc).toBeHidden();
 await create(page,'Locais','Julkoun');
 const editar=()=>page.getByRole('button',{name:/^Editar( identidade| registro)?$/}).first().click();
 const editor=page.getByRole('dialog',{name:'Editar registro',exact:true});
 await editar();await editor.getByRole('button',{name:'Vincular registro',exact:true}).click();const link=editor.getByRole('group',{name:'Vincular registro',exact:true});
 await link.getByRole('searchbox',{name:'Pesquisar registro',exact:true}).fill('Mira');await link.getByRole('list',{name:'Resultados de registros'}).getByRole('button',{name:'Mira NPC',exact:true}).click();
 const tipo=link.getByRole('combobox',{name:'Tipo de relação',exact:true});
 await tipo.selectOption({label:'Personalizada…'});await link.getByRole('textbox',{name:'Relação',exact:true}).fill('Tutela');await link.getByRole('textbox',{name:'Relação inversa',exact:true}).fill('Tutelado por');
 await link.getByRole('button',{name:'Vincular',exact:true}).click();await editor.getByRole('button',{name:'Salvar',exact:true}).click();await expect(editor).toBeHidden();
 // reabrir o editor preserva a relação personalizada (o vínculo guardado aparece com o nome que o mestre deu)
 await editar();const guardado=editor.getByRole('region',{name:'Visibilidade dos vínculos',exact:true}).getByRole('listitem').filter({hasText:'Mira'});await expect(guardado).toContainText('Tutela');
 await editor.getByRole('button',{name:'Salvar',exact:true}).click();await expect(editor).toBeHidden();
 // no local, a pessoa vinculada aparece na lista de personagens; na pessoa, o local mostra a relação inversa
 await expect(page.getByRole('button',{name:/^Mira/}).filter({visible:true}).first()).toBeVisible();
 await page.getByRole('button',{name:/^Mira/}).filter({visible:true}).first().click();await expect(page.getByRole('heading',{name:'Mira',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:/^Julkoun/}).filter({visible:true}).first()).toContainText('Tutelado por');
});
