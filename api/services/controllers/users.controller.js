const usersService = require('../users.service');
const { toUserDTO } = require('../dtos/user.dto');

function createUsersController(envelope = false) {
  const respond = (res, status, data, meta = null) => res.status(status).json(
    envelope ? { data, meta } : data,
  );
  const route = (handler) => (req, res, next) => handler(req, res).catch(next);
  const getId = (req) => usersService.parseUserId(req.params.id);

  return {
    create: route(async (req, res) => respond(res, 201, toUserDTO(await usersService.createUser(req.body)))),
    createBatch: route(async (req, res) => {
      const users = (await usersService.createBatch(req.body)).map(toUserDTO);
      respond(res, 201, users);
    }),
    list: route(async (req, res) => {
      const result = await usersService.list(req.query);
      respond(res, 200, result.data.map(toUserDTO), result.meta);
    }),
    getById: route(async (req, res) => {
      respond(res, 200, toUserDTO(await usersService.getById(getId(req))));
    }),
    replace: route(async (req, res) => {
      respond(res, 200, toUserDTO(await usersService.updateUser(getId(req), req.body)));
    }),
    patch: route(async (req, res) => {
      respond(res, 200, toUserDTO(await usersService.patch(getId(req), req.body)));
    }),
    remove: route(async (req, res) => {
      await usersService.remove(getId(req), req.query.force === 'true');
      res.status(204).end();
    }),
    restore: route(async (req, res) => {
      respond(res, 200, toUserDTO(await usersService.restore(getId(req))));
    }),
  };
}

const usersController = createUsersController();
usersController.v2 = createUsersController(true);
module.exports = usersController;
