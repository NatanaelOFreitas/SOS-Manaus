import type { Express } from 'express';
import * as bcrypt from 'bcryptjs';
import request from 'supertest';
import { configurarApp } from '../../../configurar-app';
import { Perfil } from '../entidade/perfil';
import { JwtEmissorToken } from '../infraestrutura/jwt-emissor-token';
import { UsuarioRepositorioEmMemoria } from '../testes/usuario-repositorio-em-memoria';
import { ArmazenadorFotosFalso } from '../../ocorrencias/testes/armazenador-fotos-falso';
import { NotificacaoRepositorioEmMemoria } from '../../ocorrencias/testes/notificacao-repositorio-em-memoria';
import { NotificadorFalso } from '../../ocorrencias/testes/notificador-falso';
import { OcorrenciaRepositorioEmMemoria } from '../../ocorrencias/testes/ocorrencia-repositorio-em-memoria';

/**
 * Testes das FRONTEIRAS F-USUÁRIO, F-ADMINISTRADOR e F-CIDADÃO (Jest + Supertest):
 * requisições HTTP reais passando por fronteira → controle → entidade.
 * Só o banco é trocado por memória; bcrypt e JWT são os reais.
 */
describe('Fronteiras HTTP de usuários', () => {
  let app: Express;
  let repo: UsuarioRepositorioEmMemoria;

  beforeEach(() => {
    const senhaHash = bcrypt.hashSync('sos12345', 4);
    repo = new UsuarioRepositorioEmMemoria();
    repo.adicionar({ id: 'c1', nome: 'Maria Silva', email: 'cidadao@sosmanaus.com', senhaHash });
    repo.adicionar({ id: 'g1', email: 'gestor@sosmanaus.com', senhaHash, perfil: Perfil.GESTOR });
    repo.adicionar({ id: 'a1', email: 'admin@sosmanaus.com', senhaHash, perfil: Perfil.ADMINISTRADOR });
    repo.adicionar({ id: 'i1', email: 'inativo@sosmanaus.com', senhaHash, ativo: false });
    const ocorrencias = new OcorrenciaRepositorioEmMemoria();
    app = configurarApp({
      usuarios: repo,
      tokens: new JwtEmissorToken('segredo-de-teste'),
      ocorrencias,
      fotos: new ArmazenadorFotosFalso(),
      notificacoes: new NotificacaoRepositorioEmMemoria(ocorrencias),
      notificador: new NotificadorFalso(),
    });
  });

  const login = (email: string, canal = 'APP_CIDADAO') =>
    request(app).post('/auth/login').send({ email, senha: 'sos12345', canal });

  const tokenDe = async (email: string, canal = 'PAINEL_PREFEITURA') => (await login(email, canal)).body.accessToken as string;

  describe('F-USUÁRIO – SD01 Login', () => {
    it('200 acesso(): cidadão entra pelo app', async () => {
      const res = await login('Cidadao@SosManaus.com').expect(200);
      expect(res.body.usuario).toEqual({ id: 'c1', nome: 'Maria Silva', email: 'cidadao@sosmanaus.com', perfil: 'CIDADAO' });
    });

    it('401/403 acessoNegado(): senha errada, gestor no app, conta inativa', async () => {
      await request(app).post('/auth/login').send({ email: 'cidadao@sosmanaus.com', senha: 'errada123', canal: 'APP_CIDADAO' }).expect(401);
      expect((await login('gestor@sosmanaus.com').expect(403)).body.codigo).toBe('CANAL_NAO_PERMITIDO');
      expect((await login('inativo@sosmanaus.com').expect(403)).body.codigo).toBe('USUARIO_INATIVO');
    });

    it('400: formato inválido é barrado na fronteira', async () => {
      await request(app).post('/auth/login').send({ email: 'nao-e-email', senha: 'sos12345', canal: 'APP_CIDADAO' }).expect(400);
      await request(app).post('/auth/login').send({ email: 'cidadao@sosmanaus.com', senha: 'sos12345' }).expect(400);
    });

    it('GET /auth/me: 401 sem token, 200 com token', async () => {
      await request(app).get('/auth/me').expect(401);
      const token = await tokenDe('cidadao@sosmanaus.com', 'APP_CIDADAO');
      const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${token}`).expect(200);
      expect(res.body.nome).toBe('Maria Silva');
    });
  });

  describe('F-USUÁRIO – SD03 Remover usuário', () => {
    it('428 solicitarDelete sem confirmação; 200 mensagemDelete com confirmação; conta não entra mais', async () => {
      const token = await tokenDe('admin@sosmanaus.com');
      const semConfirmar = await request(app).delete('/usuarios/c1').set('Authorization', `Bearer ${token}`).expect(428);
      expect(semConfirmar.body.codigo).toBe('CONFIRMACAO_NECESSARIA');

      await request(app).delete('/usuarios/c1?confirmacao=true').set('Authorization', `Bearer ${token}`).expect(200);
      expect(repo.linha('c1')?.ativo).toBe(false);
      await login('cidadao@sosmanaus.com').expect(403);
    });

    it('403 quando quem pede não é administrador', async () => {
      const token = await tokenDe('gestor@sosmanaus.com');
      await request(app).delete('/usuarios/c1?confirmacao=true').set('Authorization', `Bearer ${token}`).expect(403);
    });

    it('a sessão de uma conta removida deixa de valer na hora', async () => {
      const tokenCidadao = await tokenDe('cidadao@sosmanaus.com', 'APP_CIDADAO');
      const tokenAdmin = await tokenDe('admin@sosmanaus.com');
      await request(app).delete('/usuarios/c1?confirmacao=true').set('Authorization', `Bearer ${tokenAdmin}`).expect(200);
      await request(app).get('/auth/me').set('Authorization', `Bearer ${tokenCidadao}`).expect(401);
    });
  });

  describe('F-ADMINISTRADOR – SD02 Cadastrar gestor e SD17 Cadastrar administrador', () => {
    const novo = { nome: 'Carlos', email: 'carlos@prefeitura.com', senha: 'senha123' };

    it('201 mensagemCadastroRealizado para gestor e administrador', async () => {
      const token = await tokenDe('admin@sosmanaus.com');
      const gestor = await request(app).post('/gestores').set('Authorization', `Bearer ${token}`).send(novo).expect(201);
      expect(gestor.body.usuario.perfil).toBe('GESTOR');
      const admin = await request(app)
        .post('/administradores')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...novo, email: 'novo.admin@prefeitura.com' })
        .expect(201);
      expect(admin.body.usuario.perfil).toBe('ADMINISTRADOR');
    });

    it('409 bloqueiaContaRepetida, 401 sem login, 403 para gestor, 400 com telefone', async () => {
      const tokenAdmin = await tokenDe('admin@sosmanaus.com');
      const tokenGestor = await tokenDe('gestor@sosmanaus.com');
      await request(app).post('/gestores').set('Authorization', `Bearer ${tokenAdmin}`).send({ ...novo, email: 'gestor@sosmanaus.com' }).expect(409);
      await request(app).post('/gestores').send(novo).expect(401);
      await request(app).post('/administradores').set('Authorization', `Bearer ${tokenGestor}`).send(novo).expect(403);
      await request(app).post('/gestores').set('Authorization', `Bearer ${tokenAdmin}`).send({ ...novo, telefone: '92999990000' }).expect(400);
    });
  });

  describe('F-CIDADÃO – SD04 Cadastrar cidadão e SD07 Editar informações', () => {
    it('201 cadastro público; 409 login repetido; o novo cidadão consegue entrar', async () => {
      const res = await request(app)
        .post('/cidadaos')
        .send({ nome: 'João', email: 'joao@x.com', senha: 'senha123', telefone: '(92) 99999-1234' })
        .expect(201);
      expect(res.body.usuario).toMatchObject({ perfil: 'CIDADAO', telefone: '92999991234' });
      await request(app).post('/cidadaos').send({ nome: 'Outro', email: 'joao@x.com', senha: 'senha123' }).expect(409);
      await request(app).post('/auth/login').send({ email: 'joao@x.com', senha: 'senha123', canal: 'APP_CIDADAO' }).expect(200);
    });

    it('PATCH /cidadaos/me: 200 edita; 422 telefone inválido; 403 para gestor; 400 sem campos', async () => {
      const token = await tokenDe('cidadao@sosmanaus.com', 'APP_CIDADAO');
      const res = await request(app).patch('/cidadaos/me').set('Authorization', `Bearer ${token}`).send({ telefone: '92 98888-7777' }).expect(200);
      expect(res.body.telefone).toBe('92988887777');
      await request(app).patch('/cidadaos/me').set('Authorization', `Bearer ${token}`).send({ telefone: '12' }).expect(422);
      await request(app).patch('/cidadaos/me').set('Authorization', `Bearer ${token}`).send({}).expect(400);

      const tokenGestor = await tokenDe('gestor@sosmanaus.com');
      await request(app).patch('/cidadaos/me').set('Authorization', `Bearer ${tokenGestor}`).send({ nome: 'X' }).expect(403);
    });
  });
});
