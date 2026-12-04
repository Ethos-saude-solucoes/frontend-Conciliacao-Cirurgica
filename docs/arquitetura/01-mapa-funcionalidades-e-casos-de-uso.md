# 01 — Mapa funcional e casos de uso

## Escopo e leitura do comportamento

Este documento foi reconstruído a partir de `src/domain/`, `src/infrastructure/`, `src/features/` e `src/routes/`. O sistema é uma demonstração front-end de conciliação cirúrgica. Os controles de rota e perfil descrevem a experiência da interface; não substituem autorização no servidor.

Perfis do sistema: `enfermagem_circulante`, `chefia_enfermagem`, `medico`/`cirurgiao`, `anestesista`, além dos perfis operacionais `farmacia` e `chefia`. `medico` e `cirurgiao` compartilham as permissões clínicas de cirurgião por compatibilidade de perfil.

## Funcionalidades por perfil

### Acesso e recursos comuns

- **Login:** autenticação simulada contra contas demonstrativas e usuários registrados em memória; sessão ativa é serializada no `localStorage`. `homeFor(role)` direciona perfis vinculados para `/minhas-cirurgias` e demais para `/cirurgias`.
- **Cadastro demonstrativo:** valida nome, e-mail e senha localmente; perfis profissionais novos recebem IDs próprios, sem herdar cirurgia de outro usuário demo. O cadastro é mantido em memória durante a sessão de execução.
- **Recuperação de senha:** valida formato do e-mail e mostra confirmação demonstrativa; não envia e-mail nem aciona serviço externo.
- **Navegação comum:** consulta de detalhes depende do vínculo calculado no cliente. A ação de sair limpa o estado de sessão local.

### Enfermagem Circulante

- **Minhas cirurgias:** vê somente cirurgias vinculadas ao seu cadastro por `circulatingNurseId`, `circulatingNurseIds` ou fallback legado por `nurseName`. `/cirurgias` redireciona para `/minhas-cirurgias`; a navegação global não oferece dashboard analítico ou lista geral.
- **Detalhes vinculados:** consulta dados da cirurgia, status operacional, divergências e histórico somente para consulta. Não recebe ações de resolver divergências.
- **SAEP:** preenche as seis seções, salva rascunho incompleto, finaliza após validação e baixa o PDF A4 pelo modal. Após finalizado, formulário é somente leitura e só há consulta/novo download.
- **Saída de Sala:** preenche dados de enfermagem, contagens e peças anatômicas (limite 15), salva rascunho ou finaliza; finalização congela o registro. Consulta posterior é somente leitura. A conferência médica final não é preenchida na interface web; seu quadro é impresso em branco no PDF.
- **Bipagens de enfermagem:** consulta feed consolidado da origem `enfermagem`, observa alertas de refresh e lê/registrar observações por item. Observações são append-only, limitadas a 200 caracteres e identificadas por cirurgia e item.
- **Tasy simulado:** pode operar o painel disponível nos detalhes; os estados e tentativas são demonstração persistida localmente, sem comunicação externa.
- **Restrições:** não assina conferência clínica de itens nem conferência final de peças anatômicas; não vê a lista completa do hospital nem o dashboard/histórico globais.

### Chefia de Enfermagem (`chefia_enfermagem`)

- **Minhas cirurgias:** lista cirurgias atribuídas pelo `headNurseId` do usuário.
- **Detalhes e bipagens:** consulta feed de enfermagem e observações; pode registrar observações append-only como integrante da equipe assistencial.
- **Restrições:** a navegação é restrita a cirurgias vinculadas; não participa da conferência clínica de itens ou da conferência médica final. Não recebe os privilégios do perfil operacional legado `chefia` automaticamente.

### Cirurgião / Médico (`cirurgiao` / `medico`)

- **Minhas cirurgias:** lista apenas cirurgias cujo `surgeonId` ou `surgeonIds` inclui o identificador profissional do usuário. A ação direciona para detalhes ou conferência conforme estado clínico.
- **Feed de enfermagem:** lê a tabela consolidada de origem `enfermagem`, incluindo observação completa, autor e data/hora; não pode criar, editar ou excluir observações.
- **Conferência individual (RF11/RF12):** consulta a elegibilidade; só pode copiar/conferir quando cirurgia realizada e sem divergências pendentes. A conferência é individual por cirurgia, função e profissional. Depois de confirmar, tabela e observações permanecem consultáveis, mas cópia, seleção e nova confirmação ficam bloqueadas.
- **Saída de Sala:** consulta o formulário sem edição; a interface não mostra a Seção 3 médica nem entrada de CRM. A confirmação médica modelada separadamente só é aceita com conteúdo de confirmação e CRM.
- **Restrições:** não resolve divergências operacionais e não escreve observações de enfermagem.

### Anestesista

