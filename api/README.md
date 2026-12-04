# API da Loja de Eletrônicos

API REST para administrar o catálogo da loja virtual do Projeto PTAC. Produtos, carrinhos e usuários usam MongoDB pelo Prisma.

O carrinho anônimo do PTAC é persistido na collection `Cart` pela rota `GET`/`PUT /api/v1/cart/:cartKey`. Produtos incluem o caminho da imagem. IDs numéricos antigos são mantidos em `legacyId` para compatibilidade da API. `POST /api/v1/products/bootstrap` recebe o catálogo inicial do PTAC uma vez, cria apenas itens ausentes e devolve a lista do Mongo; `DELETE /api/v1/products/:id` remove o produto permanentemente.

Imagens podem ser enviadas por `POST /api/v1/uploads/products` no campo multipart `image` (JPEG, PNG ou WebP, máximo 5 MB). A rota retorna o caminho servido por `/uploads`; o arquivo é removido junto com o produto.

## Executar

Requer Node.js 20.19+ ou 22.12+.

```bash
npm run prisma:generate
npm run prisma:push
npm run dev:api
```

Execute os comandos da raiz do repositório PTAC. O servidor inicia em `http://localhost:3000`; `npm run dev` na raiz inicia API e frontend juntos.

### CORS e interface React

A API permite por padrão a origem local do Vite (`http://localhost:5173`). Em outro ambiente, configure `FRONTEND_ORIGIN` com a origem exata do frontend. O middleware responde às requisições preflight `OPTIONS`.

Há um cliente React mínimo em `client/` para listar e cadastrar usuários. Com a API em execução, abra outro terminal:

```bash
cd client
npm install
npm run dev
```

O cliente usa `http://localhost:3000` por padrão. O cliente apresenta estados de carregamento, erro e sucesso e atualiza a lista sem recarregar a página.

### Persistência de usuários

Configure `DATABASE_URL` no arquivo local `api/.env` com a connection string do cluster MongoDB. O schema `schema.prisma` declara as collections `User`, `Product`, `Cart` e `CatalogSync`.

`api/.env` é o único arquivo de ambiente; não o envie ao Git. `npm run data:migrate` importa o backup local opcional `api/mongo-migration.json`, se existir.

URL-encode caracteres especiais na senha da connection string. `prisma:push` aplica o schema e `data:migrate` importa o histórico exportado sem sobrescrever dados existentes. A versão Prisma 6.19.3 está fixada porque o suporte MongoDB não está disponível na linha Prisma 7.

## Primeiros passos com Express

Rotas introdutórias para praticar respostas HTTP, parâmetros de caminho e query params ficam sob `/api/v1`:

| Método | Rota | Resposta |
|---|---|---|
| GET | `/api/v1` | Texto `Hello, world!` |
| GET | `/api/v1/json` | JSON com mensagem e timestamp |
| GET | `/api/v1/saudar/:nome` | Saudação com o nome informado |
| GET | `/api/v1/health` | `{ "status": "ok" }` |
| GET | `/api/v1/soma/:a/:b` | `{ "soma": número }`; parâmetros inválidos retornam 400 |
| GET | `/api/v1/echo` | JSON com todos os query params recebidos |

Exemplos: `/api/v1/saudar/Ana`, `/api/v1/soma/2/3` e `/api/v1/echo?nome=ana&idade=20`.

Todas as rotas CRUD são versionadas. Produtos usam `/api/v1/products` ou `/api/v2/products`; usuários usam `/api/v1/users` (lista no formato legado de array) ou `/api/v2/users` (envelope paginado). Não há aliases CRUD sem versão.

As listas `/api/v1/products`, `/api/v2/products` e `/api/v2/users` respondem com `{ data, meta }`. Elas aceitam `page` (padrão `1`), `limit` (padrão `20`, máximo `100`) e `sort=campo`/`sort=-campo`. Produtos podem ser filtrados por `nome`, `search` e `min`; usuários por `nome` e `email`. Os resultados são filtrados, ordenados e só então paginados. `/api/v1/users` mantém uma lista JSON simples.

As operações de atualização seguem a semântica REST: `PUT` exige os campos obrigatórios e substitui os dados editáveis, enquanto `PATCH` preserva campos não enviados. No PATCH, `id`, `createdAt` e `updatedAt` são ignorados e `updatedAt` é atualizado pelo servidor.

