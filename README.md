# Conciliação Cirúrgica

Sistema web de apoio à conciliação cirúrgica em ambiente hospitalar. A aplicação reúne informações de cirurgias, rastreia insumos e medicamentos bipados, apoia o preenchimento da documentação clínica e a conferência assistencial e médica, e mantém recursos para análise de divergências.

O sistema contempla os perfis de **Chefia de Enfermagem**, **Enfermagem Circulante**, **Cirurgião / Profissional Médico** e **Anestesista**, com telas e ações ajustadas ao vínculo de equipe e ao perfil. As verificações de perfil na interface controlam visibilidade e experiência de uso; autorização efetiva em produção deverá ser aplicada pelo back-end.

## Stack tecnológica

- **React 19** e **TypeScript** com verificação estrita de tipos
- **Vite** para desenvolvimento e build
- **TanStack Router** para roteamento
- **Mantine UI** para componentes e interface
- **jsPDF** para geração client-side de documentos institucionais em formato A4
- **Vitest** e **Testing Library** para testes

## Arquitetura

O projeto separa regras de negócio, contratos e detalhes de implementação para facilitar a evolução da aplicação. A estrutura atual segue camadas e prepara a adoção de **Arquitetura Hexagonal (Ports & Adapters)**:

- **`src/domain/` — domínio e Ports:** modelos, entidades, regras clínicas e contratos de repositório. É o núcleo puro do sistema, sem dependências externas nem dependência de interface ou infraestrutura. `OriginalOccurrence` representa a ocorrência original e deve permanecer invariável; resoluções e verificações são registros separados, com histórico append-only onde aplicável.
- **`src/infrastructure/` — Adapters:** implementações atuais dos repositórios, dados simulados e persistência local via `localStorage`, além dos geradores de PDF. Essa camada traduz os contratos do domínio para os mecanismos concretos usados pela aplicação.
- **`src/features/` e `src/routes/` — aplicação e interface:** fluxos clínicos, componentes de tela, formulários e modais, organizados por funcionalidade e expostos pelas rotas.
- **`src/shared/` — recursos compartilhados:** tema, componentes de interface e utilitários comuns.

### Integração futura com back-end

A persistência atual com `localStorage` e mocks é um adaptador temporário para validar fluxos e regras de negócio. Na integração com APIs REST, back-end e prontuário eletrônico, os adaptadores de infraestrutura serão substituídos por implementações que atendam aos mesmos Ports do domínio. Assim, as regras e modelos do domínio podem ser preservados enquanto a origem e o destino dos dados evoluem. A autorização de produção também deverá ser garantida pelo servidor, independentemente dos controles visuais por perfil.

## Funcionalidades implementadas

- Listagem de cirurgias filtrada por vínculo de equipe e perfil.
- Formulário institucional **SAEP** e registro de **Saída de Sala**, com validações, bloqueio de edição após finalização e exportação de documentos em PDF A4.
- Listagem consolidada de **Bipagens da Enfermagem**, com atualização automática simulada, tratamento de falhas de sincronização e observações por item em histórico append-only, limitadas a 200 caracteres.
- Tela de **Conferência Médica**, com seleção múltipla, cópia formatada, justificativas da enfermagem em modo somente leitura e bloqueio após a conferência.
- Acompanhamento de divergências e registros relacionados, preservando as ocorrências originais para consulta histórica.

## Requisitos

- Node.js compatível com as dependências do projeto
- npm

## Instalação, execução e validação

Na raiz do repositório, instale as dependências:

```bash
npm install
```

Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

Verifique os tipos TypeScript:

```bash
npx tsc --noEmit
```

Execute a suíte de testes:

```bash
npm run test
```

A suíte documentada contém **22 arquivos e 120 testes**. Relatórios técnicos de execução estão disponíveis em [`docs/execucao/`](docs/execucao/).

## Padrão de commits

Use **Conventional Commits** para os próximos commits, com um tipo curto e uma descrição objetiva:

- `feat:` nova funcionalidade
- `fix:` correção
- `docs:` documentação
- `refactor:` reorganização interna sem mudança funcional intencional
- `test:` inclusão ou ajuste de testes

Exemplo: `docs: atualiza documentação da arquitetura`.
