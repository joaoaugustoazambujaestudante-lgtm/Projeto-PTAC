const cartsModel = require('../models/carts.model');

async function get(req, res, next) {
  try {
    res.status(200).json({ items: await cartsModel.findByKey(req.params.cartKey) });
  } catch (error) {
    next(error);
  }
}

async function save(req, res, next) {
  try {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length > 100 || items.some((item) => (
      !item || typeof item.id !== 'string' || item.id.length > 100
      || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 999
    ))) {
      const error = new Error('O carrinho deve conter até 100 itens com produto e quantidade válidos.');
      error.status = 400;
      return next(error);
    }

    res.status(200).json({ items: await cartsModel.save(req.params.cartKey, items) });
  } catch (error) {
    next(error);
  }
}

module.exports = { get, save };