Routers versionados ficam em `routes/v1/` e `routes/v2/`; eles delegam aos controllers sem regras de negócio.

### Middlewares da Aula 07

A fila global registra `express.json()` antes do logger e das rotas; o logger registra método, URL, status e duração no evento `finish`. Rotas inexistentes passam pelo middleware 404 e o handler central de erros fica por último, mantendo o formato padrão das respostas.

O middleware Zod `valida(schema)` é aplicado às rotas POST e PUT de produtos e usuários, além dos PATCH com body. Erros de validação, recursos inexistentes e falhas inesperadas passam pelo handler central e usam o mesmo formato `{ status, titulo, detalhe, timestamp }`. A rota de demonstração `GET /api/v1/provocar-erro` chama `next(error)` e só fica registrada fora de `NODE_ENV=production`; o detalhe interno continua oculto na resposta 500 e é registrado no servidor.

### Exercícios de POST — Usuários

`POST /api/v1/users` recebe `{ "nome": "...", "email": "..." }` e retorna o usuário criado com status `201`. `nome` e `email` são obrigatórios; email inválido retorna `400` e email duplicado (ignorando maiúsculas/minúsculas) retorna `409`.

`POST /api/v1/users/batch` recebe um array desses objetos e retorna os usuários criados com status `201`. O lote é validado integralmente: se houver email duplicado no banco ou no próprio lote, nenhum usuário é gravado e a resposta é `409`.

`PUT /api/v1/users/:id` substitui `nome` e `email`, mantendo o ID da URL; ambos os campos são obrigatórios. `PATCH /api/v1/users/:id` mescla `nome` e/ou `email`, ignora `id`, `createdAt` e `updatedAt` do corpo e atualiza `updatedAt` automaticamente. As duas rotas retornam `404` para IDs inexistentes e `409` para email duplicado.

`GET /api/v2/users?page=2&limit=5&nome=ana&email=gmail&sort=-nome` filtra por correspondência parcial, ordena e retorna a segunda página. `meta` inclui `total`, `page`, `limit` e `totalPages`.

**Troca de JSON por MongoDB (3 frases):** O service continua concentrado nas regras de autenticação e chama a mesma interface do model. A implementação do model usa Prisma para consultar a coleção MongoDB, sem exigir que controller e service conheçam detalhes do armazenamento. Assim, separar as camadas reduz o impacto da migração, embora consultas, índices e tratamento de falhas do banco precisem ser adaptados no model.

### Exclusão

`DELETE /api/v1/users/:id` marca o usuário com `deletedAt` e retorna `204`. Usuários removidos não aparecem nas listagens nem em `GET /api/v1/users/:id`.
`DELETE /api/v1/users/:id?force=true` remove o usuário definitivamente.
`PATCH /api/v1/users/:id/restore` restaura um usuário removido.

`DELETE /api/v1/products/:id` apaga o produto definitivamente do Mongo; produtos excluídos não voltam no bootstrap inicial.

### Contrato v1 — Usuários

| Método | Rota | Corpo enviado | Resposta de sucesso | Erros |
|---|---|---|---|---|
| GET | `/api/v1/users` | — | `200: User[]` | 400, 500 |
| GET | `/api/v1/users/:id` | — | `200: User` | 400, 404 |
| POST | `/api/v1/users` | `{ nome, email }` | `201: User` | 400, 409 |
| PUT | `/api/v1/users/:id` | `{ nome, email }` | `200: User` | 400, 404, 409 |
| PATCH | `/api/v1/users/:id` | campos parciais | `200: User` | 400, 404, 409 |
| DELETE | `/api/v1/users/:id` | — | `204: sem corpo` | 400, 404, 409 |

### Contrato v2 — Usuários

| Método | Rota | Corpo enviado | Resposta de sucesso | Erros |
|---|---|---|---|---|
| GET | `/api/v2/users` | — | `200: { data: User[], meta }` | 400, 500 |
| GET | `/api/v2/users/:id` | — | `200: { data: User, meta: null }` | 400, 404 |
| POST | `/api/v2/users` | `{ nome, email }` | `201: { data: User, meta: null }` | 400, 409 |
| PUT | `/api/v2/users/:id` | `{ nome, email }` | `200: { data: User, meta: null }` | 400, 404, 409 |
| PATCH | `/api/v2/users/:id` | campos parciais | `200: { data: User, meta: null }` | 400, 404, 409 |
| DELETE | `/api/v2/users/:id` | — | `204: sem corpo` | 400, 404, 409 |

