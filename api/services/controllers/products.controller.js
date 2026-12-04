const productsService = require('../products.service');
const { parseId } = require('./product-helpers');
const { toProductDTO } = require('../dtos/product.dto');
const { removeProductImage } = require('../uploads');

function createProductsController(envelope = false) {
  const respond = (res, status, value) => res.status(status).json(
    envelope ? { data: value, meta: null } : value,
  );
  const route = (handler) => (req, res, next) => handler(req, res).catch(next);

  return {
    list: route(async (req, res) => {
      const result = await productsService.list(req.query);
      res.status(200).json({ data: result.data.map(toProductDTO), meta: result.meta });
    }),
    getById: route(async (req, res) => {
      respond(res, 200, toProductDTO(await productsService.getById(parseId(req.params.id))));
    }),
    create: route(async (req, res) => {
      respond(res, 201, toProductDTO(await productsService.create(req.body)));
    }),
    update: route(async (req, res) => {
      const current = await productsService.getById(parseId(req.params.id));
      const product = await productsService.update(parseId(req.params.id), req.body);
      if (current.image && current.image !== product.image) {
        await removeProductImage(current.image).catch((error) => {
          console.error('Falha ao remover imagem anterior do produto:', error);
        });
      }
      const dto = toProductDTO(product);
      if (!envelope && Object.hasOwn(req.body, 'nome')) dto.nome = dto.name;
      if (!envelope && Object.hasOwn(req.body, 'preco')) dto.preco = dto.price;
      respond(res, 200, dto);
    }),
    patch: route(async (req, res) => {
      const current = await productsService.getById(parseId(req.params.id));
      const product = await productsService.updatePartial(parseId(req.params.id), req.body);
      if (current.image && current.image !== product.image) {
        await removeProductImage(current.image).catch((error) => {
          console.error('Falha ao remover imagem anterior do produto:', error);
        });
      }
      const dto = toProductDTO(product);
      if (!envelope && Object.hasOwn(req.body, 'nome')) dto.nome = dto.name;
      if (!envelope && Object.hasOwn(req.body, 'preco')) dto.preco = dto.price;
      respond(res, 200, dto);
    }),
    remove: route(async (req, res) => {
      const product = await productsService.remove(parseId(req.params.id));
      try {
        await removeProductImage(product.image);
      } catch (error) {
        console.error('Falha ao remover imagem do produto:', error);
      }
      res.status(204).end();
    }),
  };
}

const productsController = createProductsController();
productsController.v2 = createProductsController(true);
productsController.bootstrap = (req, res, next) => (async () => {
    const created = await productsService.bootstrap(req.body.products);
    const result = await productsService.list({ limit: '100' });
    res.status(200).json({ created, data: result.data.map(toProductDTO) });
  })().catch(next);
module.exports = productsController;