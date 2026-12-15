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
test('consulta normal abre no painel lateral e Voltar do navegador só o fecha',async({page})=>{
 await itens(page);
 await adaga(page).click();await expect(page.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 if(desktop(page)){
  await expect(page.locator('.flexlayout__tabset')).toHaveCount(1);
  // o painel abre ao lado da lista: Voltar do navegador só o fecha; Maximizar leva a consulta para a área principal
  const painel=page.getByRole('complementary',{name:'Painel de consulta'});await expect(painel).toBeVisible();
  await page.goBack();await expect(painel).toBeHidden();await expect(page.getByRole('searchbox',{name:'Pesquisar no Compêndio'})).toHaveValue('adaga');
  await adaga(page).click();await painel.getByRole('button',{name:'Maximizar'}).click();await expect(painel).toBeHidden();await expect(page.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 }
 await page.goBack();await expect(page.getByRole('searchbox',{name:'Pesquisar no Compêndio'})).toHaveValue('adaga');
 await page.goBack();await expect(page.getByRole('heading',{name:'Compêndio',exact:true})).toBeVisible();
 // Avançar é da aba atual (botão da barra do grupo); o Avançar do navegador não troca de aba
 if(desktop(page)){
  await page.getByRole('button',{name:'Avançar na aba'}).click();await expect(page.getByRole('searchbox',{name:'Pesquisar no Compêndio'})).toHaveValue('adaga');
  await page.getByRole('button',{name:'Avançar na aba'}).click();await expect(page.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 }
});
test('contexto na ordem aprovada: Abrir, nova aba e painel lateral',async({page})=>{
 test.skip(!desktop(page),'Abas e painel pertencem ao desktop.');
 await itens(page);await adaga(page).click({button:'right'});
 await expect(page.getByRole('menu').getByRole('menuitem')).toHaveText(['Abrir','Abrir em nova aba','Abrir no painel lateral','Fixar item']);
 await page.getByRole('menuitem',{name:'Abrir no painel lateral',exact:true}).click();
 const painel=page.getByRole('complementary',{name:'Painel de consulta'});
 await expect(painel.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 await expect(page.locator('.flexlayout__tabset')).toHaveCount(1);
 await painel.getByRole('button',{name:'Fechar consulta',exact:true}).click();
 await expect(painel).toHaveCount(0);
});
test('Ctrl e botão do meio abrem aba no mesmo grupo',async({page})=>{
 test.skip(!desktop(page),'Gestos de mouse no desktop.');
 await itens(page);await adaga(page).click({modifiers:['Control']});
 await expect(page.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 await expect(page.locator('.flexlayout__tabset')).toHaveCount(1);
 await page.getByRole('tab',{name:'Itens',exact:true}).click();await adaga(page).click({button:'middle'});
 await expect(page.getByRole('heading',{name:'Adaga',exact:true})).toBeVisible();
 await expect(page.getByRole('tab',{name:/^Adaga/})).toHaveCount(1);
});
