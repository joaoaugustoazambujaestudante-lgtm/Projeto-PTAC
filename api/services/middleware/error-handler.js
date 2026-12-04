function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) ? error.status : 500;
  const body = erroFormat(
    status,
    status >= 500 ? 'Erro interno' : error.titulo || tituloPorStatus(status),
    status >= 500 ? 'Ocorreu um erro inesperado.' : error.message || 'Ocorreu um erro na requisição.'
  );
  if (status >= 500) console.error(error);
  res.status(status).json(body);
}

function erroFormat(status, titulo, detalhe) {
  return { status, titulo, detalhe, timestamp: new Date().toISOString() };
}

function tituloPorStatus(status) {
  if (status === 400) return 'Requisição inválida';
  if (status === 404) return 'Não encontrado';
  if (status === 409) return 'Conflito';
  return 'Erro na requisição';
}

module.exports = errorHandler;