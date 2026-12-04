# Tech & Cia

Protótipo de loja virtual de eletrônicos feito com React e Vite. O catálogo
inicial permite buscar produtos, adicionar e ajustar itens no carrinho e
cadastrar, editar ou excluir produtos na área administrativa.

## Executar localmente

```sh
npm install
npm run dev
```

Produtos e carrinho são persistidos no MongoDB pelo PTAS. Inicie a API antes do
Vite. O carrinho também mantém uma cópia local e é associado a uma chave anônima
do navegador, pois o PTAC ainda não possui login ou cadastro de usuários.

## Banco de dados

Na primeira abertura, o PTAC envia seu catálogo inicial ao PTAS. O PTAS cria
somente os itens que ainda não existem, sem sobrescrever dados, e registra que
essa sincronização já ocorreu. A loja sempre mostra a lista recebida do banco;
cadastros e edições vão para o Mongo, e itens excluídos não voltam ao recarregar.
O carrinho também é sincronizado e pode ser atualizado pelo botão
**Atualizar catálogo**.

Também é possível definir a URL inicial no ambiente de desenvolvimento usando
a variável `VITE_API_URL` como endereço base de `/api/v1/products`.
