const { z } = require('zod');

const productApiSchema = z.object({
  name: z.string().trim().min(2, 'O nome deve ter pelo menos 2 caracteres.').max(100),
  category: z.string().trim().min(2, 'A categoria deve ter pelo menos 2 caracteres.').max(60),
  price: z.number().finite().positive('O preço deve ser maior que zero.'),
  stock: z.number().int().nonnegative('O estoque deve ser um inteiro não negativo.'),
  description: z.string().trim().max(500).optional(),
  image: z.string().trim().max(500).optional(),
});

const productPatchSchema = productApiSchema.partial().refine(
  (product) => Object.keys(product).length > 0,
  { path: ['body'], message: 'Informe pelo menos um campo para atualizar.' }
);

const productBootstrapSchema = z.object({ products: z.array(productApiSchema).max(100) });

const productInputSchema = z.object({
  name: z.string().trim().min(1, 'name não pode ser vazio.').max(100).optional(),
  nome: z.string().trim().min(1, 'nome não pode ser vazio.').max(100).optional(),
  category: z.string().trim().min(2).max(60).optional(),
  preco: z.number().finite().positive('preco deve ser maior que zero.').optional(),
  price: z.number().finite().positive('price deve ser maior que zero.').optional(),
  stock: z.number().int().nonnegative().optional(),
  description: z.string().trim().max(500).optional(),
  image: z.string().trim().max(500).optional(),
}).superRefine((input, ctx) => {
  if (input.nome === undefined && input.name === undefined) {
    ctx.addIssue({ code: 'custom', path: ['nome'], message: 'nome é obrigatório.' });
  }
  if (input.preco === undefined && input.price === undefined) {
    ctx.addIssue({ code: 'custom', path: ['preco'], message: 'preco é obrigatório.' });
  }
});

const productSchema = productInputSchema.transform((input) => ({
  name: input.name ?? input.nome,
  category: input.category ?? 'Geral',
  price: input.price ?? input.preco,
  stock: input.stock ?? 0,
  description: input.description,
  image: input.image,
}));

const productUpdateSchema = productInputSchema.transform((input) => {
  return {
    name: input.name ?? input.nome,
    category: input.category,
    price: input.price ?? input.preco,
    stock: input.stock,
    description: input.description,
    image: input.image,
  };
});

const productLessonPatchSchema = z.object({
  id: z.unknown().optional(),
  createdAt: z.unknown().optional(),
  updatedAt: z.unknown().optional(),
  name: z.string().trim().min(2).optional(),
  nome: z.string().trim().min(2).optional(),
  category: z.string().trim().min(2).optional(),
  preco: z.number().finite().positive().optional(),
  price: z.number().finite().positive().optional(),
  stock: z.number().int().nonnegative().optional(),
  description: z.string().trim().max(500).optional(),
  image: z.string().trim().max(500).optional(),
}).transform((input) => {
  const result = {};
  if (input.name !== undefined || input.nome !== undefined) {
    result.name = input.name ?? input.nome;
    result.nome = input.nome ?? result.name;
  }
  if (input.price !== undefined || input.preco !== undefined) {
    result.price = input.price ?? input.preco;
    result.preco = input.preco ?? result.price;
  }
  if (input.category !== undefined) result.category = input.category;
  if (input.stock !== undefined) result.stock = input.stock;
  if (input.description !== undefined) result.description = input.description;
  if (input.image !== undefined) result.image = input.image;
  return result;
}).refine(
  (product) => Object.keys(product).length > 0,
  { path: ['body'], message: 'Informe pelo menos um campo para atualizar.' }
);

module.exports = {
  productSchema,
  productApiSchema,
  productUpdateSchema,
  productPatchSchema,
  productBootstrapSchema,
  productLessonPatchSchema,
};