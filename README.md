# PTAC | Loja Virtual de Eletrônicos

O repositório reúne a loja React/Vite (`vite-project/`) e a API Express/Prisma (`api/`). O PTAC envia o catálogo inicial ao PTAS uma vez; os produtos exibidos e atualizados pela loja vêm do MongoDB.

## Configuração

Requer Node.js 20.19+ ou 22.12+ e uma connection string MongoDB Atlas.

```powershell
notepad api/.env
```

No arquivo `api/.env`, configure `PORT=3000`, `FRONTEND_ORIGIN=http://localhost:5173` e sua `DATABASE_URL` do MongoDB. O arquivo não é versionado. Depois rode na raiz:

```sh
npm install
npm run prisma:generate
npm run prisma:push
npm run data:migrate
npm run dev
```

`npm run dev` inicia a API em `http://localhost:3000` e o PTAC em `http://localhost:5173`. O importador lê apenas o backup local `api/mongo-migration.json`, se ele existir; esse arquivo não é enviado ao Git.

## Comandos

`npm run dev:api` e `npm run dev:web` iniciam cada parte separadamente. `npm run build` e `npm run lint` verificam o frontend. `npm run prisma:push`, `npm run prisma:generate` e `npm run data:migrate` executam as tarefas do banco/API.

Produtos e carrinhos usam MongoDB pelo Prisma. A exclusão de produtos é permanente; produtos apagados não voltam no bootstrap inicial. O carrinho anônimo é associado a uma chave local do navegador.

Imagens são enviadas do formulário do PTAC para `POST /api/v1/uploads/products` como multipart (`image`). A API aceita JPEG, PNG ou WebP de até 5 MB e serve os arquivos em `/uploads`; ao excluir o produto, a imagem enviada também é removida.

<!-- . -->
