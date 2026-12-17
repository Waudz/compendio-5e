import type { ReactNode } from 'react';

/** Nome e raça de exibição (o que os outros jogadores veem em vez do real): recolhido por padrão, igual ao "Avançado" do conhecimento. */
export function SecaoDeExibicao({ titulo = 'Nome e raça de exibição', emUso, children }: { titulo?: string; /** Algum valor de exibição já foi escrito: o título avisa, para não ficar escondido. */ emUso?: boolean; children: ReactNode }) {
  return <details className="conhecimento-avancado secao-exibicao" style={{ gridColumn: "1 / -1" }}><summary>{titulo}{emUso && <span className="muted"> · em uso</span>}</summary><div className="cd-form">{children}</div></details>;
}
