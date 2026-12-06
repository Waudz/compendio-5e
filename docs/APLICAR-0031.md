# Aplicar a 0031 (identidade e consumíveis)

Requer a 0030. Aditiva: nenhum dado é alterado.

1. Rodar `supabase/preflight/0031_conferir.sql`: `tem_0030` verdadeiro e `tem_0031` falso.
2. Aplicar `supabase/migrations/0031_identidade_e_cura.sql` no SQL Editor.
3. Repetir o preflight: `tem_0031` verdadeiro.
4. Publicar o aplicativo correspondente.

Sem ela, o aplicativo continua funcionando, mas salvar uma visibilidade diferente do padrão é recusado e curar outro personagem informa que falta a atualização.

Cura de outro personagem: o PV máximo é registrado quando quem controla o personagem abre a ficha.

Reversão: `supabase/rollback/0031_identidade_e_cura_down.sql` (recusada se alguém já tiver gravado visibilidade por campo).
