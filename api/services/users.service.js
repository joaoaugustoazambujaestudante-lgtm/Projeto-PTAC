const usersModel = require('./models/users.model');

let writeLock = Promise.resolve();

function createError(status, message, titulo) {
  const error = new Error(message);
  error.status = status;
  error.titulo = titulo;
  return error;
}

function parseUserId(value) {
  const id = usersModel.parseId(value);
  if (id === null) {
    throw createError(400, 'O ID do usuário é inválido.', 'ID inválido');
  }
  return id;
}

async function withWriteLock(operation) {
  const previous = writeLock;
  let release;
  writeLock = new Promise((resolve) => {
    release = resolve;
  });
  await previous;

  try {
    return await operation();
  } finally {
    release();
  }
}

function ensureUniqueEmails(users, newUsers) {
  const emails = new Set(users.map((user) => user.email.toLowerCase()));
  for (const user of newUsers) {
    const email = user.email.toLowerCase();
    if (emails.has(email)) {
      throw createError(409, 'Já existe um usuário com este email.', 'Email duplicado');
    }
    emails.add(email);
  }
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

function parseTextFilter(value, field) {
  if (value === undefined) return '';
  if (typeof value !== 'string') {
    throw createError(400, `O parâmetro ${field} deve ser um texto.`);
  }
  return value.trim().toLocaleLowerCase();
}

function parseSort(value) {
  const sortFields = { id: 'id', nome: 'nome', email: 'email' };
  if (value === undefined) return null;
  if (typeof value !== 'string' || !value.trim()) {
    throw createError(400, 'O parâmetro sort deve indicar um campo válido.');
  }

  const descending = value.startsWith('-');
  const field = descending ? value.slice(1) : value;
  const sortBy = sortFields[field];
  if (!sortBy) throw createError(400, 'O campo informado em sort não é permitido.');
  return { sortBy, descending };
}

function compareValues(firstValue, secondValue) {
  if (typeof firstValue === 'number' && typeof secondValue === 'number') {
    return firstValue - secondValue;
  }
  return String(firstValue ?? '').localeCompare(
    String(secondValue ?? ''),
    'pt-BR',
    { sensitivity: 'base' }
  );
}

async function createUser(input) {
  return withWriteLock(async () => {
    const users = await usersModel.findAll({ includeDeleted: true });
    ensureUniqueEmails(users, [input]);
    try {
      return await usersModel.create(input);
    } catch (error) {
      if (error.code === 'P2002') {
        throw createError(409, 'Já existe um usuário com este email.', 'Email duplicado');
      }
      throw error;
    }
  });
}

async function createBatch(input) {
  return withWriteLock(async () => {
    const users = await usersModel.findAll({ includeDeleted: true });
    ensureUniqueEmails(users, input);
    try {
      return await usersModel.createMany(input);
    } catch (error) {
      if (error.code === 'P2002') {
        throw createError(409, 'Já existe um usuário com este email.', 'Email duplicado');
      }
      throw error;
    }
  });
}

async function list(query = {}) {
  const page = parsePositiveInteger(query.page, 1, 'page');
  const limit = Math.min(parsePositiveInteger(query.limit, 20, 'limit'), 100);
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) {
    throw createError(400, 'A combinação de page e limit está fora do intervalo permitido.');
  }

  const nameFilter = parseTextFilter(query.nome, 'nome');
  const emailFilter = parseTextFilter(query.email, 'email');
  const sort = parseSort(query.sort);
  const filteredUsers = (await usersModel.findAll()).filter((user) => (
    user.nome.toLocaleLowerCase().includes(nameFilter)
    && user.email.toLocaleLowerCase().includes(emailFilter)
  ));
  const orderedUsers = sort
    ? [...filteredUsers].sort((firstUser, secondUser) => {
      const comparison = compareValues(firstUser[sort.sortBy], secondUser[sort.sortBy]);
      return sort.descending ? -comparison : comparison;
    })
    : filteredUsers;

  return {
    data: orderedUsers.slice(offset, offset + limit),
    meta: {
      total: filteredUsers.length,
      page,
      limit,
      totalPages: Math.ceil(filteredUsers.length / limit),
    },
  };
}

async function getById(id) {
  const user = await usersModel.findById(id);
  if (!user) {
    throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
  }
  return user;
}

async function updateUser(id, input) {
  return withWriteLock(async () => {
    const currentUser = await usersModel.findByIdIncludingDeleted(id);
    if (!currentUser) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }
    if (currentUser.deletedAt) {
      throw createError(409, 'Usuário removido. Restaure-o antes de atualizar.', 'Usuário removido');
    }

    const otherUsers = (await usersModel.findAll({ includeDeleted: true }))
      .filter((user) => user.id !== id);
    ensureUniqueEmails(otherUsers, [input]);
    const updatedUser = await usersModel.update(id, {
      ...input,
      createdAt: currentUser.createdAt,
      updatedAt: new Date().toISOString(),
    });
    if (!updatedUser) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }
    return updatedUser;
  });
}

async function patch(id, input) {
  return withWriteLock(async () => {
    const currentUser = await usersModel.findByIdIncludingDeleted(id);
    if (!currentUser) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }
    if (currentUser.deletedAt) {
      throw createError(409, 'Usuário removido. Restaure-o antes de atualizar.', 'Usuário removido');
    }

    const updatedUser = {
      ...currentUser,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    const otherUsers = (await usersModel.findAll({ includeDeleted: true }))
      .filter((user) => user.id !== id);
    ensureUniqueEmails(otherUsers, [updatedUser]);
    const savedUser = await usersModel.update(id, updatedUser);
    if (!savedUser) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }
    return savedUser;
  });
}

async function remove(id, force = false) {
  return withWriteLock(async () => {
    const user = await usersModel.findByIdIncludingDeleted(id);
    if (!user) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }

    if (!force && user.deletedAt) {
      throw createError(409, 'Usuário já removido.', 'Usuário já removido');
    }

    const removedUser = await usersModel.remove(id, {
      force,
      deletedAt: new Date().toISOString(),
    });
    if (!removedUser) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }
  });
}

async function restore(id) {
  return withWriteLock(async () => {
    const user = await usersModel.findByIdIncludingDeleted(id);
    if (!user) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }
    if (!user.deletedAt) {
      throw createError(409, 'Usuário não está removido.', 'Usuário ativo');
    }

    const restoredUser = await usersModel.restore(id, new Date().toISOString());
    if (!restoredUser) {
      throw createError(404, 'Usuário não encontrado.', 'Usuário não encontrado');
    }
    return restoredUser;
  });
}

module.exports = {
  createUser,
  createBatch,
  parseUserId,
  list,
  getById,
  updateUser,
  patch,
  remove,
  restore,
};
