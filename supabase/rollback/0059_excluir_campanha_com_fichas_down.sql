-- Reverte a 0059: remove só a função. Nenhum dado foi alterado por ela.
drop function if exists public.delete_campaign(uuid);
