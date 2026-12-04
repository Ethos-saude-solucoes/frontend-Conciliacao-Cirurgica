# 03 — Fluxo entre camadas e diagramas de sequência

## Como as camadas conversam

O fluxo usa a direção de dependência **Apresentação/UI → Domínio/Ports ← Infraestrutura/Adapters**:

1. **Apresentação:** rotas TanStack Router montam páginas e aplicam `RoleGate`, filtros de perfil e estados de tela. Componentes em `src/features/` reúnem interações, formulários, tabelas e eventos do usuário.
2. **Domínio:** modelos expressam os dados e estados. Regras puras validam formulários, acesso/vínculo, elegibilidade da conferência, saldo de divergência e consolidação de regras analíticas. Os contratos em `src/domain/repositories/ConciliationRepository.ts` definem os ports, sem conhecer UI ou mecanismo de persistência.
3. **Infraestrutura:** `createInMemoryRepository` e `createClinicalWorkflowRepository` implementam os contratos com mocks, estado em memória e persistência opcional em `localStorage`. O adaptador de PDF transforma os modelos em documentos jsPDF. A barra de dependências (`src/infrastructure/repositories/index.ts`) fornece instâncias globais e hook de assinatura à UI.
4. **Atualização de tela:** o adapter publica alterações por `subscribe`/`subscribeWorkflow`; React observa esses snapshots com `useSyncExternalStore`. A tela renderiza uma projeção nova sem reescrever `OriginalOccurrence`.

### Por que isso prepara Ports & Adapters

As telas dependem da forma dos contratos, não do protocolo do armazenamento. Para conectar API futura, mantém-se o port e substituem-se as fábricas locais por adapters HTTP que implementam os mesmos métodos. O back-end deverá assumir persistência concorrente, autenticação, autorização por vínculo, validação de ator/CRM, transações e trilha de auditoria. Regras que hoje rodam no cliente precisam ser repetidas/garantidas no servidor; a UI não é limite de segurança.

PDF A4 é um adapter de saída, e não uma integração Tasy. O painel Tasy e o refresh das bipagens são simulados; uma integração real deve passar por serviço autorizado e contrato versionado do prontuário eletrônico.

## 1. Finalização de SAEP/Saída de Sala e PDF A4 imutável

Os componentes validam com regras de domínio e chamam o port de workflow. O adapter valida novamente, registra auditoria e status finalizado, emite novo snapshot e rejeita saves subsequentes. O componente passa o objeto finalizado ao gerador do PDF; não há retificação ou mutação posterior.

```mermaid
sequenceDiagram
  actor User as Enfermagem Circulante
  participant UI as SaepFormDialog / SignOutDialog
  participant Rules as Regras de validação
  participant Port as ClinicalWorkflowRepository (Port)
  participant Adapter as Adapter local + localStorage
  participant Pdf as pdfGenerators (jsPDF A4)
  participant Store as Snapshot de workflow

  User->>UI: Preenche formulário e seleciona Finalizar
  UI->>Rules: validateSaep(form,true) ou validateSignOut(form,true)
  alt existem erros
    Rules-->>UI: Mapa de erros
    UI-->>User: Mantém modal aberto e destaca campos
  else válido
    Rules-->>UI: Sem erros
    UI->>Port: save*Draft(form, actorId)
    Port->>Adapter: Validar ciclo de vida e gravar versão
    Adapter->>Store: Guardar estado operacional (separado do histórico)
    UI->>Port: finalize*(surgeryId, actorId)
    Port->>Adapter: Marcar status finalizado + auditoria
    Adapter->>Store: Publicar snapshot finalizado
    Store-->>UI: Atualização via subscribeWorkflow
    UI->>Pdf: download*Pdf(formFinalizado, surgery)
    Pdf-->>User: Arquivo A4 gerado para download
    UI-->>User: Modal fecha; reabertura em modo somente leitura
  end
  User->>Port: Tenta salvar formulário finalizado
  Port->>Adapter: save*Draft(...)
  Adapter-->>UI: Rejeita estado finalizado (imutável)
```

## 2. Observação append-only: registro pela enfermagem e leitura pelo cirurgião

O item selecionado fornece `surgeryId` e `itemId`; o ator é capturado no registro. O médico acessa outro modo de leitura do mesmo feed de enfermagem, sem controles de escrita. A chave do registro não depende do perfil que o consulta.

