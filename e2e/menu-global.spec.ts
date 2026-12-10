import {test, expect, openDemo, navigate} from './fixtures';
for (const role of ['mestre','jogador'] as const) {
  test(`Perfil ${role}: um só item no menu, preferências, formulários em janela e Sobre`, async ({page}) => {
    await openDemo(page, role);
    const mobile = (page.viewportSize()?.width ?? 1440) <= 700;
    await expect(page.getByRole('button',{name:'Configurações',exact:true})).toHaveCount(0);
    if (mobile) {
      await page.getByRole('navigation',{name:'Navegação mobile'}).getByRole('button',{name:'Menu',exact:true}).click();
      const menu = page.getByRole('region',{name:'Menu de navegação'});
      await expect(menu.getByRole('button',{name:'Sobre o Compêndio'})).toHaveCount(0);
      await menu.getByRole('button',{name:'Perfil',exact:true}).click();
    } else await page.getByRole('navigation',{name:'Menu principal'}).getByRole('button',{name:'Perfil',exact:true}).click();
    for (const secao of ['Conta','Preferências','Aplicativo','Sessão']) await expect(page.getByRole('region',{name:secao,exact:true})).toBeVisible();
    await expect(page.getByLabel('Novo e-mail')).toHaveCount(0);
    await page.getByRole('button',{name:/^Alterar senha/}).click();
    await expect(page.getByRole('dialog',{name:'Alterar senha'}).getByLabel('Nova senha',{exact:true})).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByLabel('Tema neste aparelho').selectOption('claro');
    await expect(page.locator('html')).toHaveAttribute('data-tema','claro');
    await page.getByRole('button',{name:'Sobre o Compêndio',exact:true}).click();
    await expect(page.getByRole('dialog',{name:'Sobre o Compêndio'}).getByRole('link',{name:'Repositório e documentação do projeto',exact:true})).toHaveAttribute('href','https://github.com/Waudz/compendio-5e');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button',{name:'Sair da conta'})).toBeVisible();
    await navigate(page, 'Início');
  });
}
