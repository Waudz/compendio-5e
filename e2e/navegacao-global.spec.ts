import {test,expect,openDemo,navigate} from './fixtures';
import type {Page} from '@playwright/test';
const desktop=(page:Page)=>(page.viewportSize()?.width??0)>700;
async function itens(page:Page){
 await openDemo(page);await navigate(page,'Compêndio');
 const regras=page.getByRole('group',{name:'Áreas do Compêndio'}).getByRole('button',{name:'Regras',exact:true});
 if(await regras.count())await regras.click();
 await page.getByRole('button',{name:/^Itens /}).click();
 await page.getByRole('searchbox',{name:'Pesquisar no Compêndio'}).fill('adaga');
}
const adaga=(page:Page)=>page.locator('.cd-card-main').filter({hasText:/^Adaga/}).first();
test('clique na lista abre a página na própria aba; Voltar devolve a lista com a pesquisa',async({page})=>{
 await itens(page);
 await adaga(page).click();await expect(page.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 if(desktop(page)){await expect(page.locator('.flexlayout__tabset')).toHaveCount(1);await expect(page.getByRole('complementary',{name:'Painel de consulta'})).toHaveCount(0);}
 await page.goBack();await expect(page.getByRole('searchbox',{name:'Pesquisar no Compêndio'})).toHaveValue('adaga');
 await page.goBack();await expect(page.getByRole('heading',{name:'Compêndio',exact:true})).toBeVisible();
 // Avançar é da aba atual (botão da barra do grupo); o Avançar do navegador não troca de aba
 if(desktop(page)){
  await page.getByRole('button',{name:'Avançar na aba'}).dispatchEvent('click');await expect(page.getByRole('searchbox',{name:'Pesquisar no Compêndio'})).toHaveValue('adaga');
  await page.getByRole('button',{name:'Avançar na aba'}).dispatchEvent('click');await expect(page.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 }
});
test('contexto na ordem aprovada: Abrir e painel lateral',async({page})=>{
 test.skip(!desktop(page),'Abas e painel pertencem ao desktop.');
 await itens(page);await adaga(page).click({button:'right'});
 await expect(page.getByRole('menu').getByRole('menuitem')).toHaveText(['Abrir','Abrir no painel lateral','Abrir em nova guia','Editar nesta campanha','Fixar item']);
 await page.getByRole('menuitem',{name:'Abrir no painel lateral',exact:true}).click();
 const painel=page.getByRole('complementary',{name:'Painel de consulta'});
 await expect(painel.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 await expect(page.locator('.flexlayout__tabset')).toHaveCount(1);
 await painel.getByRole('button',{name:'Fechar consulta',exact:true}).click();
 await expect(painel).toHaveCount(0);
});
test('Ctrl e botão do meio abrem no painel lateral',async({page})=>{
 test.skip(!desktop(page),'Gestos de mouse no desktop.');
 await itens(page);await adaga(page).click({modifiers:['Control']});
 const painel=page.getByRole('complementary',{name:'Painel de consulta'});
 await expect(painel.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 await expect(page.locator('.flexlayout__tabset')).toHaveCount(1);
 await painel.getByRole('button',{name:'Fechar consulta',exact:true}).click();
 await adaga(page).click({button:'middle'});
 await expect(painel.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 await expect(page.locator('.flexlayout__tab_button')).toHaveCount(1);
});
