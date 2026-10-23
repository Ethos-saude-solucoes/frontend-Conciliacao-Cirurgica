# Entrega do frontend — 23/10/2026

As correções foram implementadas incrementalmente sobre o frontend existente. React, TypeScript estrito, TanStack Router, Mantine, Lucide, Recharts e as camadas de domínio, infraestrutura, features e rotas foram preservados.

O MVP permanece demonstrativo. A aprovação final depende da homologação visual e funcional com a equipe hospitalar; não foi possível executar inspeção em navegador nesta sessão, pois a ferramenta não disponibilizou nenhum navegador.

## Comportamento implementado e preservado

- A conferência é identificada pela combinação cirurgia, identidade do profissional e papel. O médico A não confirma o médico B nem o anestesista C. Repetir a confirmação pelo mesmo profissional continua bloqueado.
- O modelo aceita profissionais adicionais vinculados, preservando os campos do responsável principal. O seed inclui um segundo médico por cirurgia e há um segundo login médico para demonstrar a independência.
- Minhas cirurgias e o detalhamento calculam o estado do profissional autenticado. Cópia individual e da lista ficam bloqueadas após sua própria conferência, antes da realização ou enquanto houver saldo pendente. A confirmação de outro profissional não bloqueia essas ações.
- As verificações operacionais permanecem parciais ou integrais, com histórico independente, responsável e horário. Quantidades inteiras positivas respeitam o saldo pendente; observação é exigida somente nos itens configurados. A liberação exige saldo zero em todas as divergências.
- O dashboard e o histórico aceitam apenas data inicial e final, inclusivas. As dimensões dos dez gráficos e os três KPIs foram preservados, com cálculo exclusivo das ocorrências originais. Intervalos invertidos retornam dados zerados e mostram mensagem no filtro.
- As semanas do G10 continuam de segunda a domingo, incluindo semanas parciais e meses com seis semanas; registros de outro mês não entram na distribuição.
- Foram preservadas as tabelas, cores de fundo e intensidades existentes. A busca de Minhas cirurgias deixa de ocupar duas colunas no celular; a tabela de itens agora tem rolagem horizontal interna. A ordenação das tabelas pode ser acionada pelo teclado.
- Novos cadastros clínicos recebem identidade própria, sem herdar as cirurgias do usuário de demonstração. Cadastro permanece somente em memória, conforme comportamento existente.
- A restauração do armazenamento operacional valida o formato e reaplica as regras antes de aceitar os dados. Dados inválidos são ignorados. Se a gravação local estiver indisponível, a aplicação continua em memória; alterações podem ser perdidas ao recarregar.

## Arquivos com alterações funcionais

| Área                            | Arquivos                                                                                                                                                       |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identidade e vínculos           | `src/domain/models/types.ts`, `src/domain/rules/surgery.ts`                                                                                                    |
| Contrato analítico              | `src/domain/rules/analytics.ts`, `src/features/dashboard/AnalyticsFilters.tsx`, `src/features/dashboard/PeriodFilter.tsx`                                      |
| Telas clínicas e histórico      | `src/routes/_authenticated.minhas-cirurgias.tsx`, `src/routes/_authenticated.conferencia.$id.tsx`, `src/routes/_authenticated.historico.tsx`                   |
| Autenticação demonstrativa      | `src/features/auth/session.ts`, `src/features/auth/AuthLayout.tsx`                                                                                             |
| Dados simulados e armazenamento | `src/infrastructure/mocks/seed.ts`, `src/infrastructure/mocks/users.ts`, `src/infrastructure/repositories/inMemoryRepository.ts`                               |
| Tabelas e acessibilidade        | `src/features/surgeries/SurgeryInfo.tsx`, `src/features/surgeries/SurgeryList.tsx`, `src/shared/ui/SortableTh.tsx`, `src/shared/lib/sort.ts`, `src/styles.css` |
| Configuração e documentação     | `package.json`, `README.md`, este relatório; nome do projeto também nos lockfiles                                                                              |

Os demais ajustes nos arquivos existentes são de formatação automática pelo Prettier, necessária para eliminar as violações existentes do lint. Não houve troca de roteador, bibliotecas ou reescrita das telas.

## Testes automatizados

Os testes usam Vitest e Testing Library. O ambiente jsdom ganhou um substituto de ResizeObserver para os componentes Mantine; isso não simula layout real.

