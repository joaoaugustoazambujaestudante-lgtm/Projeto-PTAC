function parseId(value) {
  if (/^[1-9]\d*$/.test(value)) return Number(value);
  if (/^[a-f\d]{24}$/i.test(value)) return value;

  const error = new Error('O ID do produto deve ser um inteiro positivo ou um ObjectId válido.');
  error.status = 400;
  throw error;
}

module.exports = { parseId };
