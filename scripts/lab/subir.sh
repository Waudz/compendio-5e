#!/usr/bin/env bash
# Laboratório local: sobe um Supabase descartável (Auth, REST, Postgres, Storage, Realtime)
# com TODAS as migrações do repositório, sem nenhum vínculo com o projeto de produção.
# Uso: bash scripts/lab/subir.sh   (depois: node scripts/lab/preparar.mjs)
set -euo pipefail
repo=$(cd "$(dirname "$0")/../.." && pwd)
export SUPABASE_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
if ! docker info >/dev/null 2>&1; then
  command -v dockerd >/dev/null || { echo "Docker não está disponível."; exit 1; }
  (nohup dockerd >/tmp/dockerd.log 2>&1 &); for _ in $(seq 30); do docker info >/dev/null 2>&1 && break; sleep 1; done
fi
cli=/tmp/compendio-lab-cli/node_modules/.bin/supabase
if [ ! -x "$cli" ]; then mkdir -p /tmp/compendio-lab-cli; npm i --prefix /tmp/compendio-lab-cli supabase@3.2.0 --silent; fi
mkdir -p /tmp/compendio-lab
if [ -f /tmp/compendio-lab/dir ] && [ -d "$(cat /tmp/compendio-lab/dir)" ]; then
  w=$(cat /tmp/compendio-lab/dir)
else
  w=$(mktemp -d /tmp/compendio-alpha-XXXXXX); echo "$w" > /tmp/compendio-lab/dir
  "$cli" init --workdir "$w" >/dev/null
  python3 "$repo/scripts/alpha/prepare-local.py" "$w"
  # sessões do laboratório duram 1 hora (o Alpha usa 60 s de propósito)
  sed -i 's/^jwt_expiry = 60$/jwt_expiry = 3600/' "$w/supabase/config.toml"
fi
"$cli" start --workdir "$w" -x studio,imgproxy,edge-runtime,logflare,vector,postgres-meta,supavisor >"$w/start.log" 2>&1 || { tail -40 "$w/start.log"; exit 1; }
"$cli" status --workdir "$w" --output json >/tmp/compendio-lab/status.json
echo "Supabase local pronto em http://127.0.0.1:54321 (estado: /tmp/compendio-lab/status.json)"
