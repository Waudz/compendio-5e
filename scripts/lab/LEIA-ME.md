# Laboratório local (testes com contas reais, sem produção)

Sobe uma cópia descartável do Supabase (Auth, REST, Postgres com RLS, Storage, Realtime) com todas
as migrações do repositório, cria as contas sintéticas **mestre** e **jogador** numa
"Campanha de Laboratório" e entra no app pela tela de login real. Nada aqui fala com o
projeto de produção: os roteiros recusam qualquer endereço que não seja `127.0.0.1`/`localhost`.

```bash
bash scripts/lab/subir.sh            # Docker + Supabase CLI 3.2.0 + migrações (≈15 s depois da 1ª vez)
node scripts/lab/preparar.mjs        # contas e campanha (idempotente; senha nova a cada execução)
VITE_SUPABASE_URL=http://127.0.0.1:54321 \
VITE_SUPABASE_ANON_KEY=$(node -p "require('/tmp/compendio-lab/contas.json').anonKey") \
  npx vite --port 5180 --strictPort &
PW_EXEC=/opt/pw-browsers/chromium node scripts/lab/entrar.mjs   # login real; estados em /tmp/compendio-lab/{mestre,jogador}.json
node scripts/lab/comercio.mjs        # opcional: 4 aventureiros com moedas variadas (troco, saldo insuficiente) para testar o comércio
```

`PW_EXEC` só é necessário onde o Chromium do Playwright está fora do lugar padrão (sessões do Claude na nuvem).
Senhas e estados de login ficam em `/tmp/compendio-lab/` (fora do repositório) e só valem no banco local.
Para outros roteiros abrirem o app já logados: `browser.newContext({storageState: '/tmp/compendio-lab/mestre.json'})`.

## Conector do assistente (migração 0069)

```bash
node scripts/assistente/empacotar.mjs   # núcleo → supabase/functions/assistente/nucleo.gen.js
node scripts/lab/assistente.mjs         # gera chave do mestre de teste e exercita todas as ferramentas (19 verificações)
# opcional, a função de verdade em Deno: copie supabase/functions/assistente para o diretório do laboratório
# ($(cat /tmp/compendio-lab/dir)/supabase/functions/) e rode `supabase functions serve --no-verify-jwt --workdir ...`
```
