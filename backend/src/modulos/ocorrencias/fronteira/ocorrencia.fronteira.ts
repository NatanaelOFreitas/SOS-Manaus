import express, { Router, Response } from 'express';
import { limitarRequisicoes } from '../../../compartilhado/fronteira/limitar-requisicoes';
import { UsuarioControle } from '../../usuarios/controle/usuario.controle';
import { exigirSessao, sessaoDe } from '../../usuarios/fronteira/sessao';
import { OcorrenciaControle } from '../controle/ocorrencia.controle';
import { Ator } from '../entidade/atores';
import { ehCategoria } from '../entidade/categoria';
import { ehStatus } from '../entidade/status';
import { lerCorpo, lerFiltros, lerFoto, lerNumero, lerTextoOpcional } from './validacao';

/**
 * FRONTEIRA F-OCORRÊNCIA (Diagrama de Classes Geral).
 *
 * | Rota                                     | Diagrama | Mensagem 1 (ator → F-OCORRÊNCIA)                         |
 * |------------------------------------------|----------|----------------------------------------------------------|
 * | POST   /ocorrencias                      | SD08     | inserirRegistroOcorrencia(foto, local, categoria, descricao) |
 * | GET    /ocorrencias/minhas               | SD05     | solicitaVisualizarOcorrenciasCidadao()                   |
 * | GET    /ocorrencias/protocolo/:protocolo | SD09     | solicitaAcompanharOcorrencias(protocolo)                 |
 * | GET    /ocorrencias                      | SD12     | solicitaVisualizarOcorrenciasPrefeitura()                |
 * | GET    /ocorrencias/busca                | SD14     | solicitaBuscarProtocolo(protocolo, categoria)            |
 * | PATCH  /ocorrencias/:id                  | SD13     | solicitaAtualizarOcorrencia(status)                      |
 * | DELETE /ocorrencias/:id                  | SD16     | solicitaRemoverOcorrencias()                             |
 * | GET    /painel                           | SD15     | solicitaAcessarPainelPrincipal()                         |
 * | POST   /ocorrencias/protocolo/:protocolo/notificacoes | SD10 | solicitarReceberNotificacao(protocolo)            |
 * | GET    /notificacoes                     | SD10     | (caixa de notificações do app)                           |
 * | PATCH  /notificacoes/:id/lida            | SD10     | (marcar como lida)                                       |
 *
 * Todas exigem usuário logado (SD01). O ator de cada caso de uso é conferido pela entidade.
 */
