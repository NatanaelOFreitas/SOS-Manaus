import type { Express } from 'express';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { configurarApp } from '../../../configurar-app';
import { Perfil } from '../../usuarios/entidade/perfil';
import { JwtEmissorToken } from '../../usuarios/infraestrutura/jwt-emissor-token';
import { UsuarioRepositorioEmMemoria } from '../../usuarios/testes/usuario-repositorio-em-memoria';
import { ArmazenadorFotosFalso, FOTO_DATA_URL } from '../testes/armazenador-fotos-falso';
import { NotificacaoRepositorioEmMemoria } from '../testes/notificacao-repositorio-em-memoria';
import { NotificadorFalso } from '../testes/notificador-falso';
import { OcorrenciaRepositorioEmMemoria } from '../testes/ocorrencia-repositorio-em-memoria';

/**
 * Testes HTTP da fase 4: F-CIDADÃO (SD06), F-OCORRÊNCIA (SD10) e F-MAPA (SD11),
 * passando por fronteira → controle → entidade.
 */
describe('Fase 4 (HTTP): avaliação, notificações e mapa', () => {
  let app: Express;
  let notificador: NotificadorFalso;
  const tokens: Record<string, string> = {};

  beforeEach(async () => {
    const senhaHash = bcrypt.hashSync('sos12345', 4);
    const usuarios = new UsuarioRepositorioEmMemoria();
    usuarios.adicionar({ id: 'c1', email: 'maria@sosmanaus.com', senhaHash });
    usuarios.adicionar({ id: 'c2', email: 'joao@sosmanaus.com', senhaHash });
    usuarios.adicionar({ id: 'g1', email: 'gestor@sosmanaus.com', senhaHash, perfil: Perfil.GESTOR });
    const ocorrencias = new OcorrenciaRepositorioEmMemoria();
    notificador = new NotificadorFalso();
    app = configurarApp({
      usuarios,
      tokens: new JwtEmissorToken('segredo-de-teste'),
      ocorrencias,
      fotos: new ArmazenadorFotosFalso(),
      notificacoes: new NotificacaoRepositorioEmMemoria(ocorrencias),
      notificador,
    });
    const entrar = async (email: string, canal: string) =>
      (await request(app).post('/auth/login').send({ email, senha: 'sos12345', canal })).body.accessToken as string;
    tokens.maria = await entrar('maria@sosmanaus.com', 'APP_CIDADAO');
    tokens.joao = await entrar('joao@sosmanaus.com', 'APP_CIDADAO');
    tokens.gestor = await entrar('gestor@sosmanaus.com', 'PAINEL_PREFEITURA');
  });

  const auth = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const registrar = async (extra: object = {}) =>
    (
      await request(app)
        .post('/ocorrencias')
        .set(auth('maria'))
        .send({
          foto: FOTO_DATA_URL,
          latitude: -3.1,
          longitude: -60.02,
          bairro: 'Centro',
          categoria: 'BURACO',
          descricao: 'Buraco grande na Av. Eduardo Ribeiro',
          ...extra,
        })
        .expect(201)
    ).body.ocorrencia as { id: string; protocolo: string };
  const mudar = async (id: string, ...status: string[]) => {
    for (const s of status) await request(app).patch(`/ocorrencias/${id}`).set(auth('gestor')).send({ status: s }).expect(200);
  };
  const avaliar = (id: string, corpo: object, quem = 'maria') =>
    request(app).post(`/cidadaos/me/ocorrencias/${id}/avaliacao`).set(auth(quem)).send(corpo);

  describe('SD06 – POST /cidadaos/me/ocorrencias/:id/avaliacao', () => {
    it('fluxo do protótipo: Resolvido → "O problema foi realmente resolvido?" → avaliação', async () => {
      const { id } = await registrar();
      await avaliar(id, { satisfacao: true }).expect(409); // RN04: ainda Recebido
      await mudar(id, 'EA', 'ED', 'RS');

      const minhas = await request(app).get('/ocorrencias/minhas').set(auth('maria')).expect(200);
      expect(minhas.body[0]).toMatchObject({ podeSerAvaliada: true, avaliacao: null });

      const res = await avaliar(id, { satisfacao: true, comentario: 'Consertaram em dois dias' }).expect(201);
      expect(res.body.message).toBe('Obrigado pela avaliação!');
      expect(res.body.ocorrencia).toMatchObject({ podeSerAvaliada: false, avaliacao: { satisfacao: true, comentario: 'Consertaram em dois dias' } });

      const repetida = await avaliar(id, { satisfacao: false }).expect(409);
      expect(repetida.body.codigo).toBe('OCORRENCIA_JA_AVALIADA');
    });

    it('400 sem satisfacao booleana ou com campo extra; 422 com comentário longo; 404 para outro cidadão', async () => {
      const { id } = await registrar();
      await mudar(id, 'EA', 'ED', 'RS');
      await avaliar(id, { satisfacao: 'sim' }).expect(400);
      await avaliar(id, { satisfacao: true, nota: 5 }).expect(400);
      await avaliar(id, { satisfacao: true, comentario: 'x'.repeat(501) }).expect(422);
      await avaliar(id, { satisfacao: true }, 'joao').expect(404);
      await request(app).post(`/cidadaos/me/ocorrencias/${id}/avaliacao`).send({ satisfacao: true }).expect(401);
    });
  });

  describe('SD10 – notificações', () => {
    it('o gestor muda o status e o cidadão recebe a notificação (caixa + push)', async () => {
      const { id, protocolo } = await registrar();
      await mudar(id, 'EA');

      const caixa = await request(app).get('/notificacoes').set(auth('maria')).expect(200);
      expect(caixa.body).toHaveLength(1);
      expect(caixa.body[0]).toMatchObject({ protocolo, status: 'EA', lida: false, mensagem: `A ocorrência ${protocolo} está em análise.` });
      expect(notificador.enviadas).toHaveLength(1);

      await request(app).patch(`/notificacoes/${caixa.body[0].id}/lida`).set(auth('maria')).expect(204);
      await request(app).patch(`/notificacoes/${caixa.body[0].id}/lida`).set(auth('joao')).expect(404);
      expect((await request(app).get('/notificacoes').set(auth('maria'))).body[0].lida).toBe(true);
    });

    it('POST /ocorrencias/protocolo/:protocolo/notificacoes: duplicada (SD08) → acompanhar a existente', async () => {
      const { id, protocolo } = await registrar();

      // João tenta registrar o mesmo problema: 409 com o protocolo existente (RN05)
      const duplicada = await request(app)
        .post('/ocorrencias')
        .set(auth('joao'))
        .send({ foto: FOTO_DATA_URL, latitude: -3.1001, longitude: -60.0201, categoria: 'BURACO', descricao: 'Buraco enorme aqui na avenida' })
        .expect(409);
      expect(duplicada.body.protocoloExistente).toBe(protocolo);

      // SD10: ele pede para receber as notificações dela
      const inscricao = await request(app).post(`/ocorrencias/protocolo/${protocolo}/notificacoes`).set(auth('joao')).expect(201);
      expect(inscricao.body.notificacao).toMatchObject({ protocolo, status: 'RC' });
      await request(app).post(`/ocorrencias/protocolo/${protocolo}/notificacoes`).set(auth('joao')).expect(200);

      // SD09 liberado para ele e as próximas mudanças chegam para os dois
      await request(app).get(`/ocorrencias/protocolo/${protocolo}`).set(auth('joao')).expect(200);
      await mudar(id, 'EA');
      expect((await request(app).get('/notificacoes').set(auth('joao'))).body.map((n: { status: string }) => n.status)).toEqual(['EA', 'RC']);
      expect((await request(app).get('/notificacoes').set(auth('maria'))).body).toHaveLength(1);
    });

    it('404 para protocolo inexistente; 403 para o gestor; 401 sem login', async () => {
      const { protocolo } = await registrar();
      await request(app).post('/ocorrencias/protocolo/SOS-2026-99999/notificacoes').set(auth('joao')).expect(404);
      await request(app).post(`/ocorrencias/protocolo/${protocolo}/notificacoes`).set(auth('gestor')).expect(403);
      await request(app).get('/notificacoes').expect(401);
    });
  });

  describe('SD11 – GET /mapa', () => {
    it('devolve os marcadores da região, sem dados pessoais', async () => {
      const { protocolo } = await registrar();
      await registrar({ latitude: -3.03, longitude: -59.95, categoria: 'LIXO' }); // ~11 km

      const res = await request(app).get('/mapa?latitude=-3.1&longitude=-60.02&raio=2000').set(auth('joao')).expect(200);
      expect(res.body).toMatchObject({ centro: { latitude: -3.1, longitude: -60.02 }, raioMetros: 2000 });
      expect(res.body.marcadores).toHaveLength(1);
      expect(res.body.marcadores[0]).toMatchObject({ protocolo, categoria: 'BURACO', rotuloStatus: 'Recebido' });
      expect(res.body.marcadores[0]).not.toHaveProperty('cidadaoId');

      const lixo = await request(app).get('/mapa?latitude=-3.1&longitude=-60.02&raio=20000&categoria=LIXO').set(auth('joao')).expect(200);
      expect(lixo.body.marcadores.map((m: { categoria: string }) => m.categoria)).toEqual(['LIXO']);
    });

    it('sem coordenadas abre no centro de Manaus; valida os parâmetros; exige login', async () => {
      const res = await request(app).get('/mapa').set(auth('maria')).expect(200);
      expect(res.body.raioMetros).toBe(3000);
      await request(app).get('/mapa?latitude=-3.1').set(auth('maria')).expect(400);
      await request(app).get('/mapa?raio=50000').set(auth('maria')).expect(400);
      await request(app).get('/mapa?categoria=ESGOTO').set(auth('maria')).expect(400);
      await request(app).get('/mapa').set(auth('gestor')).expect(403);
      await request(app).get('/mapa').expect(401);
    });
  });
});
