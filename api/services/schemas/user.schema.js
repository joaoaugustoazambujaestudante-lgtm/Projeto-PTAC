const { z } = require('zod');

const userSchema = z.object({
  nome: z.string().trim().min(1, 'nome é obrigatório.'),
  email: z.email('email inválido.').trim(),
});

const userPatchSchema = z.object({
  nome: z.string().trim().min(1, 'nome não pode ser vazio.').optional(),
  email: z.email('email inválido.').trim().optional(),
}).refine(
  (user) => Object.keys(user).length > 0,
  { path: ['body'], message: 'Informe nome e/ou email para atualizar.' }
);

const userBatchSchema = z.array(userSchema);

module.exports = { userSchema, userPatchSchema, userBatchSchema };
