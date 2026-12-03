import { Router } from 'express';
import { limitarRequisicoes } from '../../../compartilhado/fronteira/limitar-requisicoes';
import { AutenticacaoControle, ComandoCadastroUsuario } from '../controle/autenticacao.controle';
import { SessaoInvalidaErro } from '../entidade/erros';
import { Canal } from '../entidade/perfil';
import { JwtEmissorToken } from '../infraestrutura/jwt-emissor-token';

const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** FRONTEIRA UC01/UC02/UC04: valida os campos comuns de login e cadastro. */
function lerCredenciais(corpo: unknown, extras: string[]) {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) return null;
  const { email, senha } = corpo as Record<string, unknown>;
  if (
    Object.keys(corpo).some((campo) => !['email', 'senha', ...extras].includes(campo)) ||
    typeof email !== 'string' || !formatoEmail.test(email.trim()) ||
    typeof senha !== 'string' || [...senha].length < 6
  ) return null;
  return { email: email.trim().toLowerCase(), senha };
}

/** FRONTEIRA UC02/UC04: valida o cadastro. O perfil é definido pelo controle. */
function lerCadastro(corpo: unknown): ComandoCadastroUsuario | null {
  const credenciais = lerCredenciais(corpo, ['nome', 'telefone']);
  if (!credenciais || Buffer.byteLength(credenciais.senha, 'utf8') > 72) return null;

  const { nome, telefone } = corpo as Record<string, unknown>;
  if (typeof nome !== 'string' || !nome.trim()) return null;
  if (telefone != null && (typeof telefone !== 'string' || !telefone.trim())) return null;
  return { ...credenciais, nome: nome.trim(), telefone: telefone?.trim() };
}

/** FRONTEIRA HTTP dos casos de uso de autenticação. */
export function rotasAutenticacao(controle: AutenticacaoControle, jwt: JwtEmissorToken): Router {
  const rotas = Router();

  /** UC01/UC02: lê o JWT e pede ao controle a sessão da conta. */
  function obterSessao(authorization: string | undefined) {
    const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) throw new SessaoInvalidaErro();
    return controle.obterUsuarioLogado(jwt.verificar(token));
  }

  /** UC01: login do cidadão, gestor ou administrador. */
  rotas.post('/login', limitarRequisicoes(5), async (req, res) => {
    const credenciais = lerCredenciais(req.body, ['canal']);
    const canal: unknown = req.body?.canal;
    if (!credenciais || (canal !== Canal.APP_CIDADAO && canal !== Canal.PAINEL_PREFEITURA)) {
      res.status(400).json({ statusCode: 400, message: 'Informe e-mail, senha e canal válidos.' });
      return;
    }
    res.json(await controle.executar({ ...credenciais, canal }));
  });

  /** UC04: cadastro público de cidadão. */
  rotas.post('/cidadaos', async (req, res) => {
    const cadastro = lerCadastro(req.body);
    if (!cadastro) {
      res.status(400).json({ statusCode: 400, message: 'Dados de cadastro inválidos.' });
      return;
    }
    res.status(201).json(await controle.cadastrarCidadao(cadastro));
  });

  /** UC02: um administrador autenticado solicita o cadastro do gestor. */
  rotas.post('/gestores', async (req, res) => {
    const solicitante = await obterSessao(req.get('Authorization'));
    const cadastro = lerCadastro(req.body);
    if (!cadastro) {
      res.status(400).json({ statusCode: 400, message: 'Dados de cadastro inválidos.' });
      return;
    }
    res.status(201).json(await controle.cadastrarGestor(cadastro, solicitante.perfil));
  });

  /** UC01: devolve o usuário da sessão para restaurá-la no cliente. */
  rotas.get('/me', async (req, res) => {
    res.json(await obterSessao(req.get('Authorization')));
  });

  return rotas;
}
