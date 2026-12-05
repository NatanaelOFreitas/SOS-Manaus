import { ErroDominio } from '../../../compartilhado/entidade/erro-dominio';
import { Canal, Perfil } from './perfil';

/**
 * Erros de regra de negócio das entidades de usuário.
 * Cada erro indica o diagrama e a mensagem de retorno correspondente.
 */

/** SD01 1.1.3: acessoNegado("Negado, tente novamente"). */
export class CredenciaisInvalidasErro extends ErroDominio {
  readonly codigo = 'CREDENCIAIS_INVALIDAS';
  constructor() {
    // Mesma mensagem para e-mail inexistente e senha errada (não revela quais e-mails existem).
    super('E-mail ou senha incorretos.');
  }
}

/** SD01 1.1.3: conta removida pelo administrador (SD03) não acessa mais o sistema. */
export class UsuarioInativoErro extends ErroDominio {
  readonly codigo = 'USUARIO_INATIVO';
  constructor() {
    super('Esta conta está desativada.');
  }
}

/**
 * SD01 1.1.3: o perfil (tipoUsuario) não pode usar o canal escolhido.
 * No painel, o cidadão recebe uma mensagem própria mandando-o para o app.
 */
export class CanalNaoPermitidoErro extends ErroDominio {
  readonly codigo = 'CANAL_NAO_PERMITIDO';
  constructor(canal: Canal, perfil?: Perfil) {
    super(
      canal === Canal.APP_CIDADAO
        ? 'Esta conta não é de cidadão. Acesse pelo painel da prefeitura.'
        : perfil === Perfil.CIDADAO
          ? 'Esta é uma conta de cidadão. Use o aplicativo SOS Manaus no celular para registrar e acompanhar ocorrências.'
          : 'Esta conta não tem acesso ao painel da prefeitura.',
    );
  }
}

/**
 * Tela de cadastro do painel (SD17, autocadastro): o perfil escolhido não pode
 * se cadastrar sozinho por ali (ver PERFIS_COM_AUTOCADASTRO_POR_CANAL).
 */
export class CadastroNaoPermitidoNoCanalErro extends ErroDominio {
  readonly codigo = 'CADASTRO_NAO_PERMITIDO_NO_CANAL';
  constructor(perfil: Perfil) {
    super(
      perfil === Perfil.CIDADAO
        ? 'Cidadãos se cadastram pelo aplicativo SOS Manaus. Baixe o app no celular para registrar ocorrências.'
        : perfil === Perfil.GESTOR
          ? 'Contas de gestor são criadas por um administrador. Peça o seu acesso ao administrador do sistema.'
          : 'Este tipo de conta não pode ser criado aqui.',
    );
  }
}

/** SD17 (autocadastro pelo painel): o código de acesso da prefeitura não confere ou não foi configurado. */
export class CodigoCadastroInvalidoErro extends ErroDominio {
  readonly codigo = 'CODIGO_CADASTRO_INVALIDO';
  constructor(configurado = true) {
    super(
      configurado
        ? 'Código de acesso da prefeitura inválido.'
        : 'O cadastro de administradores pelo painel está desativado. Peça a um administrador para cadastrar você.',
    );
  }
}

/** SD01 (sessão): o token não é válido ou a conta não existe mais. */
export class SessaoInvalidaErro extends ErroDominio {
  readonly codigo = 'SESSAO_INVALIDA';
  constructor() {
    super('Sessão inválida. Entre novamente.');
  }
}

/** SD02, SD04 e SD17, mensagem 1.1.1.1.1: bloqueiaContaRepetida(). */
export class EmailJaCadastradoErro extends ErroDominio {
  readonly codigo = 'EMAIL_JA_CADASTRADO';
  constructor() {
    super('Este e-mail já está cadastrado.');
  }
}

/** SD02, SD03 e SD17: o ator destes diagramas é o Administrador. */
export class ApenasAdministradorErro extends ErroDominio {
  readonly codigo = 'APENAS_ADMINISTRADOR';
  constructor() {
    super('Apenas um administrador pode realizar esta operação.');
  }
}

/** SD07: só o ator Cidadão edita as próprias informações (E-CIDADÃO.editarInformacao). */
export class ApenasCidadaoErro extends ErroDominio {
  readonly codigo = 'APENAS_CIDADAO';
  constructor() {
    super('Apenas cidadãos podem editar estas informações.');
  }
}

/** SD03 1.1 deletarUsuario(login) e SD07: a conta indicada não existe ou já foi removida. */
export class UsuarioNaoEncontradoErro extends ErroDominio {
  readonly codigo = 'USUARIO_NAO_ENCONTRADO';
  constructor() {
    super('Usuário não encontrado.');
  }
}

/** SD03 1.1.1: solicitarDelete(confirmacao). A remoção só acontece após a confirmação. */
export class ConfirmacaoNecessariaErro extends ErroDominio {
  readonly codigo = 'CONFIRMACAO_NECESSARIA';
  constructor() {
    super('Confirme a remoção do usuário para continuar.');
  }
}

/** SD03: o administrador não pode remover a própria conta (evita ficar sem acesso). */
export class AutoRemocaoErro extends ErroDominio {
  readonly codigo = 'AUTO_REMOCAO';
  constructor() {
    super('Você não pode remover a sua própria conta.');
  }
}

/** SD07 1.1.1.1: editarInformacao(telefone) recebeu um telefone inválido. */
export class TelefoneInvalidoErro extends ErroDominio {
  readonly codigo = 'TELEFONE_INVALIDO';
  constructor() {
    super('Informe um telefone válido, com DDD.');
  }
}
