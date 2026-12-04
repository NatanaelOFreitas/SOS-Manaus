import { Router } from 'express';
import { UsuarioControle } from '../../usuarios/controle/usuario.controle';
import { exigirSessao, sessaoDe } from '../../usuarios/fronteira/sessao';
import { LocalMapa, MapaControle } from '../controle/mapa.controle';
import { Categoria, ehCategoria } from '../entidade/categoria';
import { ehStatus, StatusOcorrencia } from '../entidade/status';
import { lerNumero } from './validacao';

/** Sem coordenadas, o mapa abre no centro de Manaus. */
export const CENTRO_MANAUS = { latitude: -3.1190, longitude: -60.0217 };
const RAIO_PADRAO_METROS = 3_000;
const RAIO_MAXIMO_METROS = 20_000;

/**
 * FRONTEIRA F-MAPA (Diagrama de Classes Geral).
 *
 * | Rota      | Diagrama | Mensagem 1 (Usuário do app → F-MAPA) |
 * |-----------|----------|---------------------------------------|
 * | GET /mapa | SD11     | solicitarVisualizaMapa()              |
 *
 * Query: latitude, longitude e raio (metros, até 20 km) da área visível no mapa;
 * categoria e status opcionais. Exige usuário logado (SD01).
 */
export function fronteiraMapa(controle: MapaControle, usuarioControle: UsuarioControle): Router {
  const rotas = Router();

  /** SD11 – 1: solicitarVisualizaMapa() → 1.1 processaVisualizarMapa(local). */
  rotas.get('/mapa', exigirSessao(usuarioControle), async (req, res) => {
    const local = lerLocalMapa(req.query as Record<string, unknown>);
    const { categoria, status } = req.query;
    if (!local || (categoria !== undefined && !ehCategoria(categoria)) || (status !== undefined && !ehStatus(status))) {
      res.status(400).json({ statusCode: 400, message: 'Informe latitude, longitude, raio (até 20 km), categoria e status válidos.' });
      return;
    }
    const sessao = sessaoDe(res);
    const marcadores = await controle.processaVisualizarMapa({ id: sessao.idUsuario, perfil: sessao.perfil }, local, {
      categoria: categoria as Categoria | undefined,
      status: status as StatusOcorrencia | undefined,
    });
    res.json({ centro: { latitude: local.latitude, longitude: local.longitude }, raioMetros: local.raioMetros, marcadores });
  });

  return rotas;
}

/** SD11 `local`: centro e raio da área do mapa. Latitude e longitude vêm juntas ou nenhuma. */
function lerLocalMapa(query: Record<string, unknown>): LocalMapa | null {
  const temCentro = query.latitude !== undefined || query.longitude !== undefined;
  const latitude = temCentro ? lerNumero(query.latitude) : CENTRO_MANAUS.latitude;
  const longitude = temCentro ? lerNumero(query.longitude) : CENTRO_MANAUS.longitude;
  const raio = query.raio === undefined ? RAIO_PADRAO_METROS : lerNumero(query.raio);
  if (latitude === null || longitude === null || raio === null) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;
  if (raio <= 0 || raio > RAIO_MAXIMO_METROS) return null;
  return { latitude, longitude, raioMetros: raio };
}
