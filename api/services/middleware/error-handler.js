function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const bancoIndisponivel = ['P1001', 'P1002', 'P1017'].includes(error.code)
    || (error.code === 'P2010' && /server selection|fatal alert|replicasetnoprimary/i.test(error.meta?.message || ''));
  const status = bancoIndisponivel ? 503 : Number.isInteger(error.status) ? error.status : 500;
  const body = erroFormat(
    status,
    bancoIndisponivel ? 'Banco MongoDB indisponível' : status >= 500 ? 'Erro interno' : error.titulo || tituloPorStatus(status),
    bancoIndisponivel
      ? 'A conexão com o MongoDB falhou. Confira o estado do cluster, a allowlist de IP e a URI do banco.'
      : status >= 500 ? 'Ocorreu um erro inesperado.' : error.message || 'Ocorreu um erro na requisição.'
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