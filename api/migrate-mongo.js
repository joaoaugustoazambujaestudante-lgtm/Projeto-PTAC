const fs = require('node:fs');
const path = require('node:path');
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { prisma } = require('./prisma-client');

const migrationFile = path.join(__dirname, 'mongo-migration.json');
const migration = fs.existsSync(migrationFile)
  ? JSON.parse(fs.readFileSync(migrationFile, 'utf8'))
  : { products: [], carts: [] };

function toDate(value) {
  return value ? new Date(value) : null;
}

async function migrateProducts(products) {
  for (const product of products) {
    const existing = await prisma.product.findFirst({
      where: { OR: [{ legacyId: product.legacyId }, { name: product.name }] },
    });
    if (existing) {
      if (existing.legacyId == null) {
        await prisma.product.update({ where: { id: existing.id }, data: { legacyId: product.legacyId } });
      }
      continue;
    }

    await prisma.product.create({
      data: {
        name: product.name,
        category: product.category,
        price: product.price,
        stock: product.stock,
        description: product.description,
        image: product.image,
        createdAt: toDate(product.createdAt) || new Date(),
        updatedAt: toDate(product.updatedAt) || new Date(),
        legacyId: product.legacyId,
      },
    });
  }
}

async function migrateCarts(carts) {
  for (const cart of carts) {
    const items = cart.items.map((item) => ({
      ...item,
      id: String(item.id),
    }));
    const existing = await prisma.cart.findUnique({ where: { cartKey: cart.cartKey } });
    if (!existing) {
      await prisma.cart.create({
        data: { cartKey: cart.cartKey, items, updatedAt: toDate(cart.updatedAt) || new Date() },
      });
    }
  }
}

async function main() {
  if (!migration.products.length && !migration.carts.length) {
    console.log('Nenhum backup legado local para importar.');
    return;
  }
  await prisma.$connect();
  const key = 'legacy-products-v1';
  if (await prisma.catalogSync.findUnique({ where: { key } })) {
    console.log('Dados antigos já foram importados.');
    return;
  }
  const activeProducts = migration.products.filter((product) => !product.deletedAt);
  await migrateProducts(activeProducts);
  await migrateCarts(migration.carts);
  await prisma.catalogSync.create({ data: { key } });
  console.log(`Migrados ${activeProducts.length} produtos ativos e ${migration.carts.length} carrinhos.`);
}

main()
  .catch((error) => {
    console.error('Falha ao migrar dados para MongoDB:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
