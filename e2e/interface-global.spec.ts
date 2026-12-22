import AxeBuilder from '@axe-core/playwright';
import {test,expect,openDemo,navigate,expectNoHorizontalOverflow, alternarPrevia } from './fixtures';
import type {Page} from '@playwright/test';
async function campanha(page:Page){await navigate(page,'Compêndio');const area=page.getByRole('button',{name:'Campanha',exact:true});if(await area.count())await area.click();}
async function criar(page:Page){
 await campanha(page);await page.getByRole('button',{name:/^Personagens /}).click();
 await page.getByRole('button',{name:'Criar',exact:true}).click();await page.getByRole('menuitem',{name:'Criar NPC',exact:true}).click();
 const form=page.getByRole('dialog',{name:'Novo NPC',exact:true});await expect(form).toBeFocused();
 await expect(form.getByRole('textbox',{name:'Nome',exact:true})).not.toBeFocused();
 await form.getByRole('textbox',{name:'Nome',exact:true}).fill('Varyn');await form.getByRole('button',{name:'Mais campos'}).click();await form.getByText('Nome de exibição',{exact:true}).click();await form.getByRole('textbox',{name:'Nome público',exact:true}).fill('Mercador velado');
 await form.getByText('Só mestre',{exact:true}).click();await form.getByRole('group',{name:'Notas do mestre'}).getByRole('textbox').fill('SEGREDO INACESSIVEL');
 await expectNoHorizontalOverflow(page);
 return form;
}
test('formulário sem teclado automático, navegação única e cartões quadrados',async({page},info)=>{
 await openDemo(page);const form=await criar(page);await info.attach('formulario',{body:await page.screenshot({path:info.outputPath('formulario.png')}),contentType:'image/png'});
 await form.getByRole('button',{name:'Salvar',exact:true}).click();await expect(form).toBeHidden();await expect(page.getByRole('heading',{name:'Varyn',exact:true})).toBeVisible();
 // no computador o controle "Voltar na aba" fica só para leitores de tela (o gesto visual é Alt+Seta): aciona-se direto
 if((page.viewportSize()?.width??1440)>700)await page.getByRole('button',{name:'Voltar na aba',exact:true}).dispatchEvent('click');else await page.getByRole('button',{name:'Voltar',exact:true}).click();
 // a lista é o padrão; os cartões quadrados são a visão em grade
 await page.getByRole('button',{name:'Visualizar em grade',exact:true}).click();
 const card=page.locator('.cd-card-main').filter({hasText:'Varyn'});await expect(card).toBeVisible();
 // o retrato do cartão é quadrado (o cartão inteiro leva o texto embaixo)
 const box=await card.locator('.retrato-q').boundingBox();expect(box).not.toBeNull();expect(Math.abs(box!.height-box!.width)).toBeLessThanOrEqual(2);
 expect(await page.locator('.cd-page > .cd-back').count()).toBe(0);
 await expectNoHorizontalOverflow(page);
 expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);
 await info.attach('cartoes',{body:await page.screenshot({path:info.outputPath('cartoes.png')}),contentType:'image/png'});
});
test('prévia global mantém nome público em lista, carta e título da aba',async({page},info)=>{
 await openDemo(page);const form=await criar(page);
 // o registro aparece aos jogadores só pelo nome de exibição: o nome verdadeiro e as notas ficam ocultos
 await form.getByRole('switch',{name:/Aparece para os jogadores/}).click();
 const verNome=form.getByRole('switch',{name:'Jogadores veem Nome',exact:true});if(await verNome.getAttribute('aria-checked')==='true')await verNome.click();
 const verPublico=form.getByRole('switch',{name:/^Jogadores veem Nome (de exibição|público)/});if(await verPublico.count()&&await verPublico.getAttribute('aria-checked')!=='true')await verPublico.click();
 await form.getByRole('button',{name:'Salvar',exact:true}).click();await expect(form).toBeHidden();
 await alternarPrevia(page);
 await campanha(page);await page.getByRole('button',{name:/^Personagens /}).click();
 await expect(page.getByRole('button',{name:/^Mercador velado/})).toBeVisible();await expect(page.getByRole('button',{name:/^Varyn/})).toHaveCount(0);
 await page.locator('.cd-card-main').filter({hasText:'Mercador velado',visible:true}).click();await expect(page.getByRole('heading',{name:'Mercador velado',exact:true})).toBeVisible();
 await expect(page.locator('body')).not.toContainText('SEGREDO INACESSIVEL');await expect(page.getByRole('button',{name:'Mais ações do registro'})).toHaveCount(0);
 await expect(page.locator((page.viewportSize()?.width??1440)>700?'.workspace-tab-title':'.mobile-page-title').filter({hasText:'Varyn'})).toHaveCount(0);
 await expectNoHorizontalOverflow(page);expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);
 await info.attach('previa',{body:await page.screenshot({path:info.outputPath('previa.png')}),contentType:'image/png'});
 // no celular, com a página do registro aberta, a barra de cima some: a saída da visão de jogador é o aviso da própria página
 if((page.viewportSize()?.width??1440)<=700)await page.getByRole('button',{name:'Voltar ao modo mestre',exact:true}).click();else await alternarPrevia(page);
 await expect(page.locator('.previa-global-indicador')).toHaveCount(0);
});
