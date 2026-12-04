const { prisma } = require('../../prisma-client');

const dateFields = ['createdAt', 'updatedAt', 'deletedAt'];

function toPrismaData(data) {
  const { id: _ignoredId, _id: _ignoredMongoId, ...userData } = data;
  for (const field of dateFields) {
    const value = userData[field];
    if (typeof value === 'string') userData[field] = new Date(value);
  }
  return userData;
}

function toUser(user) {
  if (!user) return null;
  return {
    ...user,
    createdAt: user.createdAt?.toISOString() ?? null,
    updatedAt: user.updatedAt?.toISOString() ?? null,
    deletedAt: user.deletedAt?.toISOString() ?? null,
  };
}

async function findAll({ includeDeleted = false } = {}) {
  const users = await prisma.user.findMany({
    where: includeDeleted ? {} : { deletedAt: null },
  });
  return users.map(toUser);
}

async function findById(id) {
  return toUser(await prisma.user.findFirst({ where: { id, deletedAt: null } }));
}

async function findByIdIncludingDeleted(id) {
  return toUser(await prisma.user.findUnique({ where: { id } }));
}

async function create(data) {
  return toUser(await prisma.user.create({ data: toPrismaData(data) }));
}

async function createMany(dataList) {
  const createdUsers = [];
  for (const data of dataList) {
    createdUsers.push(await create(data));
  }
  return createdUsers;
}

async function update(id, data) {
  try {
    return toUser(await prisma.user.update({
      where: { id },
      data: toPrismaData(data),
    }));
  } catch (error) {
    if (error.code === 'P2025') return null;
    throw error;
  }
}

async function remove(id, { force = false, deletedAt } = {}) {
  if (force) {
    try {
      return toUser(await prisma.user.delete({ where: { id } }));
    } catch (error) {
      if (error.code === 'P2025') return null;
      throw error;
    }
  }

  return update(id, { deletedAt });
}

async function restore(id, updatedAt) {
  return update(id, { deletedAt: null, updatedAt });
}

function parseId(value) {
  if (typeof value === 'string' && /^[a-f\d]{24}$/i.test(value)) return value;

  const error = new Error('Usuário não encontrado.');
  error.status = 404;
  error.titulo = 'Usuário não encontrado';
  throw error;
}

async function connect() {
  await prisma.$connect();
}

async function disconnect() {
  await prisma.$disconnect();
}

module.exports = {
  findAll,
  findById,
  findByIdIncludingDeleted,
  create,
  createMany,
  update,
  remove,
  restore,
  parseId,
  connect,
  disconnect,
};
