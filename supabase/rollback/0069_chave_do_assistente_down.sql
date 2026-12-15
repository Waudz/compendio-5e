-- Reversão da 0069 (chave do assistente). Remove as funções e o schema privado com as chaves
-- e o registro de uso. Não toca em nada criado PELO assistente (monstros, itens e páginas ficam).
-- Depois de reverter, todo endereço de conector gerado deixa de funcionar.
begin;
drop function if exists public.assistant_call(text, text, jsonb);
drop function if exists public.assistant_key_create(uuid, text);
drop function if exists public.assistant_keys(uuid);
drop function if exists public.assistant_key_revoke(uuid, uuid);
drop function if exists public.assistant_capability();
drop schema if exists private_assistente cascade;
commit;
