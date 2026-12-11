# Compêndio 5e 2.0

Ferramenta gratuita de apoio à mesa de D&D 5e (regras de 2014), para mestre e jogadores. React, TypeScript e Vite; Supabase e GitHub Pages. Projeto de fãs, sem afiliação oficial. O aplicativo anterior (`rastreador-dnd`) permanece independente.

Site: https://waudz.github.io/compendio-5e/ (exige login).

Desenvolvido por [Waudz](https://github.com/Waudz).

## Documentação

- [Escopo](docs/ESCOPO.md): funcionalidades, regras, decisões, pendências e o que ficou para depois. **Leia antes de mudar qualquer coisa.**
- [Arquitetura](docs/ARQUITETURA.md): componentes, dados, permissões, persistência e testes.
- [Migrações do Supabase](supabase/migrations/LEIA-ME.md) e [configuração do GitHub](docs/CONFIGURACAO-GITHUB.md).

O histórico de decisões e handoffs antigos está no histórico do Git.

## Desenvolvimento

```powershell
npm ci
```

```powershell
npm run dev
```

Sem Supabase: abra `http://localhost:5173/compendio-5e/?demo=mestre` e, em outra aba, `?demo=jogador`.

```powershell
npm run build
```

```powershell
npm test
```