- `src/domain/rules/mvp.test.ts`: quantidades inválidas, observação obrigatória/opcional, histórico, múltiplas divergências, liberação integral, independência dos três profissionais, dupla confirmação, vínculo e realização, cópia e invariância analítica, valores conhecidos de G01 a G10, datas inclusivas, duplicatas, períodos vazios/invertidos e seis semanas.
- `src/domain/rules/rules.test.ts`: testes existentes mantidos e ajustados ao contrato de período e identidade individual.
- `src/features/divergences/ResolutionModal.test.tsx`: abertura, campos simplificados, observação, submissão, cancelamento e falha do repositório.
- `src/features/surgeries/SurgeryInfo.test.tsx`: cópia habilitada/bloqueada, sem introduzir seleção múltipla na tela.
- `src/features/surgeries/SurgeryList.test.tsx`: pesquisa, ausência de dados, limpeza, link para detalhes e acesso à ordenação.
- `src/features/auth/session.test.ts`: contas dos quatro perfis, restauração, logout, senha incorreta, JSON inválido e identidade própria no cadastro.
- `src/infrastructure/repositories/inMemoryRepository.test.ts`: restauração sem duplicação, formato inválido e falha de armazenamento.
- `src/test/app-routing.test.tsx`: correspondência das nove URLs previstas; não equivale a navegação ponta a ponta em navegador.
- `src/domain/rules/ui-rules.test.ts`: cores e formatação de cópia preservadas.

Resultado final da validação:

| Verificação                  | Resultado                                       |
| ---------------------------- | ----------------------------------------------- |
| `npm test -- --maxWorkers=1` | 60 testes aprovados em nove arquivos            |
| `npm run typecheck`          | Aprovado, sem erros                             |
| `npm run lint`               | Aprovado, sem erros ou avisos                   |
| `npm run build`              | Aprovado, cliente e servidor compilados         |
| `git diff --check`           | Aprovado                                        |
| Inspeção visual em navegador | Pendente: nenhum navegador disponível na sessão |

O build emite avisos informativos das ferramentas existentes, como suporte nativo a caminhos do TypeScript no Vite e uma opção de divisão de código do Nitro; não impedem a compilação. O arquivo `.gitattributes` mantém finais de linha LF para evitar que o checkout no Windows reintroduza violações do Prettier.

## Mocks e pendências para backend

- Login, cadastro, recuperação de senha e permissões permanecem simulados. A sessão é local e editável pelo navegador; não é um mecanismo de autorização de produção.
- Dados de pacientes, profissionais, cirurgias e itens são fictícios. A lista de itens que exige observação precisa de validação clínica.
- O repositório mantém o contrato separado das telas. A futura integração HTTP precisará tratar carregamento assíncrono, falhas de rede, concorrência, paginação e cache no adaptador/camada de aplicação.
- O backend deverá autenticar e autorizar todas as consultas e ações, validar vínculos e papéis, gerar identificadores e horários confiáveis, impedir verificações duplicadas e validar saldo de forma transacional.
- Definir contrato hospitalar para vários profissionais por cirurgia, unidades e eventual suporte a quantidades fracionárias. Foram mantidas as quantidades inteiras do sistema atual.
- A referência temporal analítica permanece a data original da cirurgia, até decisão hospitalar.
- Implementar persistência em servidor, trilha de auditoria e recuperação de senha real somente na fase de backend.

## Pendência intencional de produto

A integração da seleção múltipla de materiais e medicamentos foi adiada conforme solicitado. A API de seleção em ItemsTable e formatSelectedItems foi preservada; não foram conectados novos checkboxes ou ações de cópia por seleção à tela de conferência. Cópia individual e da lista já integrada continuam disponíveis conforme as regras individuais.

## Homologação com a médica e a head

1. Entrar como Farmácia e Chefia; pesquisar, filtrar e abrir uma cirurgia com mais de uma divergência. Verificar parcialmente, consultar histórico e completar todos os saldos.
2. Conferir que o dashboard mantém os mesmos KPIs e séries após essas operações.
3. Entrar como médico A, médico B e anestesista C em uma cirurgia compartilhada. Confirmar um de cada vez e validar que os demais continuam aguardando, com cópia disponível apenas enquanto sua conferência não ocorreu.
4. Validar que cirurgias não realizadas e com pendências impedem cópia e confirmação. Confirmar que o usuário sem vínculo não acessa detalhes clínicos daquela cirurgia.
5. Validar o catálogo que exige observação, a nomenclatura dos estados e o profissional responsável exibido na lista.
6. Inspecionar em desktop, notebook, tablet e celular, incluindo menu expandido, tabelas, modais, mensagens, contraste e navegação por teclado. Essa inspeção visual permanece pendente e impede afirmar ausência de problemas visuais bloqueantes.
7. Homologar a experiência de clipboard no navegador usado pela equipe; permissões da área de transferência não são exercitadas pelo jsdom.

Não houve criação, exclusão, transferência ou publicação de repositório nesta entrega de frontend.
