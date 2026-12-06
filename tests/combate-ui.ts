import { fireEvent, screen } from "@testing-library/react";
/** A busca de combatentes começa recolhida: abre pelo botão "Adicionar combatentes". */
export function abrirAdicionar() {
  const b = screen.queryByRole("button", { name: "Adicionar combatentes" }); if (b) fireEvent.click(b);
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
