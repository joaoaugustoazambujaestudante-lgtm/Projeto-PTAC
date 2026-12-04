const fs = require('node:fs/promises');
const path = require('node:path');

const uploadsDirectory = path.join(__dirname, '..', 'uploads');
const productImagesDirectory = path.join(uploadsDirectory, 'products');
const productImagePrefix = '/uploads/products/';

async function removeProductImage(image) {
  if (typeof image !== 'string' || !image.startsWith(productImagePrefix)) return;
  const filename = image.slice(productImagePrefix.length);
  if (!filename || path.basename(filename) !== filename) return;

  try {
    await fs.unlink(path.join(productImagesDirectory, filename));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

module.exports = { uploadsDirectory, productImagesDirectory, removeProductImage };
