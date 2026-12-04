const express = require('express');
const usersController = require('../../controllers/users.controller').v2;
const valida = require('../../middleware/valida');
const { userSchema, userPatchSchema, userBatchSchema } = require('../../schemas/user.schema');

const router = express.Router();

router.post('/batch', valida(userBatchSchema), usersController.createBatch);
router.post('/', valida(userSchema), usersController.create);
router.get('/', usersController.list);
router.get('/:id', usersController.getById);
router.put('/:id', valida(userSchema), usersController.replace);
router.patch('/:id/restore', usersController.restore);
router.patch('/:id', valida(userPatchSchema), usersController.patch);
router.delete('/:id', usersController.remove);

module.exports = router;
