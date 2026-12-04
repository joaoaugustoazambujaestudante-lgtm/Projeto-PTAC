const productsModel = require('./models/products.model');

function createError(status, message, titulo) {
  const error = new Error(message);
  error.status = status;
  error.titulo = titulo;
  return error;
}

function parsePositiveInteger(value, fallback, field) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !value.trim()) {
    throw createError(400, `O parâmetro ${field} deve ser um inteiro positivo.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw createError(400, `O parâmetro ${field} deve ser um inteiro positivo.`);
  }
  return parsed;
}

function parseOptionalFilter(value, field) {
  if (value === undefined) return '';
  if (typeof value !== 'string') {
    throw createError(400, `O parâmetro ${field} deve ser um texto.`);
  }
  return value.trim();
}

function parseMinimumPrice(value) {
  if (value === undefined) return null;
  const parsed = Number(value);
  if (typeof value !== 'string' || !value.trim() || !Number.isFinite(parsed) || parsed < 0) {
    throw createError(400, 'O parâmetro min deve ser um número não negativo.');
  }
  return parsed;
}

function parseSort(value) {
  const sortFields = {
    id: 'id',
    name: 'name',
    nome: 'name',
    category: 'category',
    price: 'price',
    preco: 'price',
    stock: 'stock',
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
  };
  if (value === undefined) return { sortBy: 'id', sortDirection: 'desc' };
  if (typeof value !== 'string' || !value.trim()) {
    throw createError(400, 'O parâmetro sort deve indicar um campo válido.');
  }

  const descending = value.startsWith('-');
  const field = descending ? value.slice(1) : value;
  const sortBy = sortFields[field];
  if (!sortBy) throw createError(400, 'O campo informado em sort não é permitido.');

  return { sortBy, sortDirection: descending ? 'desc' : 'asc' };
}

async function list(query) {
  const page = parsePositiveInteger(query.page, 1, 'page');
  const limit = Math.min(parsePositiveInteger(query.limit, 20, 'limit'), 100);
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) {
    throw createError(400, 'A combinação de page e limit está fora do intervalo permitido.');
  }
  const sort = parseSort(query.sort);

  const filters = {
    page,
    limit,
    min: parseMinimumPrice(query.min),
    search: parseOptionalFilter(query.search, 'search'),
    name: parseOptionalFilter(query.nome, 'nome'),
    ...sort,
  };
  const [total, data] = await Promise.all([
    productsModel.count(filters),
    productsModel.findAll({ ...filters, offset }),
  ]);
  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function getById(id) {
  const product = await productsModel.findById(id);
  if (!product) throw createError(404, 'Produto não encontrado.', 'Produto não encontrado');
  return product;
}

async function create(data) {
  return productsModel.create(data);
}

async function bootstrap(products) {
  return productsModel.bootstrap(products);
}

async function update(id, data) {
  const product = await getById(id);
  await productsModel.update(id, {
    name: data.name ?? product.name,
    category: data.category ?? product.category,
    price: data.price ?? product.price,
    stock: data.stock ?? product.stock,
    description: data.description === undefined ? product.description : data.description,
    image: data.image === undefined ? product.image : data.image,
  });
  return getById(id);
}

async function updatePartial(id, changes) {
  const product = await getById(id);
  const {
    id: _ignoredId,
    createdAt: _ignoredCreatedAt,
    updatedAt: _ignoredUpdatedAt,
    ...allowedChanges
  } = changes;

  await productsModel.update(id, {
    name: allowedChanges.name ?? product.name,
    category: allowedChanges.category ?? product.category,
    price: allowedChanges.price ?? product.price,
    stock: allowedChanges.stock ?? product.stock,
    description: allowedChanges.description === undefined ? product.description : allowedChanges.description,
    image: allowedChanges.image === undefined ? product.image : allowedChanges.image,
  });
  return getById(id);
}

async function remove(id) {
  const product = await productsModel.findById(id);
  if (!product) throw createError(404, 'Produto não encontrado.', 'Produto não encontrado');
  return productsModel.remove(id);
}

module.exports = { list, getById, create, bootstrap, update, updatePartial, remove };