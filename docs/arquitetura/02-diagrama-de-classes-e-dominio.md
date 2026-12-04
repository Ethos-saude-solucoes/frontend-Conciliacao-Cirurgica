# 02 — Classes e domínio

## Organização do domínio

`src/domain/models/` contém tipos puros de negócio, reexportados pelo barrel `models/types.ts`. O domínio também define contratos de repositório e regras determinísticas, sem depender de componentes React, Mantine, TanStack Router ou armazenamento do browser.

| Modelo | Responsabilidade |
| --- | --- |
| `Surgery`, `UsedItem` | Identidade, equipe vinculada, contexto do procedimento e dados estáticos de referência do item. As conferências dinâmicas usam feeds de bipagem. |
| `OriginalOccurrence` | Snapshot readonly de uma divergência original, incluindo quantidade original, metadados da cirurgia e data/hora. É a fonte do histórico e do Dashboard. |
| `Resolution` | Registro operacional de quantidade verificada e justificativa, separado da ocorrência original. O saldo pendente é calculado como quantidade original menos resoluções. |
| `Verification` | Conferência individual, identificada por cirurgia, papel clínico e ID profissional. |
| `SaepForm` e seções | Formulário assistencial com auditoria/versionamento, status, dados de identificação, check-in, perioperatório, espécimes, destino e anotação. |
| `SignOutForm`, `AnatomicalSpecimen` | Saída de Sala e lista de peças; cada peça tem ID, nome, líquido/condição e decisão de congelação. Máximo 15 peças. |
| `MedicalPieceVerification` | Registro separado da conferência final de peças, com confirmação textual, profissional e CRM. A interface atual não oferece formulário web da seção médica. |
| `ScanningEvent` | Evento individual imutável de leitura, separado por cirurgia, item, unidade, origem e instante. Origem é `enfermagem` ou `anestesia`. |
| `NursingScanObservation` | Nota append-only vinculada a `(surgeryId, itemId)`, com texto, autor/papel e data/hora. `ScanItemObservation` é alias de compatibilidade. |
| `ConsolidatedScanItem` | Projeção derivada das leituras: quantidade agregada por item/unidade/origem, IDs de eventos e observações. Não é uma ocorrência histórica. |
| `TasySubmission`, `TasySyncAttempt` | Estado de envio demonstrativo e histórico de transições, separados dos formulários assistenciais. |
| `User`, `Role`, `ClinicalRole` | Identidade de sessão e perfis. `isClinicalRole` distingue a conferência médica da equipe assistencial vinculada. |

## Imutabilidade e ciclo de vida

### Ocorrência histórica

Cada propriedade de `OriginalOccurrence` é declarada `readonly`. O repositório operacional conserva as referências originais de cirurgias e ocorrências ao reconstruir snapshots; adiciona `Resolution` e `Verification` em coleções separadas. `computeDashboard(occurrences, filters, month?)` aceita ocorrências e filtros, sem receber resoluções, saldos ou conferências. Dessa forma, a resolução não reescreve o fato original nem o indicador histórico.

### SAEP e Saída de Sala

Os formulários compartilham `AuditMetadata` (`createdBy`, `createdAt`, `updatedBy`, `updatedAt`, `version`) e `FormStatus`. Os repositórios validam ao salvar/finalizar e recusam `save*Draft` depois de `finalizado`. Não existe método de retificação no contrato atual. A UI também desabilita todos os campos e remove ações de edição depois de finalizar; o PDF é gerado a partir do objeto finalizado.

### Observações append-only

O contrato aceita `addNursingItemObservation`/`addScanObservation`, sem operações de atualizar/apagar. A implementação valida texto não vazio e limite de 200 caracteres, impede reutilização de ID e associa registro à cirurgia e ao item. A observação é incorporada à projeção consolidada do item em consultas posteriores; uma nova quantidade não altera a chave de vínculo da nota.

## Ports (contratos de domínio) e adapters locais

