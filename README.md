# Conciliacao-Cirurgica

Sistema de conciliação cirúrgica para acompanhamento de cirurgias, divergências, conferências e indicadores históricos.

MVP demonstrativo com dados fictícios. A autenticação e as permissões são simuladas no navegador e não são adequadas para uso hospitalar em produção. Não há backend, envio real de e-mails ou integração hospitalar.

Consulte a [entrega e o roteiro de homologação](docs/ENTREGA_FRONTEND.md) para regras, validações, limitações e pendências.

## Validação local

```sh
npm run typecheck
npm run lint
npm test -- --maxWorkers=1
npm run build
```

Os usuários fictícios estão em `src/infrastructure/mocks/users.ts`, com senha demonstrativa `demo1234`. Use `farmacia@demo.hospital`, `chefia@demo.hospital`, `cirurgiao@demo.hospital`, `cirurgiao2@demo.hospital` e `anestesista@demo.hospital` para percorrer os cenários. Novos cadastros não recebem cirurgias de outro profissional.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/feb4529f-1d55-471a-aa3c-8e1fee4e8962).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd Conciliacao-Cirurgica
npm i
npm run dev
```

O servidor imprime `http://localhost:8081/` no terminal. Execute o comando nesta pasta do projeto. Se a porta já estiver ocupada por uma execução anterior, encerre aquela execução com `Ctrl+C` antes de iniciar novamente. Para escolher outra porta, use `npm run dev -- --port 8082`.
