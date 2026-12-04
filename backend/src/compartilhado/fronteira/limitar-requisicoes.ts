import { RequestHandler } from 'express';

/** RNF03: limite de requisições por IP em janelas de um minuto. */
export function limitarRequisicoes(limite: number): RequestHandler {
  const acessos = new Map<string, number>();
  let fimDaJanela = Date.now() + 60_000;

  // shortcut: contagem local por processo, compartilhar os contadores se a API ganhar réplicas.
  return (req, res, next) => {
    const agora = Date.now();
    if (agora >= fimDaJanela) {
      acessos.clear();
      fimDaJanela = agora + 60_000;
    }
    const ip = req.ip ?? 'desconhecido';
    const total = acessos.get(ip) ?? 0;
    if (total >= limite) {
      res.set('Retry-After', String(Math.ceil((fimDaJanela - agora) / 1_000)));
      res.status(429).json({ statusCode: 429, message: 'Muitas tentativas. Aguarde e tente novamente.' });
      return;
    }
    acessos.set(ip, total + 1);
    next();
  };
}