- **Minhas cirurgias:** lista somente cirurgias associadas ao `anesthetistId`/`anesthetistIds` do usuário.
- **Feed anestésico:** consulta exclusivamente bipagens de origem `anestesia`, consolidadas por item e unidade. A tabela não expõe notas da enfermagem.
- **Conferência individual:** habilitada somente para cirurgia realizada sem divergências pendentes; após confirmação, seleção, cópia e nova confirmação são bloqueadas, mantendo a consulta disponível.
- **Sincronização simulada:** refresh periódico pode incluir eventos de anestesia; falha apresenta alerta e conserva a última lista carregada.
- **Restrições:** não vê a seção de bipagens da enfermagem, não vê observações de enfermagem, não preenche SAEP/Saída de Sala e não resolve divergências.

### Perfis operacionais adicionais presentes no código

- **Farmácia:** lista geral `/cirurgias`, detalhes, itens/original occurrences e divergências; registra resolução de divergência com quantidade inteira positiva até o saldo pendente. Justificativa é exigida quando a ocorrência marca essa necessidade. Pode acessar o painel global e o painel simulado Tasy disponível na tela.
- **Chefia (`chefia`):** mantém acessos operacionais de dashboard, histórico e listagem geral; resolve divergências; também pode operar formulários assistenciais e escrever observações de enfermagem. Este é um papel distinto do perfil `chefia_enfermagem` vinculado.
- **Dashboard e histórico:** as rotas `/dashboard` e `/historico` leem ocorrências originais; o Dashboard aceita somente as ocorrências e filtros. Resoluções, bipagens, formulários e conferências não recalculam a história.

## Regras transversais e bloqueios

1. Uma conta de perfil vinculado só abre cirurgia que passa por `isSurgeryLinkedToUser`/`isLinkedTo`; tentar abrir ID não vinculado resulta em estado de erro/indisponível.
2. `isClinicalRole` reconhece apenas `medico`, `cirurgiao` e `anestesista`; visibilidade assistencial não concede permissão de conferência médica.
3. Divergências são apuradas contra `OriginalOccurrence`; `Resolution` é outro registro e não reduz o valor histórico original.
4. SAEP e Saída de Sala passam de `nao_iniciado` a `rascunho` e `finalizado`; depois de finalizados, a persistência rejeita alterações. Não há fluxo de retificação pós-finalização no contrato atual.
5. Observações de bipagem são anexadas ao histórico por `(surgeryId, itemId)`, nunca editadas/apagadas pela UI.
6. Dados e autorização são demonstrativos no browser. Os `RoleGate` e filtros de tela não são barreira de segurança de produção.

## Diagrama de casos de uso

```mermaid
flowchart LR
  Circ[Enfermagem Circulante]
  HeadN[Chefia de Enfermagem vinculada]
  Surgeon[Cirurgião / Médico]
  Anesth[Anestesista]
  Pharmacy[Farmácia]
  Head[Chefia operacional]

  subgraph App[Conciliação Cirúrgica]
    Mine[Consultar Minhas cirurgias vinculadas]
    Detail[Consultar detalhes da cirurgia]
    Saep[Preencher / salvar / finalizar SAEP]
    SignOut[Preencher / salvar / finalizar Saída de Sala]
    NurseFeed[Consultar bipagens da enfermagem]
    Note[Registrar observação append-only por item]
    ReadNote[Ler observações da enfermagem]
    AnesthesiaFeed[Consultar feed exclusivo da anestesia]
    Refresh[Atualizar feed e tratar falha simulada]
    SelectCopy[Selecionar e copiar itens]
    Verify[Confirmar conferência individual]
    Resolve[Resolver divergência operacional]
    Dashboard[Consultar dashboard histórico]
    History[Consultar histórico original]
    Tasy[Simular submissão ao Tasy]
    Pdf[Gerar PDF A4]
  end

  Circ --> Mine
  Circ --> Detail
  Circ --> Saep
  Circ --> SignOut
  Circ --> NurseFeed
  Circ --> Note
  Circ --> Tasy
  HeadN --> Mine
  HeadN --> Detail
  HeadN --> NurseFeed
  HeadN --> Note
  Surgeon --> Mine
  Surgeon --> Detail
  Surgeon --> NurseFeed
  Surgeon --> ReadNote
  Surgeon --> SelectCopy
  Surgeon --> Verify
  Surgeon --> Pdf
  Anesth --> Mine
  Anesth --> Detail
  Anesth --> AnesthesiaFeed
  Anesth --> Refresh
  Anesth --> SelectCopy
  Anesth --> Verify
  Pharmacy --> Detail
  Pharmacy --> Resolve
  Pharmacy --> Dashboard
  Head --> Detail
  Head --> Resolve
  Head --> Saep
  Head --> SignOut
  Head --> Note
  Head --> Dashboard
  Head --> History
  Head --> Tasy
  Circ --> Pdf
  HeadN --> Pdf
  Note -. observações somente leitura .-> ReadNote
  SelectCopy -. habilitado sem pendências .-> Verify
  Refresh -. origem filtrada por perfil .-> NurseFeed
  Refresh -. origem filtrada por perfil .-> AnesthesiaFeed
```
