/** Descrição de item em parágrafos, com o texto das regras intacto: o mesmo componente no catálogo, no inventário, na entrega e no loot. */
const INICIO_DE_ASSUNTO = /^(Maldição|Sintonização|Quando |Com a palavra|Enquanto |Num 20|Se você|Depois |Uma vez |Você pode usar uma ação|A espada|O item recupera|Propriedade)/;

/** Mantém quebras já escritas; num bloco corrido, abre parágrafo a cada novo assunto ou quando o trecho fica longo. */
export function paragrafosDoItem(texto: string): string[] {
  return texto.split(/\n+/).flatMap(bloco => {
    const saida: string[] = [];
    for (const frase of bloco.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú"“])/)) {
      const atual = saida[saida.length - 1];
      if (atual === undefined || atual.length >= 320 || (atual.length >= 90 && INICIO_DE_ASSUNTO.test(frase))) saida.push(frase);
      else saida[saida.length - 1] = `${atual} ${frase}`;
    }
    return saida;
  }).map(p => p.trim()).filter(Boolean);
}

export function TextoDeItem({ texto, className }: { texto: string; className?: string }) {
  return <div className={className}>{paragrafosDoItem(texto).map((p, i) => <p key={i}>{p}</p>)}</div>;
}
