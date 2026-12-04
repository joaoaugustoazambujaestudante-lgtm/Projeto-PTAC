const crypto = require('node:crypto');
const fs = require('node:fs');
const express = require('express');
const multer = require('multer');
const { productImagesDirectory, removeProductImage } = require('../../uploads');

const extensions = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

fs.mkdirSync(productImagesDirectory, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: productImagesDirectory,
    filename: (req, file, callback) => {
      callback(null, `${crypto.randomUUID()}${extensions.get(file.mimetype)}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!extensions.has(file.mimetype)) {
      const error = new Error('Envie uma imagem JPEG, PNG ou WebP.');
      error.status = 400;
      return callback(error);
    }
    callback(null, true);
  },
});

const router = express.Router();

router.post('/products', (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) {
      if (!error.status) error.status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return next(error);
    }
    if (!req.file) {
      const missingFile = new Error('Envie o arquivo no campo image.');
      missingFile.status = 400;
      return next(missingFile);
    }
    res.status(201).json({ image: `/uploads/products/${req.file.filename}` });
  });
});

router.delete('/products/:filename', async (req, res, next) => {
  if (!/^[\da-f-]{36}\.(jpg|png|webp)$/.test(req.params.filename)) {
    const error = new Error('Nome de arquivo inválido.');
    error.status = 400;
    return next(error);
  }

  try {
    await removeProductImage(`/uploads/products/${req.params.filename}`);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

module.exports = router;