O DTO público de usuário contém somente `id`, `nome`, `email` e `createdAt`. Campos internos como `deletedAt`, `updatedAt`, `passwordHash` ou `_id` não são serializados.

## Contrato da API

### API v1 — Produtos

A v1 mantém o formato de produto: listas retornam `{ data, meta }`, e operações sobre um produto retornam o produto diretamente. Os campos são filtrados pelo DTO público.

| Método | Rota | Corpo enviado | Resposta de sucesso | Erros |
|---|---|---|---|---|
| GET | `/api/v1/products` | — | `200: { data: Product[], meta }` | 400 |
| GET | `/api/v1/products/:id` | — | `200: Product` | 400, 404 |
| POST | `/api/v1/products` | `{ name, category, price, stock, description? }` | `201: Product` | 400 |
| PUT | `/api/v1/products/:id` | `{ name, category, price, stock, description? }` | `200: Product` | 400, 404 |
| PATCH | `/api/v1/products/:id` | Campos de produto parciais | `200: Product` | 400, 404 |
| DELETE | `/api/v1/products/:id` | — | `204: sem corpo` | 400, 404, 409 |

`GET /api/v1/products` aceita `page` (padrão `1`), `limit` (padrão `20`, máximo `100`), `nome`, `search`, `min` (preço mínimo, inclusive) e `sort`. A ordenação aceita `nome`, `preco`, `id`, `category`, `stock`, `createdAt` e `updatedAt`; use `-` para ordem decrescente. `min` deve ser um número não negativo.

### API v2 — Produtos

A v2 convive com a v1 e usa `{ data, meta }` nas respostas com corpo. Na listagem, `meta` contém os campos de paginação; nas operações de item, `meta` é `null`. A exclusão continua retornando `204` sem corpo.

`GET /api/v2/products` aceita os mesmos filtros, ordenação e paginação da v1.

| Método | Rota | Corpo enviado | Resposta de sucesso | Erros |
|---|---|---|---|---|
| GET | `/api/v2/products` | — | `200: { data: Product[], meta }` | 400 |
| GET | `/api/v2/products/:id` | — | `200: { data: Product, meta: null }` | 400, 404 |
| POST | `/api/v2/products` | `{ name, category, price, stock, description? }` | `201: { data: Product, meta: null }` | 400 |
| PUT | `/api/v2/products/:id` | `{ name, category, price, stock, description? }` | `200: { data: Product, meta: null }` | 400, 404 |
| PATCH | `/api/v2/products/:id` | Campos de produto parciais | `200: { data: Product, meta: null }` | 400, 404 |
| DELETE | `/api/v2/products/:id` | — | `204: sem corpo` | 400, 404, 409 |

### Formato de erros

Todos os erros usam o mesmo formato, inclusive validação, 404 e falhas inesperadas:

```json
{
  "status": 400,
  "titulo": "Dados inválidos",
  "detalhe": "Dados inválidos: nome: nome é obrigatório.",
  "timestamp": "2026-10-23T21:00:00.000Z"
}
```

Erros inesperados retornam detalhe genérico para não expor informações internas; a causa é registrada no servidor.

### Exemplos com curl

Listar produtos na v1:

```bash
curl "http://localhost:3000/api/v1/products"
```

Cadastrar um produto na v1:

```bash
curl -X POST "http://localhost:3000/api/v1/products" \
  -H "Content-Type: application/json" \
  -d '{ "name": "Fone de ouvido", "category": "Áudio", "price": 199.9, "stock": 10 }'
```

Listar produtos na v2:

```bash
curl "http://localhost:3000/api/v2/products"
```

Listar usuários no contrato legado da v1 e no envelope paginado da v2:

```bash
curl "http://localhost:3000/api/v1/users"
curl "http://localhost:3000/api/v2/users?page=1&limit=20"
```

Cadastrar um usuário:

```bash
curl -X POST "http://localhost:3000/api/v1/users" \
  -H "Content-Type: application/json" \
  -d '{ "nome": "Ana", "email": "ana@example.com" }'
```

O Insomnia pode usar `base_url = http://localhost:3000/api/v1` para as chamadas da v1 e `base_url = http://localhost:3000/api/v2` para a v2.
