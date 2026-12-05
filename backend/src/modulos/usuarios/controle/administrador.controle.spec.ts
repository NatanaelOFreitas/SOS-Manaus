import {
  ApenasAdministradorErro,
  CadastroNaoPermitidoNoCanalErro,
  CodigoCadastroInvalidoErro,
  EmailJaCadastradoErro,
} from '../entidade/erros';
import { Perfil } from '../entidade/perfil';
import { CifradorFalso, EmissorFalso } from '../testes/portas-falsas';
import { UsuarioRepositorioEmMemoria } from '../testes/usuario-repositorio-em-memoria';
import { AdministradorControle } from './administrador.controle';

/** Testes do CONTROLE C-ADMINISTRADOR (SD02 e SD17). */
describe('C-ADMINISTRADOR', () => {
  let repo: UsuarioRepositorioEmMemoria;
  let controle: AdministradorControle;

  beforeEach(() => {
    repo = new UsuarioRepositorioEmMemoria();
    controle = new AdministradorControle(repo, new CifradorFalso());
    repo.adicionar({ id: 'a1', email: 'admin@sosmanaus.com', senhaHash: 'h', perfil: Perfil.ADMINISTRADOR });
    repo.adicionar({ id: 'g1', email: 'gestor@sosmanaus.com', senhaHash: 'h', perfil: Perfil.GESTOR });
  });

  const novo = { nome: 'Carlos', email: 'Carlos@Prefeitura.com', senha: 'senha123' };

  it('SD02 1.1.1.1.2.1 registrarContaGestor: cria a conta como GESTOR, com senha cifrada', async () => {
    const criado = await controle.processaCadastroGestor({ ...novo, idSolicitante: 'a1' });
    expect(criado).toMatchObject({ email: 'carlos@prefeitura.com', perfil: Perfil.GESTOR });
    expect(repo.linha(criado.id)?.senhaHash).toBe('hash:senha123');
  });

  it('SD17 1.1.1.1.2.1 registrarContaAdministrador: cria a conta como ADMINISTRADOR', async () => {
    const criado = await controle.processaCadastroAdministrador({ ...novo, idSolicitante: 'a1' });
    expect(criado.perfil).toBe(Perfil.ADMINISTRADOR);
  });

  it('SD02/SD17 1.1.1.1.1 bloqueiaContaRepetida: login já usado', async () => {
    await expect(
      controle.processaCadastroGestor({ ...novo, email: 'gestor@sosmanaus.com', idSolicitante: 'a1' }),
    ).rejects.toBeInstanceOf(EmailJaCadastradoErro);
    await expect(
      controle.processaCadastroAdministrador({ ...novo, email: 'ADMIN@sosmanaus.com', idSolicitante: 'a1' }),
    ).rejects.toBeInstanceOf(EmailJaCadastradoErro);
  });

  it('SD02/SD17: só o ator Administrador cadastra', async () => {
    await expect(controle.processaCadastroGestor({ ...novo, idSolicitante: 'g1' })).rejects.toBeInstanceOf(ApenasAdministradorErro);
    await expect(controle.processaCadastroAdministrador({ ...novo, idSolicitante: 'g1' })).rejects.toBeInstanceOf(ApenasAdministradorErro);
  });

  describe('Tela de cadastro do painel (SD17 pelo próprio administrador)', () => {
    const comCodigo = () => new AdministradorControle(repo, new CifradorFalso(), new EmissorFalso(), 'codigo-prefeitura');
    const pedido = { ...novo, perfil: Perfil.ADMINISTRADOR, codigoAcesso: 'codigo-prefeitura' };

    it('administrador com o código: cria a conta e já abre a sessão', async () => {
      const sessao = await comCodigo().processaAutoCadastroPainel(pedido);
      expect(sessao.usuario).toMatchObject({ email: 'carlos@prefeitura.com', perfil: Perfil.ADMINISTRADOR });
      expect(sessao.accessToken).toBe(`token:${sessao.usuario.id}:ADMINISTRADOR`);
    });

    it('cidadão e gestor são recusados (cidadão usa o app; gestor é cadastrado no SD02)', async () => {
      await expect(comCodigo().processaAutoCadastroPainel({ ...pedido, perfil: Perfil.CIDADAO })).rejects.toBeInstanceOf(
        CadastroNaoPermitidoNoCanalErro,
      );
      await expect(comCodigo().processaAutoCadastroPainel({ ...pedido, perfil: Perfil.GESTOR })).rejects.toBeInstanceOf(
        CadastroNaoPermitidoNoCanalErro,
      );
    });

    it('código errado, ausente ou não configurado: recusa sem criar conta', async () => {
      await expect(comCodigo().processaAutoCadastroPainel({ ...pedido, codigoAcesso: 'errado' })).rejects.toBeInstanceOf(
        CodigoCadastroInvalidoErro,
      );
      await expect(comCodigo().processaAutoCadastroPainel({ ...pedido, codigoAcesso: undefined })).rejects.toBeInstanceOf(
        CodigoCadastroInvalidoErro,
      );
      const semCodigo = new AdministradorControle(repo, new CifradorFalso(), new EmissorFalso());
      await expect(semCodigo.processaAutoCadastroPainel(pedido)).rejects.toBeInstanceOf(CodigoCadastroInvalidoErro);
      expect(await repo.existeLogin('carlos@prefeitura.com')).toBe(false);
    });

    it('1.1.1.1.1 bloqueiaContaRepetida também vale no autocadastro', async () => {
      await expect(comCodigo().processaAutoCadastroPainel({ ...pedido, email: 'gestor@sosmanaus.com' })).rejects.toBeInstanceOf(
        EmailJaCadastradoErro,
      );
    });
  });
});
