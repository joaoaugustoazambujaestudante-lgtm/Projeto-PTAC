const { prisma } = require('../../prisma-client');
let bootstrapInProgress;

const orderFields = {
  id: 'legacyId',
  name: 'name',
  category: 'category',
  price: 'price',
  stock: 'stock',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
};

function toProduct(product) {
  if (!product) return null;
  return {
    ...product,
    id: String(product.legacyId ?? product.id),
    description: product.description ?? null,
    image: product.image ?? '',
    createdAt: product.createdAt?.toISOString() ?? null,
    updatedAt: product.updatedAt?.toISOString() ?? null,
  };
}

function findStoredById(id) {
  const where = typeof id === 'number' ? { legacyId: id } : { id };
  return prisma.product.findFirst({ where });
}

async function findAll({ min, search, name, limit, offset, sortBy, sortDirection }) {
  const where = {
    ...(min === null ? {} : { price: { gte: min } }),
    ...(search || name ? {
      AND: [
        ...(search ? [{ OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { category: { contains: search, mode: 'insensitive' } },
        ] }] : []),
        ...(name ? [{ name: { contains: name, mode: 'insensitive' } }] : []),
      ],
    } : {}),
  };
  const direction = sortDirection === 'asc' ? 'asc' : 'desc';
  const orderBy = sortBy === 'id'
    ? [{ legacyId: direction }, { id: 'desc' }]
    : { [orderFields[sortBy] || 'legacyId']: direction };
  const products = await prisma.product.findMany({ where, orderBy, skip: offset, take: limit });
  return products.map(toProduct);
}

function count({ min, search, name }) {
  const where = {
    ...(min === null ? {} : { price: { gte: min } }),
    ...(search || name ? {
      AND: [
        ...(search ? [{ OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { category: { contains: search, mode: 'insensitive' } },
        ] }] : []),
        ...(name ? [{ name: { contains: name, mode: 'insensitive' } }] : []),
      ],
    } : {}),
  };
  return prisma.product.count({ where });
}

async function findById(id) {
  return toProduct(await findStoredById(id));
}

async function create(product) {
  return toProduct(await prisma.product.create({
    data: {
      ...product,
      description: product.description ?? null,
      image: product.image ?? null,
    },
  }));
}

async function runBootstrap(products) {
  const key = 'ptac-catalog-v1';
  if (await prisma.catalogSync.findUnique({ where: { key } })) return 0;

  let created = 0;
  for (const product of products) {
    const existing = await prisma.product.findFirst({
      where: { name: { equals: product.name, mode: 'insensitive' } },
    });
    if (!existing) {
      await create(product);
      created += 1;
    }
  }

  await prisma.catalogSync.create({ data: { key } });
  return created;
}

async function bootstrap(products) {
  if (!bootstrapInProgress) bootstrapInProgress = runBootstrap(products);
  try {
    return await bootstrapInProgress;
  } finally {
    bootstrapInProgress = undefined;
  }
}

async function update(id, product) {
  const stored = await findStoredById(id);
  if (!stored) return null;
  return toProduct(await prisma.product.update({
    where: { id: stored.id },
    data: { ...product, updatedAt: new Date() },
  }));
}

async function remove(id) {
  const stored = await findStoredById(id);
  if (!stored) return null;
  return toProduct(await prisma.product.delete({ where: { id: stored.id } }));
}

module.exports = { findAll, count, findById, create, bootstrap, update, remove };