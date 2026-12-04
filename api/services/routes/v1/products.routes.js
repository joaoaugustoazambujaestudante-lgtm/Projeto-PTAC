const express = require('express');
const productsController = require('../../controllers/products.controller');
const valida = require('../../middleware/valida');
const { productApiSchema, productPatchSchema, productBootstrapSchema } = require('../../schemas/product.schema');

const router = express.Router();

router.post('/bootstrap', valida(productBootstrapSchema), productsController.bootstrap);
router.get('/', productsController.list);
router.get('/:id', productsController.getById);
router.post('/', valida(productApiSchema), productsController.create);
router.put('/:id', valida(productApiSchema), productsController.update);
router.patch('/:id', valida(productPatchSchema), productsController.patch);
router.delete('/:id', productsController.remove);

module.exports = router;