export function fronteiraOcorrencia(controle: OcorrenciaControle, usuarioControle: UsuarioControle): Router {
  const rotas = Router();
  rotas.use(['/ocorrencias', '/painel', '/notificacoes'], exigirSessao(usuarioControle));
  const ator = (res: Response): Ator => {
    const sessao = sessaoDe(res);
    return { id: sessao.idUsuario, perfil: sessao.perfil };
  };
  const invalido = (res: Response, mensagem: string) => res.status(400).json({ statusCode: 400, message: mensagem });

  /**
   * SD08 – 1: inserirRegistroOcorrencia(foto, local, categoria, descricao) → 1.1 processaRegistroOcorrencia.
   * A foto vai no próprio JSON (data URL base64, até 5 MB), por isso esta rota aceita corpo maior.
   * `observacaoInterna` e `protocolo`, que aparecem no diagrama, não são aceitos do cidadão:
   * o protocolo é gerado pelo sistema (RN01) e a observação interna é do gestor (SD13).
   * Respostas: 201 com o protocolo; 409 = 1.1.1.2.1.1 mensagemOcorrenciaDuplicada().
   */
  rotas.post('/ocorrencias', limitarRequisicoes(10), express.json({ limit: '8mb' }), async (req, res) => {
    const corpo = lerCorpo(req.body, ['foto', 'latitude', 'longitude', 'endereco', 'bairro', 'categoria', 'descricao']);
    const foto = lerFoto(corpo?.foto);
    const latitude = lerNumero(corpo?.latitude);
    const longitude = lerNumero(corpo?.longitude);
    const endereco = lerTextoOpcional(corpo?.endereco, 300);
    const bairro = lerTextoOpcional(corpo?.bairro, 120);
    const descricao = corpo?.descricao;
    if (!corpo || !foto) {
      invalido(res, 'Envie a foto como imagem JPEG, PNG ou WebP (data URL base64), com até 5 MB.');
      return;
    }
    if (latitude === null || longitude === null || endereco === null || bairro === null || !ehCategoria(corpo.categoria) || typeof descricao !== 'string') {
      invalido(res, 'Informe localização, categoria e descrição válidas.');
      return;
    }
    const ocorrencia = await controle.processaRegistroOcorrencia({
      ator: ator(res),
      foto,
      local: { latitude, longitude, endereco, bairro },
      categoria: corpo.categoria,
      descricao,
    });
    res.status(201).json({ message: 'Ocorrência registrada com sucesso!', ocorrencia });
  });

  /** SD05 – 1: solicitaVisualizarOcorrenciasCidadao() → 1.1 processaVisualizarOcorrenciasCidadao. */
  rotas.get('/ocorrencias/minhas', async (_req, res) => {
    res.json(await controle.processaVisualizarOcorrenciasCidadao(ator(res)));
  });

  /**
   * SD09 – 1: solicitaAcompanharOcorrencias(protocolo) → 1.1 acessaAcompanharStatus(protocolo).
   * Resposta = 1.1.2 mostrarStatus(status), com a linha do tempo das transições.
   */
  rotas.get('/ocorrencias/protocolo/:protocolo', async (req, res) => {
    res.json(await controle.acessaAcompanharStatus(ator(res), String(req.params.protocolo)));
  });

  /**
   * SD14 – 1: solicitaBuscarProtocolo(protocolo, categoria) → 1.1 processaBuscarProtocolo.
   * ?protocolo=SOS-2026-00042 e/ou ?categoria=BURACO (pelo menos um dos dois).
   */
  rotas.get('/ocorrencias/busca', async (req, res) => {
    const protocolo = typeof req.query.protocolo === 'string' && req.query.protocolo.trim() ? req.query.protocolo : undefined;
    const categoria = req.query.categoria;
    if ((categoria !== undefined && !ehCategoria(categoria)) || (protocolo === undefined && categoria === undefined)) {
      invalido(res, 'Informe um protocolo e/ou uma categoria válida.');
      return;
    }
    res.json(await controle.processaBuscarProtocolo(ator(res), protocolo, ehCategoria(categoria) ? categoria : undefined));
  });

  /**
   * SD12 – 1: solicitaVisualizarOcorrenciasPrefeitura() → 1.1 processaVisualizarOcorrenciasPrefeitura.
   * Filtros da RN07 na query string: categoria, status, bairro, latitude/longitude/raio, limite, pagina.
   */
  rotas.get('/ocorrencias', async (req, res) => {
    const filtros = lerFiltros(req.query as Record<string, unknown>);
    if (!filtros) {
      invalido(res, 'Filtros inválidos.');
      return;
    }
    res.json(await controle.processaVisualizarOcorrenciasPrefeitura(ator(res), filtros));
  });

  /**
   * SD13 – 1: solicitaAtualizarOcorrencia(status) → 1.1 processaAtualizarOcorrencias(status).
   * Corpo: { "status": "EA" | "ED" | "RS" | "RU", "observacaoInterna"?: texto ou null }.
   * 409 quando a mudança não existe no Diagrama de Estados – Ocorrência.
   */
  rotas.patch('/ocorrencias/:id', async (req, res) => {
    const corpo = lerCorpo(req.body, ['status', 'observacaoInterna']);
    const mensagem = 'Informe um status válido (RC, EA, ED, RS ou RU) e/ou a observação interna.';
    if (!corpo || (corpo.status === undefined && corpo.observacaoInterna === undefined)) {
      invalido(res, mensagem);
      return;
    }
    if (corpo.status !== undefined && !ehStatus(corpo.status)) {
      invalido(res, mensagem);
      return;
    }
    // observacaoInterna: texto (até 1000 caracteres), null para apagar, ou ausente para manter
    let observacaoInterna: string | null | undefined;
    if (corpo.observacaoInterna === null) observacaoInterna = null;
    else if (corpo.observacaoInterna !== undefined) {
      const texto = lerTextoOpcional(corpo.observacaoInterna, 1000);
      if (typeof texto !== 'string') {
        invalido(res, mensagem);
        return;
      }
      observacaoInterna = texto;
    }
    const ocorrencia = await controle.processaAtualizarOcorrencias({
      ator: ator(res),
      idOcorrencia: String(req.params.id),
      status: ehStatus(corpo.status) ? corpo.status : undefined,
      observacaoInterna,
    });
    res.json({ message: 'Ocorrência atualizada.', ocorrencia });
  });

  /**
   * SD16 – 1: solicitaRemoverOcorrencias() → 1.1 processaRemoverOcorrencias.
   * 1.1.1 solicitaDelete(): sem `?confirmacao=true`, responde 428 pedindo confirmação.
   * 1.1.1.1 confirmarDelete(): com a confirmação, a ocorrência é removida (logicamente).
   * 1.1.1.1.2 mensagemDelete(): resposta 200 com a mensagem.
   */
  rotas.delete('/ocorrencias/:id', async (req, res) => {
    await controle.processaRemoverOcorrencias({
      ator: ator(res),
      idOcorrencia: String(req.params.id),
      confirmacao: req.query.confirmacao === 'true',
    });
    res.json({ message: 'Ocorrência removida com sucesso.' });
  });

  /**
   * SD10 – 1: solicitarReceberNotificacao(protocolo) → 1.1 processaReceberNotificacao(protocolo).
   * 201 com a notificação do status atual (1.1.1.1 notificar(protocolo, status));
   * 200 quando o usuário já recebia as notificações desta ocorrência.
   */
  rotas.post('/ocorrencias/protocolo/:protocolo/notificacoes', async (req, res) => {
    const notificacao = await controle.processaReceberNotificacao(ator(res), String(req.params.protocolo));
    if (notificacao) {
      res.status(201).json({ message: 'Você receberá as notificações desta ocorrência.', notificacao });
    } else {
      res.json({ message: 'Você já recebe as notificações desta ocorrência.' });
    }
  });

  /** SD10 (recebimento): notificações do usuário do app, mais recentes primeiro. */
  rotas.get('/notificacoes', async (_req, res) => {
    res.json(await controle.processaListarNotificacoes(ator(res)));
  });

  /** SD10 (recebimento): marca a notificação como lida. */
  rotas.patch('/notificacoes/:id/lida', async (req, res) => {
    await controle.processaMarcarNotificacaoLida(ator(res), String(req.params.id));
    res.status(204).end();
  });

  /** SD15 – 1: solicitaAcessarPainelPrincipal() → 1.1 processaAcessarPainelPrincipal. */
  rotas.get('/painel', async (_req, res) => {
    res.json(await controle.processaAcessarPainelPrincipal(ator(res)));
  });

  return rotas;
}
