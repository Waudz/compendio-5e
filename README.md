<p align="center">
  <img src="public/icones/app-192.png" alt="Logotipo do Compêndio" width="128" height="128">
</p>

# Compêndio

Uma ferramenta gratuita de gerenciamento de campanhas de Dungeons & Dragons 5ª edição, baseada nas regras de 2014, desenvolvida para mestres e jogadores.

O Compêndio reúne os recursos necessários para organizar campanhas, criar personagens, conduzir combates e acompanhar aventuras em um único aplicativo, acessível pelo computador e pelo celular.

**[Acessar o Compêndio](https://waudz.github.io/compendio-5e/)**

## Funcionalidades

### Personagens

- Criação e evolução de personagens.
- Fichas interativas.
- Gerenciamento de habilidades, magias e recursos.
- Inventários, equipamentos e sintonização.
- Controle de identidade e informações compartilhadas.

### Campanhas

- Gerenciamento de personagens e NPCs.
- Organização de locais e organizações.
- Diário de campanha e anotações pessoais.
- Documentos, cartas e mapas.
- Comércios, inventários e recipientes.
- Modelos de estabelecimentos, catálogo de serviços e estoque ilimitado para mercadorias mundanas (0063 aplicada em produção pelo ChatGPT, versão 20261212112453; não reaplicar).
- Controle das informações conhecidas pelos jogadores.

### Combate

- Rastreador de iniciativa.
- Preparação e gerenciamento de encontros.
- Controle de pontos de vida e condições.
- Gerenciamento de criaturas.
- Distribuição de tesouros e recompensas.

### Referência

- Bestiário.
- Catálogo de itens.
- Magias.
- Raças, classes e antecedentes.
- Consulta de regras.

## Acesso

O Compêndio funciona diretamente no navegador e pode ser instalado como aplicativo em dispositivos compatíveis.

Atualmente, o acesso está restrito aos participantes da beta fechada.

## Desenvolvimento

Desenvolvido por [Waudz](https://github.com/Waudz).

Construído com React, TypeScript, Vite e Supabase, com hospedagem pelo GitHub Pages.

A documentação técnica, as decisões de arquitetura e as instruções de desenvolvimento estão disponíveis no diretório [`docs`](docs/ARQUITETURA.md).

## Licenciamento

O Compêndio é um projeto independente, gratuito e sem afiliação oficial com a Wizards of the Coast.

O conteúdo derivado do SRD 5.1 é disponibilizado conforme a licença Creative Commons Attribution 4.0 International (CC BY 4.0). Os demais direitos pertencem aos seus respectivos titulares.

This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

Bibliotecas de interface: React, FlexLayout, dnd-kit, Mantine e Supabase JS (MIT); BlockNote (MPL-2.0); Lucide (ISC). Atribuições dos dados: [`src/criador/data/LICENCAS.md`](src/criador/data/LICENCAS.md).

### Correções de comércio e encontros — 12/12/2026

Comércios diretamente nas abas de NPCs/locais, consultas em páginas, tesouros visuais antes do encontro e retratos herdados do Bestiário. A compatibilidade ampliada de comércios antigos, importação de modelos, exclusão com conteúdo e proteção monetária no servidor dependem da **0064, preparada e NÃO aplicada**. Procedimento e limitações em [ARQUITETURA](docs/ARQUITETURA.md).

Teste isolado de navegador: `npm run test:e2e -- -c playwright.comercio.config.ts`. A demonstração usa dados fictícios; nunca contas ou dados de produção.
