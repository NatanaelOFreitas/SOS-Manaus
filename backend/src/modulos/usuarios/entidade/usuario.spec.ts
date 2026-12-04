import { Administrador } from './administrador';
import { Cidadao } from './cidadao';
import {
  ApenasAdministradorErro,
  AutoRemocaoErro,
  CanalNaoPermitidoErro,
  EmailJaCadastradoErro,
  TelefoneInvalidoErro,
  UsuarioInativoErro,
} from './erros';
import { Gestor } from './gestor';
import { Canal, Perfil } from './perfil';
import { reconstituirUsuario } from './reconstituir-usuario';
import { DadosUsuario, Usuario } from './usuario';

/** Testes das ENTIDADES (Diagrama de Classes de Entidades): regras puras, sem banco nem HTTP. */
describe('Entidades de usuário', () => {
  const dados = (extra: Partial<DadosUsuario> = {}): DadosUsuario => ({
    id: 'u1',
    nome: 'Maria Silva',
    email: 'maria@sosmanaus.com',
    senhaHash: 'hash',
    perfil: Perfil.CIDADAO,
    ativo: true,
    criadoEm: new Date(),
    ...extra,
  });

  describe('E-USUÁRIO: generalização (reconstituirUsuario)', () => {
    it('recria a especialização certa a partir do tipoUsuario', () => {
      expect(reconstituirUsuario(dados())).toBeInstanceOf(Cidadao);
      expect(reconstituirUsuario(dados({ perfil: Perfil.GESTOR }))).toBeInstanceOf(Gestor);
      expect(reconstituirUsuario(dados({ perfil: Perfil.ADMINISTRADOR }))).toBeInstanceOf(Administrador);
    });
  });

  describe('SD01: garantirAcessoAo (acesso / acessoNegado)', () => {
    it('cidadão ativo entra pelo app, mas não pelo painel', () => {
      const cidadao = new Cidadao(dados());
      expect(() => cidadao.garantirAcessoAo(Canal.APP_CIDADAO)).not.toThrow();
      expect(() => cidadao.garantirAcessoAo(Canal.PAINEL_PREFEITURA)).toThrow(CanalNaoPermitidoErro);
    });

    it('gestor e administrador entram pelo painel, mas não pelo app', () => {
      for (const usuario of [new Gestor(dados({ perfil: Perfil.GESTOR })), new Administrador(dados({ perfil: Perfil.ADMINISTRADOR }))]) {
        expect(() => usuario.garantirAcessoAo(Canal.PAINEL_PREFEITURA)).not.toThrow();
        expect(() => usuario.garantirAcessoAo(Canal.APP_CIDADAO)).toThrow(
          'Esta conta não é de cidadão. Acesse pelo painel da prefeitura.',
        );
      }
    });

    it('conta removida (inativa) não entra e não mantém sessão', () => {
      const inativo = new Cidadao(dados({ ativo: false }));
      expect(() => inativo.garantirAcessoAo(Canal.APP_CIDADAO)).toThrow(UsuarioInativoErro);
      expect(inativo.podeManterSessao()).toBe(false);
    });
  });

  describe('SD02/SD04/SD17: bloqueiaContaRepetida', () => {
    it('bloqueia login já cadastrado e libera login novo', () => {
      expect(() => Usuario.bloqueiaContaRepetida(true)).toThrow(EmailJaCadastradoErro);
      expect(() => Usuario.bloqueiaContaRepetida(false)).not.toThrow();
    });
  });

  describe('SD02/SD04/SD17: registrarConta* define o tipoUsuario', () => {
    it('cada especialização registra a conta com o próprio perfil', () => {
      const base = { nome: ' Ana ', email: ' Ana@X.com ', senhaHash: 'h' };
      expect(Cidadao.registrarContaCidadao(base)).toMatchObject({ perfil: Perfil.CIDADAO, nome: 'Ana', email: 'ana@x.com' });
      expect(Gestor.registrarContaGestor(base).perfil).toBe(Perfil.GESTOR);
      expect(Administrador.registrarContaAdministrador(base).perfil).toBe(Perfil.ADMINISTRADOR);
    });

    it('E-CIDADÃO guarda só os dígitos do telefone e recusa telefone inválido', () => {
      expect(Cidadao.registrarContaCidadao({ nome: 'Ana', email: 'a@x.com', senhaHash: 'h', telefone: '(92) 99999-0000' }).telefone).toBe('92999990000');
      expect(() => Cidadao.registrarContaCidadao({ nome: 'Ana', email: 'a@x.com', senhaHash: 'h', telefone: '123' })).toThrow(TelefoneInvalidoErro);
    });
  });

  describe('SD03: removerUsuario (remoção lógica)', () => {
    it('desativa a conta em vez de apagá-la', () => {
      const cidadao = new Cidadao(dados());
      cidadao.removerUsuario('admin1');
      expect(cidadao.ativo).toBe(false);
    });

    it('o administrador não remove a própria conta', () => {
      const admin = new Administrador(dados({ id: 'admin1', perfil: Perfil.ADMINISTRADOR }));
      expect(() => admin.removerUsuario('admin1')).toThrow(AutoRemocaoErro);
    });

    it('garantirAdministrador: só administrador ativo passa', () => {
      expect(() => new Administrador(dados({ perfil: Perfil.ADMINISTRADOR })).garantirAdministrador()).not.toThrow();
      expect(() => new Gestor(dados({ perfil: Perfil.GESTOR })).garantirAdministrador()).toThrow(ApenasAdministradorErro);
      expect(() => new Administrador(dados({ perfil: Perfil.ADMINISTRADOR, ativo: false })).garantirAdministrador()).toThrow(ApenasAdministradorErro);
    });
  });

  describe('SD07: editarUsuario + editarInformacao(telefone)', () => {
    it('altera o nome (E-USUÁRIO) e o telefone (E-CIDADÃO)', () => {
      const cidadao = new Cidadao(dados());
      cidadao.editarUsuario({ nome: '  Maria Souza ' });
      cidadao.editarInformacao('92 98888-7777');
      expect(cidadao.paraPublico()).toMatchObject({ nome: 'Maria Souza', telefone: '92988887777' });
    });

    it('null apaga o telefone', () => {
      const cidadao = new Cidadao(dados({ telefone: '92988887777' }));
      cidadao.editarInformacao(null);
      expect(cidadao.paraPublico()).not.toHaveProperty('telefone');
    });
  });

  it('a visão pública nunca expõe o hash da senha', () => {
    expect(new Cidadao(dados()).paraPublico()).toEqual({
      id: 'u1',
      nome: 'Maria Silva',
      email: 'maria@sosmanaus.com',
      perfil: Perfil.CIDADAO,
    });
  });
});
