const fs = require('node:fs');
const path = require('node:path');
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

const express = require('express');
const cors = require('cors');
const productsRoutesV1 = require('./services/routes/v1/products.routes');
const productsRoutesV2 = require('./services/routes/v2/products.routes');
const usersRoutesV1 = require('./services/routes/v1/users.routes');
const usersRoutesV2 = require('./services/routes/v2/users.routes');
const cartsRoutesV1 = require('./services/routes/v1/carts.routes');
const uploadsRoutesV1 = require('./services/routes/v1/uploads.routes');
const { uploadsDirectory } = require('./services/uploads');
const { prisma } = require('./prisma-client');
const requestLogger = require('./services/middleware/request-logger');
const errorHandler = require('./services/middleware/error-handler');

const app = express();
const port = Number(process.env.PORT) || 3000;
const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';

app.use(cors({
  origin: (origin, callback) => callback(null, !origin || origin === frontendOrigin),
}));
app.use(express.json());
app.use('/uploads', express.static(uploadsDirectory));
app.use(requestLogger);
app.get('/api/v1', (req, res) => res.send('Hello, world!'));
app.get('/api/v1/json', (req, res) => {
  res.json({ mensagem: 'Olá em JSON', timestamp: Date.now() });
});
app.get('/api/v1/saudar/:nome', (req, res) => {
  res.send(`Olá, ${req.params.nome}!`);
});
app.get('/api/v1/health', (req, res) => res.status(200).json({ status: 'ok' }));
app.get('/api/v1/soma/:a/:b', (req, res, next) => {
  const a = Number(req.params.a);
  const b = Number(req.params.b);

  if (!req.params.a.trim() || !req.params.b.trim() || !Number.isFinite(a) || !Number.isFinite(b)) {
    const error = new Error('Os parâmetros a e b devem ser números válidos.');
    error.status = 400;
    return next(error);
  }

  res.json({ soma: a + b });
});
app.get('/api/v1/echo', (req, res) => res.json(req.query));
app.use('/api/v1/products', productsRoutesV1);
app.use('/api/v1/users', usersRoutesV1);
app.use('/api/v2/products', productsRoutesV2);
app.use('/api/v2/users', usersRoutesV2);
app.use('/api/v1/cart', cartsRoutesV1);
app.use('/api/v1/uploads', uploadsRoutesV1);
if (process.env.NODE_ENV !== 'production') {
  app.get('/api/v1/provocar-erro', (req, res, next) => {
    try {
      throw new Error('algo explodiu de propósito');
    } catch (error) {
      next(error);
    }
  });
}
app.use((req, res, next) => {
  const error = new Error(`Rota não encontrada: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  error.titulo = 'Rota não encontrada';
  next(error);
});
app.use(errorHandler);

if (require.main === module) {
  prisma.$connect()
    .then(() => {
      app.listen(port, () => {
        console.log(`API da loja de eletrônicos disponível em http://localhost:${port}`);
      });
    })
    .catch((error) => {
      console.error('Falha ao iniciar a API:', error);
      process.exitCode = 1;
    });
}

module.exports = app;