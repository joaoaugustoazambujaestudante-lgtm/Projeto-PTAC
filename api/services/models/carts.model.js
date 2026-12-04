const { prisma } = require('../../prisma-client');

async function findByKey(cartKey) {
  const cart = await prisma.cart.findUnique({ where: { cartKey } });
  return Array.isArray(cart?.items) ? cart.items : [];
}

async function save(cartKey, items) {
  const cart = await prisma.cart.upsert({
    where: { cartKey },
    update: { items, updatedAt: new Date() },
    create: { cartKey, items },
  });
  return cart.items;
}

module.exports = { findByKey, save };