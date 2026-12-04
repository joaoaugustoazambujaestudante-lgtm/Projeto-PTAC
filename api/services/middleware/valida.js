const { z } = require('zod');

function valida(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const { fieldErrors, formErrors } = z.flattenError(result.error);
      const details = Object.entries(fieldErrors)
        .flatMap(([field, messages]) => messages.map((message) => `${field}: ${message}`));
      details.push(...formErrors);
      const error = new Error(`Dados inválidos: ${details.join(' ')}`);
      error.status = 400;
      error.titulo = 'Dados inválidos';
      return next(error);
    }

    req.body = result.data;
    next();
  };
}

module.exports = valida;