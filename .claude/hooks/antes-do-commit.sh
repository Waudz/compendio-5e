#!/bin/bash
# Hook PreToolUse (Bash): antes de `git commit`/`git push`, bloqueia arquivos privados ou segredos
# (o repo é público) e lembra de rodar `npm run check`.
cmd=$(jq -r '.tool_input.command // ""' 2>/dev/null)
case "$cmd" in *"git commit"*|*"git push"*) ;; *) exit 0;; esac
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
bad=$(git diff --cached --name-only 2>/dev/null | grep -E '(^|/)(ESCOPO|HISTORICO-ESCOPO|APLICAR-[0-9]+|memoria-consolidada)[^/]*$|(^|/)\.env($|\.local)|\.(pem|key)$|service[_-]?role')
if [ -n "$bad" ]; then
  echo "Bloqueado: arquivo privado ou segredo na área de commit (o repositório é público):" >&2
  echo "$bad" >&2
  echo "Planejamento e roteiros de migração ficam em /mnt/project-files/planejamento/, nunca no repo." >&2
  exit 2
fi
exit 0