```mermaid
sequenceDiagram
  actor Nurse as Enfermagem Circulante
  actor Doctor as Cirurgião / Médico vinculado
  participant NurseUI as NursingScansPanel + modal
  participant Rules as validateNursingObservationText
  participant Port as ClinicalWorkflowRepository (Port)
  participant Adapter as Adapter local
  participant Storage as localStorage / snapshot
  participant DoctorUI as MedicalNursingScansTable

  Nurse->>NurseUI: Abre observações do item X na cirurgia Y
  Nurse->>NurseUI: Digita texto (até 200 caracteres)
  NurseUI->>Rules: Validar texto não vazio e limite
  Rules-->>NurseUI: Válido
  NurseUI->>Port: addNursingItemObservation(Y, X, texto, autor)
  Port->>Adapter: Validar identidade, limite e ID append-only
  Adapter->>Storage: Anexar nota indexada por (Y, X)
  Adapter-->>NurseUI: Novo snapshot e nota persistida
  NurseUI-->>Nurse: Lista e contador atualizados; campo limpo
  Doctor->>DoctorUI: Abre conferência da cirurgia Y
  DoctorUI->>Port: getConsolidatedScans(Y, "enfermagem")
  Port->>Storage: Consultar leituras e notas por cirurgia/item
  Storage-->>DoctorUI: Item X e notas com texto, autor e data/hora
  DoctorUI-->>Doctor: Renderiza histórico integral, somente leitura
  Note over DoctorUI,Port: A leitura médica não expõe comandos para editar ou excluir observações
```

## 3. Refresh automático, seleção múltipla e falha de sincronização

O feed é consultado por cirurgia e origem. A tabela guarda seleção por `itemId`; após atualização, seleciona ainda apenas IDs que continuam presentes. Em falha simulada, a UI mantém o último conjunto de itens e mostra alerta.

```mermaid
sequenceDiagram
  actor User as Médico ou Anestesista
  participant Table as Tabela do feed
  participant Timer as Intervalo de refresh
  participant Port as ClinicalWorkflowRepository (Port)
  participant Adapter as Adapter local de bipagens
  participant Snapshot as Eventos + consolidação

  User->>Table: Marca itemId X
  Table->>Table: selectedIds = {X}
  Timer->>Table: Tick do refresh automático
  Table->>Port: simulate/startScanRefresh(surgeryId, origin)
  Port->>Adapter: Buscar eventos da origem exata
  alt atualização válida
    Adapter->>Snapshot: Acrescenta evento mock e reconsolida por item/unidade
    Snapshot-->>Table: Feed atualizado
    Table->>Table: Mantém seleção para IDs que ainda existem
    Table-->>User: Mostra nova quantidade e seleção preservada
  else falha ou atraso simulado
    Adapter-->>Table: Erro de sincronização
    Table->>Table: Mantém último feed e selectedIds disponíveis
    Table-->>User: Mostra alerta de falha/atraso
  end
```

`origin` é `enfermagem` para Circulante/Chefia/Médico e `anestesia` para Anestesista. O port aceita origem explicitamente para evitar mistura; a UI da anestesia não renderiza as observações de enfermagem.

## 4. Conferência individual e invariância de `OriginalOccurrence`

A conferência calcula estado usando cirurgia, ocorrências, resoluções e conferências individuais. A chamada grava `Verification` separadamente. O Dashboard recebe apenas ocorrências; por contrato não tem como incorporar a conferência ou o saldo operacional aos indicadores.

```mermaid
sequenceDiagram
  actor Professional as Médico / Anestesista vinculado
  participant UI as Tela /conferencia/:id
  participant Rules as surgeonState + verificationEligibility
  participant Port as ConciliationRepository (Port)
  participant Adapter as InMemoryRepository
  participant Records as Ocorrências originais + resoluções + verificações
  participant Dashboard as computeDashboard

  Professional->>UI: Abre cirurgia vinculada
  UI->>Rules: Avaliar realizada, pendências e verificação individual
  Rules->>Records: Ler OriginalOccurrence readonly e registros separados
  Rules-->>UI: Elegível apenas se realizada e sem pendências
  alt não elegível
    UI-->>Professional: Exibe bloqueio e mantém itens para consulta
  else elegível
    UI-->>Professional: Permite selecionar/copiar e solicitar confirmação
    Professional->>UI: Confirma
    UI->>Port: verifySurgery(id, role, professionalId)
    Port->>Adapter: Validar vínculo, saldo e duplicidade
    Adapter->>Records: Anexar Verification separada
    Adapter-->>UI: Novo snapshot de conciliação
    UI-->>Professional: Desabilita cópia/seleção/confirmar; mantém tabela visível
  end
  UI->>Dashboard: computeDashboard(occurrences, filters, month)
  Dashboard->>Records: Consome somente OriginalOccurrence readonly
  Records-->>Dashboard: A mesma coleção de ocorrências originais
  Dashboard-->>UI: Indicadores históricos inalterados
```

## Referências de implementação

- Rotas: `src/routes/_authenticated.cirurgias.index.tsx`, `_authenticated.cirurgias.$id.tsx`, `_authenticated.conferencia.$id.tsx`, `_authenticated.minhas-cirurgias.tsx`, `_authenticated.dashboard.tsx` e `_authenticated.historico.tsx`.
- Ports e regras: `src/domain/repositories/ConciliationRepository.ts`, `src/domain/rules/surgery.ts`, `divergence.ts`, `analytics.ts`, `saepValidation.ts`, `signOutValidation.ts` e `scanning.ts`.
- Adapters: `src/infrastructure/repositories/inMemoryRepository.ts`, `clinicalWorkflowRepository.ts`, `src/infrastructure/pdf/pdfGenerators.ts`.
