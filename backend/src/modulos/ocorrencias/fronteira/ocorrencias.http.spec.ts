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
 * Testes da FRONTEIRA F-OCORRÊNCIA (Jest + Supertest): requisições HTTP reais passando por
 * fronteira → controle → entidade. Só o banco e o disco são trocados por memória.
 */
describe('F-OCORRÊNCIA (HTTP)', () => {
  let app: Express;
  let ocorrencias: OcorrenciaRepositorioEmMemoria;
  const tokens: Record<string, string> = {};

  beforeEach(async () => {
    const senhaHash = bcrypt.hashSync('sos12345', 4);
    const usuarios = new UsuarioRepositorioEmMemoria();
    usuarios.adicionar({ id: 'c1', email: 'maria@sosmanaus.com', senhaHash });
    usuarios.adicionar({ id: 'c2', email: 'joao@sosmanaus.com', senhaHash });
    usuarios.adicionar({ id: 'g1', email: 'gestor@sosmanaus.com', senhaHash, perfil: Perfil.GESTOR });
    usuarios.adicionar({ id: 'a1', email: 'admin@sosmanaus.com', senhaHash, perfil: Perfil.ADMINISTRADOR });
    ocorrencias = new OcorrenciaRepositorioEmMemoria();
    app = configurarApp({
      usuarios,
      tokens: new JwtEmissorToken('segredo-de-teste'),
      ocorrencias,
      fotos: new ArmazenadorFotosFalso(),
      notificacoes: new NotificacaoRepositorioEmMemoria(ocorrencias),
      notificador: new NotificadorFalso(),
    });

    const entrar = async (email: string, canal: string) =>
      (await request(app).post('/auth/login').send({ email, senha: 'sos12345', canal })).body.accessToken as string;
    tokens.maria = await entrar('maria@sosmanaus.com', 'APP_CIDADAO');
    tokens.joao = await entrar('joao@sosmanaus.com', 'APP_CIDADAO');
    tokens.gestor = await entrar('gestor@sosmanaus.com', 'PAINEL_PREFEITURA');
    tokens.admin = await entrar('admin@sosmanaus.com', 'PAINEL_PREFEITURA');
  });

  const auth = (quem: string) => ({ Authorization: `Bearer ${tokens[quem]}` });
  const novaOcorrencia = {
    foto: FOTO_DATA_URL,
    latitude: -3.1,
    longitude: -60.02,
    bairro: 'Centro',
    categoria: 'BURACO',
    descricao: 'Buraco grande na Av. Eduardo Ribeiro',
  };
  const registrar = (quem = 'maria', corpo: object = novaOcorrencia) =>
    request(app).post('/ocorrencias').set(auth(quem)).send(corpo);

  it('fluxo do protótipo: registra → acompanha → gestor atualiza até Resolvido → painel', async () => {
    // SD08: 201 com o protocolo
    const criada = await registrar().expect(201);
    const { id, protocolo } = criada.body.ocorrencia;
    expect(criada.body.message).toBe('Ocorrência registrada com sucesso!');
    expect(protocolo).toMatch(/^SOS-\d{4}-00001$/);

    // SD05: aparece em "minhas"
    const minhas = await request(app).get('/ocorrencias/minhas').set(auth('maria')).expect(200);
    expect(minhas.body).toHaveLength(1);

    // SD13: RC → EA → ED → RS
    for (const status of ['EA', 'ED', 'RS']) {
      await request(app).patch(`/ocorrencias/${id}`).set(auth('gestor')).send({ status }).expect(200);
    }

    // SD09: o cidadão vê o status e a linha do tempo
    const status = await request(app).get(`/ocorrencias/protocolo/${protocolo}`).set(auth('maria')).expect(200);
    expect(status.body.historico.map((h: { status: string }) => h.status)).toEqual(['RC', 'EA', 'ED', 'RS']);

    // SD15: painel
    const painel = await request(app).get('/painel').set(auth('gestor')).expect(200);
    expect(painel.body.porStatus.RS).toBe(1);
  });

  it('SD08: 409 mensagemOcorrenciaDuplicada com o protocolo existente', async () => {
    const primeira = await registrar().expect(201);
    const repetida = await registrar('joao', { ...novaOcorrencia, longitude: -60.0202 }).expect(409);
    expect(repetida.body).toMatchObject({ codigo: 'OCORRENCIA_DUPLICADA', protocoloExistente: primeira.body.ocorrencia.protocolo });
  });

  it('SD08: 400 para foto inválida, campos do diagrama que não vêm do cidadão ou categoria desconhecida', async () => {
    await registrar('maria', { ...novaOcorrencia, foto: 'data:image/jpeg;base64,bm90LWFuLWltYWdl' }).expect(400);
    await registrar('maria', { ...novaOcorrencia, protocolo: 'SOS-2026-99999' }).expect(400);
    await registrar('maria', { ...novaOcorrencia, observacaoInterna: 'x' }).expect(400);
    await registrar('maria', { ...novaOcorrencia, categoria: 'TERREMOTO' }).expect(400);
    await registrar('maria', { ...novaOcorrencia, descricao: 'curta' }).expect(422);
    await request(app).post('/ocorrencias').send(novaOcorrencia).expect(401);
    await registrar('gestor').expect(403);
  });

  it('SD13: 409 para transição fora do Diagrama de Estados; 403 para cidadão', async () => {
    const { id } = (await registrar().expect(201)).body.ocorrencia;
    const res = await request(app).patch(`/ocorrencias/${id}`).set(auth('gestor')).send({ status: 'RS' }).expect(409);
    expect(res.body.codigo).toBe('TRANSICAO_STATUS_INVALIDA');
    await request(app).patch(`/ocorrencias/${id}`).set(auth('maria')).send({ status: 'EA' }).expect(403);
    await request(app).patch(`/ocorrencias/${id}`).set(auth('gestor')).send({ status: 'XX' }).expect(400);
  });

  it('SD12 com filtros (RN07) e SD14 buscar protocolo', async () => {
    const { protocolo } = (await registrar().expect(201)).body.ocorrencia;
    await registrar('joao', { ...novaOcorrencia, categoria: 'LIXO', latitude: -3.05, bairro: 'Flores' }).expect(201);

    expect((await request(app).get('/ocorrencias').set(auth('gestor')).expect(200)).body).toHaveLength(2);
    expect((await request(app).get('/ocorrencias?categoria=LIXO').set(auth('gestor')).expect(200)).body).toHaveLength(1);
    expect((await request(app).get('/ocorrencias?bairro=Centro').set(auth('gestor')).expect(200)).body).toHaveLength(1);
    expect(
      (await request(app).get('/ocorrencias?latitude=-3.1&longitude=-60.02&raio=300').set(auth('gestor')).expect(200)).body,
    ).toHaveLength(1);
    await request(app).get('/ocorrencias?status=ZZ').set(auth('gestor')).expect(400);
    await request(app).get('/ocorrencias').set(auth('maria')).expect(403);

    const busca = await request(app).get(`/ocorrencias/busca?protocolo=${protocolo}&categoria=BURACO`).set(auth('gestor')).expect(200);
    expect(busca.body[0].protocolo).toBe(protocolo);
    await request(app).get('/ocorrencias/busca').set(auth('gestor')).expect(400);
  });

  it('SD09: protocolo de outro cidadão responde 404', async () => {
    const { protocolo } = (await registrar().expect(201)).body.ocorrencia;
    await request(app).get(`/ocorrencias/protocolo/${protocolo}`).set(auth('joao')).expect(404);
  });

  it('SD16: 428 solicitaDelete, 200 mensagemDelete, some das consultas; só administrador', async () => {
    const { id } = (await registrar().expect(201)).body.ocorrencia;
    await request(app).delete(`/ocorrencias/${id}?confirmacao=true`).set(auth('gestor')).expect(403);
    const sem = await request(app).delete(`/ocorrencias/${id}`).set(auth('admin')).expect(428);
    expect(sem.body.codigo).toBe('CONFIRMACAO_NECESSARIA');
    await request(app).delete(`/ocorrencias/${id}?confirmacao=true`).set(auth('admin')).expect(200);
    expect(ocorrencias.linha(id)?.ativa).toBe(false);
    expect((await request(app).get('/ocorrencias/minhas').set(auth('maria')).expect(200)).body).toHaveLength(0);
  });
});
