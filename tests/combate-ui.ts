import { fireEvent, screen } from "@testing-library/react";
/** A busca de combatentes começa recolhida: abre pelo botão "Adicionar combatentes". */
export function abrirAdicionar() {
  const b = screen.queryByRole("button", { name: "Adicionar combatentes" }); if (b) fireEvent.click(b);
}
/** Marca um combatente na janela e confirma a inclusão. */
export async function adicionarDaJanela(rotulo: string) {
  if (!screen.queryByRole("dialog", { name: "Adicionar combatentes" })) abrirAdicionar();
  fireEvent.click(await screen.findByRole("checkbox", { name: `Selecionar ${rotulo}` }));
  fireEvent.click(screen.getByRole("button", { name: /^Adicionar \d+ ao combate$/ }));
}
export function abrirAvulso() {
  abrirAdicionar();
  if (!screen.queryByRole("form", { name: "Adicionar combatente" })) fireEvent.click(screen.getByRole("button", { name: "Combatente avulso" }));
}
export function abrirBusca(aba = "Todos") {
  abrirAdicionar();
  fireEvent.click(screen.getByRole("button", { name: aba }));
  fireEvent.change(screen.getByLabelText("Buscar combatentes"), { target: { value: "" } });
  fireEvent.focus(screen.getByLabelText("Buscar combatentes"));
}
export async function abrirEncontro(nome: string) {
  abrirBusca("Encontros preparados"); fireEvent.click(await screen.findByRole("button", { name: `Selecionar encontro ${nome}` }));
}
/** Remove um combatente pelo menu de reticências da linha. */
export function removerCombatente(nome: string) {
  fireEvent.click(screen.getByRole("button", { name: `Ações de ${nome}` })); fireEvent.click(screen.getByRole("menuitem", { name: "Remover da iniciativa" }));
}
/** Marca uma condição pela janela flutuante de condições. */
export function marcarCondicao(nome: string, condicao: string) {
  if (!screen.queryByRole("dialog", { name: `Condições de ${nome}` })) fireEvent.click(screen.getByRole("button", { name: `Adicionar condição a ${nome}` }));
  fireEvent.click(screen.getByRole("checkbox", { name: condicao }));
}
/** Cria um encontro pelo botão "Criar encontro" e dá o nome (a página abre já pedindo o nome). */
export function criarEncontro(nome: string) {
  fireEvent.click(screen.getAllByRole("button", { name: /Criar encontro/ })[0]);
  fireEvent.change(screen.getByLabelText("Novo nome"), { target: { value: nome } }); fireEvent.click(screen.getByRole("button", { name: "Salvar nome" }));
}
/** Sai da preparação: informa 10 em quem ainda não tem iniciativa e clica em "Iniciar combate". */
export function comecarCombate() {
  for (const campo of screen.queryAllByLabelText(/^(d20|Iniciativa) de /)) if (!(campo as HTMLInputElement).value) fireEvent.change(campo, { target: { value: "10" } });
  fireEvent.click(screen.getByRole("button", { name: "Iniciar combate" }));
}
