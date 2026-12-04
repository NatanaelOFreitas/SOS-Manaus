import { ApenasCidadaoErro, EmailJaCadastradoErro, TelefoneInvalidoErro, UsuarioNaoEncontradoErro } from '../entidade/erros';
import { Perfil } from '../entidade/perfil';
import { CifradorFalso } from '../testes/portas-falsas';
import { UsuarioRepositorioEmMemoria } from '../testes/usuario-repositorio-em-memoria';
import { CidadaoControle } from './cidadao.controle';

/** Testes do CONTROLE C-CIDADÃO (SD04 e SD07). */
describe('C-CIDADÃO', () => {
  let repo: UsuarioRepositorioEmMemoria;
  let controle: CidadaoControle;

  beforeEach(() => {
    repo = new UsuarioRepositorioEmMemoria();
    controle = new CidadaoControle(repo, new CifradorFalso());
    repo.adicionar({ id: 'c1', email: 'maria@sosmanaus.com', senhaHash: 'h' });
    repo.adicionar({ id: 'g1', email: 'gestor@sosmanaus.com', senhaHash: 'h', perfil: Perfil.GESTOR });
  });

  describe('SD04 – Cadastrar cidadão', () => {
    it('1.1.1.1.2.1 registrarContaCidadao: cria a conta como CIDADAO, com telefone', async () => {
      const criado = await controle.processarCadastroCidadao({ nome: 'João', email: 'Joao@X.com', senha: 'senha123', telefone: '(92) 99999-1234' });
      expect(criado).toMatchObject({ email: 'joao@x.com', perfil: Perfil.CIDADAO, telefone: '92999991234' });
      expect(repo.linha(criado.id)?.senhaHash).toBe('hash:senha123');
    });

    it('1.1.1.1.1 bloqueiaContaRepetida: login já usado', async () => {
      await expect(
        controle.processarCadastroCidadao({ nome: 'Outra', email: 'MARIA@sosmanaus.com', senha: 'senha123' }),
      ).rejects.toBeInstanceOf(EmailJaCadastradoErro);
    });
  });

  describe('SD07 – Editar informações', () => {
    it('1.1.1 editarUsuario + 1.1.1.1 editarInformacao(telefone): grava nome e telefone', async () => {
      const editado = await controle.editarInformacao({ idCidadao: 'c1', nome: 'Maria Souza', telefone: '92 98888-7777' });
      expect(editado).toMatchObject({ nome: 'Maria Souza', telefone: '92988887777' });
      expect(repo.linha('c1')).toMatchObject({ nome: 'Maria Souza', telefone: '92988887777' });
    });

    it('telefone inválido é recusado pela entidade e nada é gravado', async () => {
      await expect(controle.editarInformacao({ idCidadao: 'c1', telefone: '12' })).rejects.toBeInstanceOf(TelefoneInvalidoErro);
      expect(repo.linha('c1')?.telefone).toBeNull();
    });

    it('só o ator Cidadão edita estas informações', async () => {
      await expect(controle.editarInformacao({ idCidadao: 'g1', telefone: '92988887777' })).rejects.toBeInstanceOf(ApenasCidadaoErro);
    });

    it('conta inexistente', async () => {
      await expect(controle.editarInformacao({ idCidadao: 'x', nome: 'A' })).rejects.toBeInstanceOf(UsuarioNaoEncontradoErro);
    });
  });
});
