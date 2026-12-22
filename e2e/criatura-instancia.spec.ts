import { criarEncontro, test, expect, navigate, campaignName, expectNoHorizontalOverflow, comecarCombate } from './fixtures';

// Ficha de combate da criatura em jogo (modo nuvem de demonstração, servidor falso): controles só na instância, independentes
// entre si, os mesmos nos Encontros, na Iniciativa e na aba própria.
test('Criatura instanciada: controles de combate independentes e sincronizados', async ({ page }, info) => {
  test.setTimeout(150_000);
  const mobile = (page.viewportSize()?.width ?? 1440) <= 700;
  await page.goto('?demo=mestre&nuvem=1');
  await expect(page.getByRole('heading', { name: campaignName, exact: true })).toBeVisible();
  await navigate(page, 'Encontros');
  const encontro = await criarEncontro(page, 'Teia');
  await encontro.getByRole('button', { name: 'Adicionar criatura', exact: true }).click();
  const adicionar = page.getByRole('dialog', { name: 'Adicionar criatura', exact: true });
  await adicionar.getByLabel('Quantidade').first().fill('2');
  await adicionar.getByLabel('Buscar monstro').fill('aranha gigante');
  // a consulta ao catálogo não tem controles de combate
  await adicionar.getByRole('button', { name: 'Consultar Aranha Gigante', exact: true }).click();
  const catalogo = page.getByRole('dialog', { name: 'Ficha de Aranha Gigante', exact: true });
  await expect(catalogo.getByText('Aranha Gigante', { exact: true }).first()).toBeVisible();
  await expect(catalogo.getByRole('button', { name: 'Aplicar dano' })).toHaveCount(0);
  await catalogo.getByRole('button', { name: 'Fechar', exact: true }).click();
  await adicionar.getByLabel('Buscar monstro').fill('aranha gigante');
  await adicionar.getByRole('button', { name: 'Adicionar Aranha Gigante do Bestiário', exact: true }).click();
  if (await page.getByRole('button', { name: 'Adicionar ao combate' }).count()) await page.getByRole('button', { name: 'Adicionar ao combate' }).click();

  // computador: a ficha abre no painel de consulta, ao lado do encontro; celular: como página, com Voltar
  const painel = page.getByRole('complementary', { name: 'Painel de consulta' });
  const abrir = async (nome: string) => {
    await encontro.getByRole('button', { name: `Abrir ficha completa de ${nome}` }).click();
    const d = mobile ? page.getByRole('region', { name: 'Resumo da criatura' }) : painel;
    await expect(d.getByRole('heading', { name: nome, exact: true })).toBeVisible();
    await expect(d.getByRole('button', { name: 'Aplicar dano' })).toBeVisible();
    if (!mobile) await expect(encontro).toBeVisible();   // o encontro continua na área principal
    return d;
  };
  const fechar = async () => {
    if (mobile) await page.locator('.mobile-topbar').getByRole('button', { name: 'Voltar', exact: true }).click();
    else await painel.getByRole('button', { name: 'Fechar consulta', exact: true }).click();
    await expect(encontro).toBeVisible();
  };
  let ficha = await abrir('Aranha Gigante 1');
  await ficha.getByLabel('Quantidade de pontos de vida').fill('6');
  await ficha.getByRole('button', { name: 'Aplicar dano' }).click();
  await expect(ficha.getByTestId('ficha-pv')).toHaveText('20 / 26');
  await ficha.getByRole('button', { name: /PV temp\. 0/ }).click();
  await page.getByLabel('Novo valor de PV temporários').fill('5');
  await page.getByRole('button', { name: 'Definir', exact: true }).click();
  await expect(ficha.getByTestId('ficha-pv-temp')).toHaveText('+5 temporários');
  await page.screenshot({ path: info.outputPath('01-ficha-no-encontro.png') });
  await fechar();
  ficha = await abrir('Aranha Gigante 2');
  await expect(ficha.getByTestId('ficha-pv')).toHaveText('26 / 26');
  await fechar();

  await encontro.getByRole('button', { name: 'Iniciar encontro', exact: true }).click();
  await page.getByRole('button', { name: 'Iniciar com combate', exact: true }).click();
  await navigate(page, 'Iniciativa');
  await comecarCombate(page);
  const pv = page.getByLabel('PV de Aranha Gigante 1', { exact: true });
  await expect(pv).toContainText('PV 20/26');
  await page.getByLabel('Quantidade de dano ou cura de Aranha Gigante 1', { exact: true }).fill('7');
  await page.getByRole('button', { name: 'Causar dano a Aranha Gigante 1', exact: true }).click();
  await expect(pv).toContainText('PV 18/26');   // os 5 temporários absorvem primeiro
  await expect(page.getByLabel('PV de Aranha Gigante 2', { exact: true })).toContainText('PV 26/26');
  await page.screenshot({ path: info.outputPath('02-iniciativa.png') });

  await navigate(page, 'Encontros');
  if (!(await encontro.isVisible())) await page.getByRole('button', { name: 'Abrir encontro Teia' }).click();
  ficha = await abrir('Aranha Gigante 1');
  await expect(ficha.getByTestId('ficha-pv')).toHaveText('18 / 26');
  // com a criatura em combate, o que se faz nos Encontros grava no combate
  await ficha.getByLabel('Quantidade de pontos de vida').fill('3');
  await ficha.getByRole('button', { name: 'Aplicar dano' }).click();
  await expect(ficha.getByTestId('ficha-pv')).toHaveText('15 / 26');
  if (mobile) {   // no celular não há abas: o menu não oferece abri-las
    await page.screenshot({ path: info.outputPath('03-ficha-em-combate.png') });
    await expectNoHorizontalOverflow(page);
    return;
  }
  // "expandir" leva a ficha do painel para a área principal
  await painel.getByRole('button', { name: 'Maximizar', exact: true }).click();
  await expect(painel).toHaveCount(0);
  const resumo = page.getByRole('region', { name: 'Resumo da criatura' });
  await expect(resumo.getByTestId('ficha-pv')).toHaveText('15 / 26');
  await expect(resumo.getByRole('heading', { name: 'Aranha Gigante 1', exact: true })).toBeVisible();
  await resumo.getByRole('button', { name: 'Aplicar dano' }).click();
  await expect(resumo.getByTestId('ficha-pv')).toHaveText('14 / 26');
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('03-aba-propria.png') });
  await navigate(page, 'Iniciativa');
  await expect(pv).toContainText('PV 14/26');
  // a outra instância no painel de consulta, ao lado do combate
  await page.getByRole('button', { name: 'Consultar Aranha Gigante 2' }).click();
  // no computador o painel abre direto na ficha da instância; o pop-up de consulta rápida é do celular
  if (mobile) await page.getByRole('dialog', { name: 'Consulta rápida de Aranha Gigante 2' }).getByRole('button', { name: 'Abrir ficha completa' }).click();
  await expect(painel.getByTestId('ficha-pv')).toHaveText('26 / 26');
  await painel.getByRole('button', { name: 'Aplicar dano' }).click();
  await expect(painel.getByTestId('ficha-pv')).toHaveText('25 / 26');
  await expect(page.getByLabel('PV de Aranha Gigante 2', { exact: true })).toContainText('PV 25/26');
  await expectNoHorizontalOverflow(page);
  await page.screenshot({ path: info.outputPath('04-painel-ao-lado-do-combate.png') });
});
