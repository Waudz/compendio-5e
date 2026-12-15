-- Desfaz a 0085: tira as funções e as colunas novas (o que o mestre liberou nesta etapa é perdido; o olho `visivel` da 0079 fica como está).
drop function if exists public.character_knowledge_set(uuid, uuid, text, text[], boolean);
drop function if exists public.character_knowledge_get(uuid, uuid);
alter table private_ficha.ciclo drop column if exists liberado;
alter table private_ficha.ciclo drop column if exists nivel;
