/** Foco automático ao abrir campos: só onde há mouse e teclado. No celular o teclado não deve abrir sozinho. */
export const focoAutomatico: boolean = typeof window === "undefined" || typeof window.matchMedia !== "function" || window.matchMedia("(hover: hover) and (pointer: fine)").matches;
