const express = require('express');
const cartsController = require('../../controllers/carts.controller');

const router = express.Router();

router.get('/:cartKey', cartsController.get);
router.put('/:cartKey', cartsController.save);

module.exports = router;