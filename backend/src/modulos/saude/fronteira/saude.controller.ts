import { RequestHandler } from 'express';

/** Endpoint técnico usado pelo healthcheck do Docker Compose. */
export const verificarSaude: RequestHandler = (_req, res) => {
  res.json({ status: 'ok', servico: 'sos-manaus-api', horario: new Date().toISOString() });
};
