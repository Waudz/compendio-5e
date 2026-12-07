-- Desfaz a 0042: remove só a função; nenhum dado é apagado (os PV e a reserva já gravados continuam).
drop function if exists public.curar_com_maos(uuid, uuid, integer, text, uuid);
