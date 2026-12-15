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

## Sessão simulada: mestre + 7 jogadores (tráfego)

```bash
node scripts/lab/povoar.mjs                     # 7 jogadores com ficha, 54 registros do Compêndio e encontros (volume da campanha real)
node scripts/lab/entrar.mjs --todos             # guarda o login dos 8 em /tmp/compendio-lab/<papel>.json
npx vite build --outDir /tmp/build && npx vite preview --port 5180 --strictPort --outDir /tmp/build &   # build de produção (o dev server recarrega ao editar)
PW_EXEC=/opt/pw-browsers/chromium node scripts/lab/carga.mjs 10 /tmp/resultado.json
```

Abre 8 navegadores (mestre na Iniciativa, jogadores na Ficha, cada um trocando de tela de vez em quando) e, por fora, faz o
que acontece na mesa: um jogador muda o PV a cada 20 s, o mestre grava o combate a cada 15 s e edita o Compêndio a cada
2 min. Mede tudo o que os navegadores recebem do Supabase, por rota, e projeta para 4 horas. Rode uma medição por vez
(duas ao mesmo tempo dividem a CPU e misturam o estado da campanha).
