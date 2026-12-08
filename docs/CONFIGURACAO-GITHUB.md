# Desenvolvimento local e publicação no GitHub

O fluxo permanente é implementar e validar localmente, agrupar alterações relacionadas em commits e integrar à `main` por push normal. O GitHub mantém o código, o histórico, a documentação e a publicação.

## Validação e integração

1. Trabalhe na branch em uso. Execute testes direcionados durante a implementação.
2. Valide cada conjunto relevante localmente com checagem de tipos, build e os testes unitários, de integração e Playwright afetados. Confira interfaces no navegador em desktop e celular. Teste migrações em banco descartável.
3. Registre os resultados, atualize a branch em relação à `origin/main`, resolva conflitos e integre à `main` sem force push.
4. Confirme a execução de **Publicar versão de testes** e o deploy do GitHub Pages para o commit enviado.
5. Registre migrações no livro-razão em `supabase/migrations/LEIA-ME.md`. Mantenha o cliente compatível enquanto o banco hospedado aguarda migração.

## Workflows

| Workflow | Gatilho e finalidade |
|---|---|
| Publicar versão de testes | Push na `main` ou execução manual. Compila e verifica o artefato oficial antes de publicar no Pages. |
| Validar projeto | Manual. Executa build e testes, incluindo PGlite. |
| E2E e responsividade | Manual. Executa Playwright com seleção de matriz. |
| Alpha Supabase isolado | Manual. Validação de autenticação e RLS em ambiente isolado. |
| Preview experimental | Manual. Gera o artefato experimental isolado. |
| Coletar SRD 2014 para revisão | Manual. Gera material para revisão de catálogo. |

As configurações administrativas ficam sob responsabilidade do mantenedor. Preserve o bloqueio contra force push e a restrição do GitHub Pages à `main`. Verificações obrigatórias de PR ou requisitos de aprovação impedem a integração direta se a proteção vigente os exigir.
