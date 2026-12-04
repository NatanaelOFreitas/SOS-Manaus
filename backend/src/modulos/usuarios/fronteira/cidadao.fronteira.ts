import { Router } from 'express';
import { limitarRequisicoes } from '../../../compartilhado/fronteira/limitar-requisicoes';
import { OcorrenciaControle } from '../../ocorrencias/controle/ocorrencia.controle';
import { CidadaoControle } from '../controle/cidadao.controle';
import { UsuarioControle } from '../controle/usuario.controle';
import { exigirSessao, sessaoDe } from './sessao';
import { lerCorpo, lerEmail, lerNome, lerSenha, lerTelefone } from './validacao';

/**
 * FRONTEIRA F-CIDADÃO (Diagrama de Classes Geral).
 *
 * Casos de uso: UC04 Cadastrar cidadão (SD04 / VCP04), UC07 Editar
 * informações (SD07 / VCP07) e UC06 Avaliar resolução (SD06 / VCP06).
 *
 * | Rota                                          | Diagrama                                      |
 * |-----------------------------------------------|-----------------------------------------------|
 * | POST  /cidadaos                               | SD04 1: inserirCadastroCidadao(login, senha)  |
 * | PATCH /cidadaos/me                            | SD07 1: editarInformacao()                    |
 * | POST  /cidadaos/me/ocorrencias/:id/avaliacao  | SD06 1: avaliarResolucao()                    |
 *
 * No SD06 a fronteira F-CIDADÃO fala direto com o C-OCORRÊNCIA (1.1 avaliarResolucao()),
 * por isso ela também recebe esse controle.
 */
export function fronteiraCidadao(
  controle: CidadaoControle,
  usuarioControle: UsuarioControle,
  ocorrenciaControle: OcorrenciaControle,
): Router {
  const rotas = Router();

  /**
   * SD04 – 1: inserirCadastroCidadao(login, senha) → 1.1 processarCadastroCidadao.
   * Cadastro público (o cidadão ainda não tem conta). Limite de 10 por minuto por IP.
   * 201 = 1.1.1.1.2.2.1 mensagemCadastroCidadaoRealizado(); 409 = bloqueiaContaRepetida().
   */
  rotas.post('/cidadaos', limitarRequisicoes(10), async (req, res) => {
    const dados = lerCorpo(req.body, ['nome', 'email', 'senha', 'telefone']);
    const nome = lerNome(dados?.nome);
    const email = lerEmail(dados?.email);
    const senha = lerSenha(dados?.senha);
    const telefone = lerTelefone(dados?.telefone);
    if (!nome || !email || !senha || telefone === false) {
      res.status(400).json({ statusCode: 400, message: 'Dados de cadastro inválidos.' });
      return;
    }
    const usuario = await controle.processarCadastroCidadao({ nome, email, senha, telefone });
    res.status(201).json({ message: 'Cadastro realizado com sucesso.', usuario });
  });

  /**
   * SD07 – 1: editarInformacao() → 1.1 editarInformacao().
   * O cidadão logado edita a própria conta: nome (E-USUÁRIO) e telefone (E-CIDADÃO).
   */
  rotas.patch('/cidadaos/me', exigirSessao(usuarioControle), async (req, res) => {
    const dados = lerCorpo(req.body, ['nome', 'telefone']);
    const nome = dados?.nome === undefined ? undefined : lerNome(dados.nome);
    const telefone = lerTelefone(dados?.telefone);
    if (!dados || nome === null || telefone === false || (nome === undefined && telefone === undefined)) {
      res.status(400).json({ statusCode: 400, message: 'Informe nome e/ou telefone válidos.' });
      return;
    }
    res.json(await controle.editarInformacao({ idCidadao: sessaoDe(res).idUsuario, nome, telefone }));
  });

  /**
   * SD06 – 1: avaliarResolucao() → 1.1 C-OCORRÊNCIA.avaliarResolucao().
   * Corpo: { "satisfacao": true | false, "comentario"?: texto }
   * ("O problema foi realmente resolvido?" do Design Sprint + comentário opcional).
   * 201 com a ocorrência avaliada; 409 se ainda não está Resolvida (RN04) ou já foi avaliada.
   */
  rotas.post('/cidadaos/me/ocorrencias/:id/avaliacao', exigirSessao(usuarioControle), async (req, res) => {
    const dados = lerCorpo(req.body, ['satisfacao', 'comentario']);
    const comentario = dados?.comentario;
    if (!dados || typeof dados.satisfacao !== 'boolean' || (comentario != null && typeof comentario !== 'string')) {
      res.status(400).json({ statusCode: 400, message: 'Informe se o problema foi resolvido (satisfacao: true ou false) e, se quiser, um comentário.' });
      return;
    }
    const sessao = sessaoDe(res);
    const ocorrencia = await ocorrenciaControle.avaliarResolucao({
      ator: { id: sessao.idUsuario, perfil: sessao.perfil },
      idOcorrencia: String(req.params.id),
      satisfacao: dados.satisfacao,
      comentario: comentario as string | null | undefined,
    });
    res.status(201).json({ message: 'Obrigado pela avaliação!', ocorrencia });
  });

  return rotas;
}
