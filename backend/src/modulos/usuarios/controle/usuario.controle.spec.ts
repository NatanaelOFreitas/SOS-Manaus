import {
  ApenasAdministradorErro,
  AutoRemocaoErro,
  CanalNaoPermitidoErro,
  ConfirmacaoNecessariaErro,
  CredenciaisInvalidasErro,
  SessaoInvalidaErro,
  UsuarioInativoErro,
  UsuarioNaoEncontradoErro,
} from '../entidade/erros';
import { Canal, Perfil } from '../entidade/perfil';
import { CifradorFalso, EmissorFalso } from '../testes/portas-falsas';
import { UsuarioRepositorioEmMemoria } from '../testes/usuario-repositorio-em-memoria';
import { UsuarioControle } from './usuario.controle';

/** Testes do CONTROLE C-USUÁRIO (SD01 e SD03), com as portas trocadas por implementações falsas. */
describe('C-USUÁRIO', () => {
  let repo: UsuarioRepositorioEmMemoria;
  let cifrador: CifradorFalso;
  let tokens: EmissorFalso;
  let controle: UsuarioControle;

  beforeEach(() => {
    repo = new UsuarioRepositorioEmMemoria();
    cifrador = new CifradorFalso();
    tokens = new EmissorFalso();
    controle = new UsuarioControle(repo, cifrador, tokens);
    repo.adicionar({ id: 'c1', email: 'maria@sosmanaus.com', senhaHash: 'hash:sos12345' });
    repo.adicionar({ id: 'g1', email: 'gestor@sosmanaus.com', senhaHash: 'hash:sos12345', perfil: Perfil.GESTOR });
    repo.adicionar({ id: 'a1', email: 'admin@sosmanaus.com', senhaHash: 'hash:sos12345', perfil: Perfil.ADMINISTRADOR });
  });

  describe('SD01 – Login', () => {
    it('1.1.2 acesso(): devolve token e usuário público', async () => {
      const resultado = await controle.inserirDadosLogin({ email: ' Maria@SosManaus.com ', senha: 'sos12345', canal: Canal.APP_CIDADAO });
      expect(resultado.accessToken).toBe('token:c1:CIDADAO');
      expect(resultado.usuario).not.toHaveProperty('senhaHash');
    });

    it('1.1.3 acessoNegado(): senha errada', async () => {
      await expect(
        controle.inserirDadosLogin({ email: 'maria@sosmanaus.com', senha: 'errada', canal: Canal.APP_CIDADAO }),
      ).rejects.toBeInstanceOf(CredenciaisInvalidasErro);
    });

    it('1.1.3 acessoNegado(): login inexistente, com a mesma comparação de senha', async () => {
      await expect(
        controle.inserirDadosLogin({ email: 'ninguem@x.com', senha: 'qualquer', canal: Canal.APP_CIDADAO }),
      ).rejects.toBeInstanceOf(CredenciaisInvalidasErro);
      expect(cifrador.comparacoes).toBe(1);
    });

    it('1.1.3 acessoNegado(): gestor pelo app', async () => {
      await expect(
        controle.inserirDadosLogin({ email: 'gestor@sosmanaus.com', senha: 'sos12345', canal: Canal.APP_CIDADAO }),
      ).rejects.toBeInstanceOf(CanalNaoPermitidoErro);
      expect(tokens.ultimo).toBeUndefined();
    });

    it('sessão: conta desativada deixa de valer', async () => {
      repo.adicionar({ id: 'x1', email: 'x@x.com', senhaHash: 'hash:sos12345', ativo: false });
      await expect(controle.validarSessao('token:x1:CIDADAO')).rejects.toBeInstanceOf(SessaoInvalidaErro);
    });
  });

  describe('SD03 – Remover usuário', () => {
    it('1.1.1 solicitarDelete: sem confirmação nada é removido', async () => {
      await expect(controle.deletarUsuario({ idSolicitante: 'a1', idUsuario: 'c1', confirmacao: false })).rejects.toBeInstanceOf(
        ConfirmacaoNecessariaErro,
      );
      expect(repo.linha('c1')?.ativo).toBe(true);
    });

    it('1.1.1.1.1 removerUsuario: com confirmação a conta é desativada e não faz mais login', async () => {
      await controle.deletarUsuario({ idSolicitante: 'a1', idUsuario: 'c1', confirmacao: true });
      expect(repo.linha('c1')?.ativo).toBe(false);
      await expect(
        controle.inserirDadosLogin({ email: 'maria@sosmanaus.com', senha: 'sos12345', canal: Canal.APP_CIDADAO }),
      ).rejects.toBeInstanceOf(UsuarioInativoErro);
    });

    it('só o ator Administrador remove', async () => {
      await expect(controle.deletarUsuario({ idSolicitante: 'g1', idUsuario: 'c1', confirmacao: true })).rejects.toBeInstanceOf(
        ApenasAdministradorErro,
      );
    });

    it('conta inexistente ou já removida: usuário não encontrado', async () => {
      await expect(controle.deletarUsuario({ idSolicitante: 'a1', idUsuario: 'nao-existe', confirmacao: true })).rejects.toBeInstanceOf(
        UsuarioNaoEncontradoErro,
      );
    });

    it('o administrador não remove a si mesmo', async () => {
      await expect(controle.deletarUsuario({ idSolicitante: 'a1', idUsuario: 'a1', confirmacao: true })).rejects.toBeInstanceOf(
        AutoRemocaoErro,
      );
    });
  });

  describe('SD03 / VCP03 – buscarUsuario(): lista do administrador', () => {
    const filtro = { limite: 50, deslocamento: 0 };

    it('lista só contas ativas, com filtro por perfil e por nome/e-mail', async () => {
      repo.adicionar({ id: 'x1', email: 'removido@sosmanaus.com', senhaHash: 'h', ativo: false });
      const todas = await controle.buscarUsuarios('a1', filtro);
      expect(todas.map((u) => u.id).sort()).toEqual(['a1', 'c1', 'g1']);
      expect((await controle.buscarUsuarios('a1', { ...filtro, perfil: Perfil.GESTOR })).map((u) => u.id)).toEqual(['g1']);
      expect((await controle.buscarUsuarios('a1', { ...filtro, busca: 'ADMIN@' })).map((u) => u.id)).toEqual(['a1']);
    });

    it('só o administrador lista as contas', async () => {
      await expect(controle.buscarUsuarios('g1', filtro)).rejects.toBeInstanceOf(ApenasAdministradorErro);
    });
  });

  it('SD01 1.1.3: cidadão no painel recebe a mensagem para usar o app', async () => {
    await expect(
      controle.inserirDadosLogin({ email: 'maria@sosmanaus.com', senha: 'sos12345', canal: Canal.PAINEL_PREFEITURA }),
    ).rejects.toThrow('aplicativo SOS Manaus');
  });
});