- `ConciliationRepository` é o port de consulta de snapshot, assinatura de resolução e conferência clínica individual.
- `ClinicalWorkflowRepository` é o port para formulários, confirmação de peças, transições Tasy, leitura/consolidação/refresh de bipagens e criação de observações.
- `InMemoryRepository` estende o contrato de conciliação com `restore()` e `getServerSnapshot()` específicos do adapter de demonstração.
- `createInMemoryRepository(seed, opts)` e `createClinicalWorkflowRepository(surgeries, opts)` implementam adapters em memória com persistência opcional no `localStorage`; `src/infrastructure/repositories/index.ts` cria as instâncias globais e o hook de subscrição usado pela UI.
- `seed.ts` e `users.ts` fornecem fixtures locais; `pdfGenerators.ts` é adapter de saída que transforma documentos em jsPDF A4; componentes em `src/features/` consomem contratos e adapters por dependência injetável ou instância global.

O contrato de `saveMedicalPieceVerification(record)` não recebe ator nem papel; a tipagem do método sozinha não faz autorização. Hoje a seção médica é omitida da UI da Saída de Sala e o guard de telas é client-side. Na futura integração, o servidor deve validar identidade, perfil, vínculo, CRM e auditoria.

## Diagrama UML de classes

```mermaid
classDiagram
  direction LR

  class User {
    +string id
    +string name
    +Role role
    +string surgeonId
    +string anesthetistId
    +string circulatingNurseId
  }
  class Surgery {
    +string id
    +string code
    +string surgeonId
    +string anesthetistId
    +string circulatingNurseId
    +string headNurseId
    +boolean performed
    +UsedItem[] items
  }
  class UsedItem {
    +string id
    +string name
    +ItemCategory category
    +number quantity
    +string unit
  }
  class OriginalOccurrence {
    <<immutable>>
    +string id
    +string surgeryId
    +number originalQuantity
    +string itemName
    +string occurredAt
  }
  class Resolution {
    +string id
    +string occurrenceId
    +number quantity
    +string justification
    +string professional
    +string createdAt
  }
  class Verification {
    +string surgeryId
    +ClinicalRole role
    +string professionalId
    +string verifiedAt
  }
  class AuditMetadata {
    +string createdBy
    +string createdAt
    +string updatedBy
    +string updatedAt
    +number version
  }
  class SaepForm {
    +string id
    +string surgeryId
    +FormStatus status
    +SaepIdentificationSection identification
    +SaepCheckInSection checkInCc
    +SaepPerioperativeSection perioperative
    +SaepSurgicalSpecimensSection surgicalSpecimens
    +SaepPatientDestinationSection patientDestination
    +SaepNursingNoteSection nursingNote
  }
  class SignOutForm {
    +string id
    +string surgeryId
    +FormStatus status
    +SignOutExitSection section1
    +AnatomicalSpecimen[] specimens
  }
  class AnatomicalSpecimen {
    +string id
    +string nome
    +string liquido
    +boolean congelacao
  }
  class MedicalPieceVerification {
    +string surgeryId
    +string confirmacaoTexto
    +string crm
    +string registradoPor
    +string registradoEm
  }
  class ScanningEvent {
    +string surgeryId
    +string itemId
    +number quantidade
    +string unidadeMedida
    +ScanOrigin origem
    +string timestamp
  }
  class NursingScanObservation {
    +string surgeryId
    +string itemId
    +string text
    +string authorName
    +Role authorRole
    +string createdAt
  }
  class ConsolidatedScanItem {
    +string surgeryId
    +string itemId
    +number quantidade
    +string unidadeMedida
    +ScanOrigin origem
    +string[] eventIds
    +NursingScanObservation[] observations
  }
  class TasySubmission {
    +string surgeryId
    +TasySyncStatus status
    +string protocol
    +TasySyncAttempt[] tasySubmissionHistory
  }
  class ConciliationSnapshot {
    +readonly Surgery[] surgeries
    +readonly OriginalOccurrence[] occurrences
    +readonly Resolution[] resolutions
    +readonly Verification[] verifications
  }
  class ClinicalWorkflowSnapshot {
    +readonly SaepForm[] saepForms
    +readonly SignOutForm[] signOutForms
    +readonly MedicalPieceVerification[] medicalPieceVerifications
    +readonly TasySubmission[] tasySubmissions
    +readonly ScanningEvent[] scanningEvents
    +readonly NursingScanObservation[] scanObservations
  }
  class ConciliationRepository {
    <<Port>>
    +getSnapshot() ConciliationSnapshot
    +addResolution(input) Resolution
    +verifySurgery(id, role, professionalId) Verification
    +subscribe(listener) unsubscribe
  }
  class ClinicalWorkflowRepository {
    <<Port>>
    +getWorkflowSnapshot() ClinicalWorkflowSnapshot
    +saveSaepDraft(form, actorId) SaepForm
    +finalizeSaep(surgeryId, actorId) SaepForm
    +saveSignOutDraft(form, actorId) SignOutForm
    +finalizeSignOut(surgeryId, actorId) SignOutForm
    +saveMedicalPieceVerification(record) MedicalPieceVerification
    +getConsolidatedScans(surgeryId, origin) ConsolidatedScanItem[]
    +addNursingItemObservation(input) NursingScanObservation
    +startScanRefresh(surgeryId, origin, intervalMs) unsubscribe
  }
  class InMemoryRepository {
    <<Adapter>>
    +restore() void
    +getServerSnapshot() ConciliationSnapshot
  }
  class ClinicalWorkflowRepositoryAdapter {
    <<Adapter factory>>
    +restore() void
    +recordTasyTransition(...) TasySubmission
    +simulateScanRefresh(...) ScanningEvent[]
  }
  class PdfGenerators {
    <<Output adapter>>
    +buildSaepPdf(form, surgery) jsPDF
    +buildSignOutPdf(form, surgery) jsPDF
  }

  Surgery "1" *-- "0..*" UsedItem : referência estática
  Surgery "1" o-- "0..*" OriginalOccurrence : divergências identificadas
  OriginalOccurrence "1" <-- "0..*" Resolution : occurrenceId
  Surgery "1" <-- "0..*" Verification : cirurgia/papel/profissional
  AuditMetadata <|-- SaepForm
  AuditMetadata <|-- SignOutForm
  AuditMetadata <|-- MedicalPieceVerification
  AuditMetadata <|-- TasySubmission
  SignOutForm "1" *-- "0..15" AnatomicalSpecimen
  Surgery "1" <-- "0..*" SaepForm
  Surgery "1" <-- "0..*" SignOutForm
  Surgery "1" <-- "0..*" MedicalPieceVerification
  Surgery "1" <-- "0..*" ScanningEvent
  ScanningEvent ..> ConsolidatedScanItem : consolidação por item/unidade/origem
  ConsolidatedScanItem "1" o-- "0..*" NursingScanObservation : mesma cirurgia e item
  ConciliationSnapshot o-- Surgery
  ConciliationSnapshot o-- OriginalOccurrence
  ConciliationSnapshot o-- Resolution
  ConciliationSnapshot o-- Verification
  ClinicalWorkflowSnapshot o-- SaepForm
  ClinicalWorkflowSnapshot o-- SignOutForm
  ClinicalWorkflowSnapshot o-- MedicalPieceVerification
  ClinicalWorkflowSnapshot o-- TasySubmission
  ConciliationRepository <|.. InMemoryRepository
  ClinicalWorkflowRepository <|.. ClinicalWorkflowRepositoryAdapter
  InMemoryRepository ..> ConciliationSnapshot : produz
  ClinicalWorkflowRepositoryAdapter ..> ClinicalWorkflowSnapshot : produz
  PdfGenerators ..> SaepForm : renderiza
  PdfGenerators ..> SignOutForm : renderiza
  User ..> Surgery : identidade e vínculo
  note for OriginalOccurrence "Todos os atributos são readonly; serve de snapshot histórico."
```
