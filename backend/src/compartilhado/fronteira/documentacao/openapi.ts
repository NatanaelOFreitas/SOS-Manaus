/**
 * Especificação OpenAPI 3.0 da API SOS Manaus (documentação Swagger).
 *
 * Cada operação cita o diagrama de sequência (SDxx) e a fronteira (F-*) do
 * Diagrama de Classes Geral que a implementam, como na seção 4.2 do
 * docs/ARQUITETURA.md. Servida em GET /openapi.json e visualizada em GET /docs.
 *
 * Ao criar ou mudar uma rota, atualize também este arquivo: o teste
 * `documentacao.http.spec.ts` falha se uma rota ficar sem documentação.
 */

const json = (schema: object) => ({ 'application/json': { schema } });
const ref = (nome: string) => ({ $ref: `#/components/schemas/${nome}` });
const resposta = (descricao: string, schema?: object) => (schema ? { description: descricao, content: json(schema) } : { description: descricao });
const erro = (descricao: string) => resposta(descricao, ref('Erro'));
const comum = {
  400: { $ref: '#/components/responses/Invalido' },
  401: { $ref: '#/components/responses/SemSessao' },
  403: { $ref: '#/components/responses/Proibido' },
  404: { $ref: '#/components/responses/NaoEncontrado' },
  429: { $ref: '#/components/responses/MuitasRequisicoes' },
};
const corpo = (schema: object, exemplo?: object) => ({
  required: true,
  content: { 'application/json': { schema, ...(exemplo ? { example: exemplo } : {}) } },
});
const parametroCaminho = (nome: string, descricao: string, exemplo?: string) => ({
  name: nome,
  in: 'path',
  required: true,
  description: descricao,
  schema: { type: 'string', ...(exemplo ? { example: exemplo } : {}) },
});
const parametroConsulta = (nome: string, descricao: string, schema: object) => ({ name: nome, in: 'query', required: false, description: descricao, schema });
const autenticado = [{ bearerAuth: [] }];

export const especificacaoOpenApi = {
  openapi: '3.0.3',
  info: {
    title: 'API SOS Manaus',
    version: '1.0.0',
    description: [
      'API do SOS Manaus: o cidadão registra problemas urbanos pelo app Android e a prefeitura os gerencia pelo painel web.',
      '',
      'A API segue o padrão **Fronteira → Controle → Entidade**. Cada grupo abaixo é uma fronteira (F-*) do Diagrama de Classes Geral, e cada rota indica o diagrama de sequência (SDxx) que implementa.',
      '',
      '**Como testar:** faça login em `POST /auth/login`, copie o `accessToken` da resposta e clique em **Authorize**.',
      'Contas do seed: `cidadao@sosmanaus.com` (canal `APP_CIDADAO`) e `gestor@sosmanaus.com` (canal `PAINEL_PREFEITURA`), ambas com a senha `sos12345`; o administrador usa `ADMIN_EMAIL`/`ADMIN_PASSWORD` do `.env`.',
      '',
      'Erros de regra de negócio trazem um `codigo` (por exemplo `OCORRENCIA_DUPLICADA`) além da `message`.',
    ].join('\n'),
  },
  servers: [{ url: '/', description: 'Esta API' }],
  tags: [
    { name: 'F-USUÁRIO', description: 'UC01 Login e UC03 Remover usuário' },
    { name: 'F-ADMINISTRADOR', description: 'UC02 Cadastrar gestor e UC17 Cadastrar administrador (inclusive pela tela de cadastro do painel)' },
    { name: 'F-CIDADÃO', description: 'UC04 Cadastrar cidadão, UC07 Editar informações e UC06 Avaliar resolução' },
    { name: 'F-OCORRÊNCIA', description: 'UC05, UC08, UC09, UC12, UC13, UC14, UC15 e UC16' },
    { name: 'F-OCORRÊNCIA (notificações)', description: 'UC10 Receber notificação' },
    { name: 'F-MAPA', description: 'UC11 Ver mapa das ocorrências' },
    { name: 'Sistema', description: 'Rotas técnicas' },
  ],
  paths: {
    // ------------------------------------------------------------------ F-USUÁRIO
    '/auth/login': {
      post: {
        tags: ['F-USUÁRIO'],
        summary: 'SD01 – Fazer login',
        description:
          '1: inserirDadosLogin(login, senha) → C-USUÁRIO → E-USUÁRIO. O `canal` diz de onde vem o acesso: cidadão só entra pelo app; gestor e administrador só pelo painel. Limite de 5 tentativas por minuto.',
        requestBody: corpo(ref('Login'), { email: 'cidadao@sosmanaus.com', senha: 'sos12345', canal: 'APP_CIDADAO' }),
        responses: {
          200: resposta('1.1.2 acesso(): sessão aberta', ref('Sessao')),
          400: comum[400],
          401: erro('1.1.3 acessoNegado(): e-mail ou senha incorretos (`CREDENCIAIS_INVALIDAS`)'),
          403: erro('1.1.3 acessoNegado(): canal não permitido para o perfil (ex.: cidadão no painel → "use o aplicativo") ou conta desativada'),
          429: comum[429],
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['F-USUÁRIO'],
        summary: 'SD01 – Usuário da sessão',
        description: 'Confere se o token ainda vale e devolve quem está logado.',
        security: autenticado,
        responses: { 200: resposta('Usuário logado', ref('UsuarioPublico')), 401: comum[401] },
      },
    },
    '/usuarios': {
      get: {
        tags: ['F-USUÁRIO'],
        summary: 'SD03 – Listar usuários (administrador)',
        description:
          'VCP03 E-USUÁRIO.buscarUsuario(): contas **ativas**, mais novas primeiro, para o administrador escolher quem remover. Contas removidas não aparecem.',
        security: autenticado,
        parameters: [
          parametroConsulta('busca', 'Parte do nome ou do e-mail', { type: 'string', maxLength: 120 }),
          parametroConsulta('perfil', 'Filtra pelo tipoUsuario', ref('Perfil')),
          parametroConsulta('limite', 'Itens por página (1–100, padrão 50)', { type: 'integer', minimum: 1, maximum: 100 }),
          parametroConsulta('pagina', 'Página (começa em 1)', { type: 'integer', minimum: 1 }),
        ],
        responses: {
          200: resposta('Contas encontradas', { type: 'array', items: ref('UsuarioAdministracao') }),
          400: comum[400],
          401: comum[401],
          403: erro('Apenas administrador (`APENAS_ADMINISTRADOR`)'),
        },
      },
    },
    '/usuarios/{id}': {
      delete: {
        tags: ['F-USUÁRIO'],
        summary: 'SD03 – Remover usuário (administrador)',
        description:
          '1.1.1 solicitarDelete(): sem `confirmacao=true` responde 428. 1.1.1.1 confirmarDelete() → 1.1.1.1.1 removerUsuario(): a conta é **desativada** (remoção lógica) e suas sessões caem.',
        security: autenticado,
        parameters: [
          parametroCaminho('id', 'Id do usuário'),
          parametroConsulta('confirmacao', 'Precisa ser `true` para remover', { type: 'boolean' }),
        ],
        responses: {
          200: resposta('1.1.1.1.2 mensagem de sucesso', ref('Mensagem')),
          401: comum[401],
          403: comum[403],
          404: comum[404],
          409: erro('O administrador não pode remover a própria conta (`AUTO_REMOCAO`)'),
          428: erro('Falta confirmar a remoção (`CONFIRMACAO_NECESSARIA`)'),
        },
      },
    },

    // ------------------------------------------------------------ F-ADMINISTRADOR
    '/gestores': {
      post: {
        tags: ['F-ADMINISTRADOR'],
        summary: 'SD02 – Cadastrar gestor (administrador)',
        description: '1.1 processaCadastroGestor → 1.1.1.1.1 bloqueiaContaRepetida() → 1.1.1.1.2.1 registrarContaGestor().',
        security: autenticado,
        requestBody: corpo(ref('NovaConta'), { nome: 'Ana Gestora', email: 'ana@manaus.am.gov.br', senha: 'senhaForte1' }),
        responses: {
          201: resposta('Cadastro realizado', ref('UsuarioCriado')),
          400: comum[400],
          401: comum[401],
          403: comum[403],
          409: erro('1.1.1.1.1 bloqueiaContaRepetida(): login já cadastrado (`EMAIL_JA_CADASTRADO`)'),
        },
      },
    },
    '/administradores': {
      post: {
        tags: ['F-ADMINISTRADOR'],
        summary: 'SD17 – Cadastrar administrador (administrador)',
        description: '1.1 processaCadastroAdministrador → 1.1.1.1.2.1 registrarContaAdministrador().',
        security: autenticado,
        requestBody: corpo(ref('NovaConta')),
        responses: {
          201: resposta('Cadastro realizado', ref('UsuarioCriado')),
          400: comum[400],
          401: comum[401],
          403: comum[403],
          409: erro('Login já cadastrado (`EMAIL_JA_CADASTRADO`)'),
        },
      },
    },

    '/auth/cadastro-painel': {
      post: {
        tags: ['F-ADMINISTRADOR'],
        summary: 'SD17 – Cadastro pela tela do painel (público)',
        description: [
          'Tela de cadastro do painel web. A entidade decide pelo `perfil`:',
          '- `CIDADAO` → 403 `CADASTRO_NAO_PERMITIDO_NO_CANAL` (cidadão se cadastra pelo app, SD04);',
          '- `GESTOR` → 403 `CADASTRO_NAO_PERMITIDO_NO_CANAL` (gestor é cadastrado por um administrador, SD02);',
          '- `ADMINISTRADOR` → precisa do `codigoAcesso` (variável `ADMIN_CODIGO_CADASTRO` da API); segue o SD17 e já devolve a sessão, como o login.',
          'Limite de 5 tentativas por minuto.',
        ].join('\n'),
        requestBody: corpo(ref('AutoCadastroPainel'), {
          nome: 'Carlos Admin',
          email: 'carlos@manaus.am.gov.br',
          senha: 'senhaForte1',
          perfil: 'ADMINISTRADOR',
          codigoAcesso: 'codigo-da-prefeitura',
        }),
        responses: {
          201: resposta('1.1.1.1.2.2 cadastroRealizado() + acesso(): sessão aberta', ref('Sessao')),
          400: comum[400],
          403: erro('Perfil sem autocadastro no painel (`CADASTRO_NAO_PERMITIDO_NO_CANAL`) ou código inválido (`CODIGO_CADASTRO_INVALIDO`)'),
          409: erro('1.1.1.1.1 bloqueiaContaRepetida() (`EMAIL_JA_CADASTRADO`)'),
          429: comum[429],
        },
      },
    },

    // ------------------------------------------------------------------ F-CIDADÃO
    '/cidadaos': {
      post: {
        tags: ['F-CIDADÃO'],
        summary: 'SD04 – Cadastrar cidadão (público)',
        description: '1: inserirCadastroCidadao(login, senha) → 1.1 processarCadastroCidadao → 1.1.1.1.2.1 registrarContaCidadao(). Limite de 10 por minuto.',
        requestBody: corpo(ref('NovoCidadao'), { nome: 'Maria Silva', email: 'maria@email.com', senha: 'sos12345', telefone: '(92) 99123-4567' }),
        responses: {
          201: resposta('Cadastro realizado', ref('UsuarioCriado')),
          400: comum[400],
          409: erro('Login já cadastrado (`EMAIL_JA_CADASTRADO`)'),
          422: erro('Telefone inválido (`TELEFONE_INVALIDO`)'),
          429: comum[429],
        },
      },
    },
    '/cidadaos/me': {
      patch: {
        tags: ['F-CIDADÃO'],
        summary: 'SD07 – Editar informações (cidadão)',
        description: '1: editarInformacao() → E-USUÁRIO.editarUsuario() e E-CIDADÃO.editarInformacao(telefone). Envie `telefone: null` para apagar.',
        security: autenticado,
        requestBody: corpo(ref('EdicaoCidadao'), { nome: 'Maria S. Silva', telefone: '(92) 98888-7777' }),
        responses: {
          200: resposta('Dados atualizados', ref('UsuarioPublico')),
          400: comum[400],
          401: comum[401],
          403: comum[403],
          422: erro('Telefone inválido (`TELEFONE_INVALIDO`)'),
        },
      },
    },
    '/cidadaos/me/ocorrencias/{id}/avaliacao': {
      post: {
        tags: ['F-CIDADÃO'],
        summary: 'SD06 – Avaliar resolução (cidadão dono)',
        description:
          '1: avaliarResolucao() → 1.1 C-OCORRÊNCIA.avaliarResolucao() → 1.1.1 E-OCORRÊNCIA.avaliarResolucao() → 1.1.1.1 E-AVALIAÇÃO.registrarSatisfacao(). ' +
          '"O problema foi realmente resolvido?" Só para ocorrência Resolvida (RN04), uma vez.',
        security: autenticado,
        parameters: [parametroCaminho('id', 'Id da ocorrência')],
        requestBody: corpo(ref('NovaAvaliacao'), { satisfacao: true, comentario: 'Consertaram em dois dias' }),
        responses: {
          201: resposta('Avaliação registrada', {
            type: 'object',
            properties: { message: { type: 'string', example: 'Obrigado pela avaliação!' }, ocorrencia: ref('OcorrenciaCidadao') },
          }),
          400: comum[400],
          401: comum[401],
          403: comum[403],
          404: erro('Ocorrência inexistente ou de outro cidadão'),
          409: erro('Ainda não Resolvida (`AVALIACAO_NAO_PERMITIDA`) ou já avaliada (`OCORRENCIA_JA_AVALIADA`)'),
          422: erro('Comentário acima de 500 caracteres (`COMENTARIO_INVALIDO`)'),
        },
      },
    },

    // --------------------------------------------------------------- F-OCORRÊNCIA
    '/ocorrencias': {
      post: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD08 – Registrar ocorrência (cidadão)',
        description:
          '1: inserirRegistroOcorrencia(foto, local, categoria, descricao) → 1.1 processaRegistroOcorrencia → 1.1.1.1 getListaLocalCategoriaDescricaoOcorrencias() → ' +
          '1.1.1.2 bloqueiaOcorrenciaRepetida() ou 1.1.1.3 registrarOcorrencia(). A foto vai no JSON como data URL base64 (JPEG, PNG ou WebP, até 5 MB). ' +
          'O protocolo é gerado pelo sistema (RN01). Limite de 10 por minuto.',
        security: autenticado,
        requestBody: corpo(ref('NovaOcorrencia'), {
          foto: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==',
          latitude: -3.1316,
          longitude: -60.0233,
          endereco: 'Av. Eduardo Ribeiro, 520',
          bairro: 'Centro',
          categoria: 'BURACO',
          descricao: 'Buraco grande na Av. Eduardo Ribeiro',
        }),
        responses: {
          201: resposta('Ocorrência registrada, com o protocolo', {
            type: 'object',
            properties: { message: { type: 'string', example: 'Ocorrência registrada com sucesso!' }, ocorrencia: ref('OcorrenciaCidadao') },
          }),
          400: comum[400],
          401: comum[401],
          403: comum[403],
          409: resposta('1.1.1.2.1.1 mensagemOcorrenciaDuplicada(): mesmo problema aberto a até 50 m', ref('ErroDuplicada')),
          413: erro('Foto acima do limite'),
          422: erro('Descrição, local ou foto inválidos (`DESCRICAO_INVALIDA`, `LOCAL_INVALIDO`, `FOTO_INVALIDA`)'),
          429: comum[429],
        },
      },
      get: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD12 – Visualizar ocorrências (prefeitura)',
        description: '1.1 processaVisualizarOcorrenciasPrefeitura → 1.1.1 visualizarOcorrenciasPrefeitura(), com os filtros da RN07. Gestor ou administrador.',
        security: autenticado,
        parameters: [
          parametroConsulta('categoria', 'Categoria', ref('Categoria')),
          parametroConsulta('status', 'Status', ref('Status')),
          parametroConsulta('bairro', 'Bairro (sem diferenciar maiúsculas)', { type: 'string' }),
          parametroConsulta('latitude', 'Centro da busca por proximidade', { type: 'number' }),
          parametroConsulta('longitude', 'Centro da busca por proximidade', { type: 'number' }),
          parametroConsulta('raio', 'Raio em metros (padrão 1000, máximo 50000)', { type: 'number' }),
          parametroConsulta('limite', 'Itens por página (1 a 100, padrão 20)', { type: 'integer' }),
          parametroConsulta('pagina', 'Página (a partir de 1)', { type: 'integer' }),
        ],
        responses: {
          200: resposta('Lista filtrada, mais recentes primeiro', { type: 'array', items: ref('OcorrenciaPrefeitura') }),
          400: comum[400],
          401: comum[401],
          403: comum[403],
        },
      },
    },
    '/ocorrencias/minhas': {
      get: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD05 – Visualizar minhas ocorrências (cidadão)',
        description: '1: solicitaVisualizarOcorrenciasCidadao() → 1.1 processaVisualizarOcorrenciasCidadao → 1.1.1 visualizarOcorrenciasCidadao().',
        security: autenticado,
        responses: {
          200: resposta('Ocorrências do cidadão, mais recentes primeiro', { type: 'array', items: ref('OcorrenciaCidadao') }),
          401: comum[401],
          403: comum[403],
        },
      },
    },
    '/ocorrencias/protocolo/{protocolo}': {
      get: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD09 – Acompanhar status',
        description:
          '1: solicitaAcompanharOcorrencias(protocolo) → 1.1 acessaAcompanharStatus → 1.1.1 acompanharStatus() → 1.1.2 mostrarStatus(status). ' +
          'O cidadão vê as próprias ocorrências e as que pediu para acompanhar (SD10); a prefeitura vê todas.',
        security: autenticado,
        parameters: [parametroCaminho('protocolo', 'Protocolo, com ou sem #', 'SOS-2026-00001')],
        responses: { 200: resposta('Status atual e linha do tempo', ref('Acompanhamento')), 401: comum[401], 404: comum[404] },
      },
    },
    '/ocorrencias/busca': {
      get: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD14 – Buscar protocolo (prefeitura)',
        description: '1: solicitaBuscarProtocolo(protocolo, categoria) → 1.1 processaBuscarProtocolo → 1.1.1 buscarProtocolo(). Informe pelo menos um dos dois.',
        security: autenticado,
        parameters: [
          parametroConsulta('protocolo', 'Protocolo, por exemplo SOS-2026-00001', { type: 'string' }),
          parametroConsulta('categoria', 'Categoria', ref('Categoria')),
        ],
        responses: {
          200: resposta('Resultado (lista vazia quando não encontra)', { type: 'array', items: ref('OcorrenciaPrefeitura') }),
          400: comum[400],
          401: comum[401],
          403: comum[403],
        },
      },
    },
    '/ocorrencias/{id}': {
      patch: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD13 – Atualizar ocorrência (gestor)',
        description:
          '1: solicitaAtualizarOcorrencia(status) → 1.1 processaAtualizarOcorrencias → 1.1.1 atualizarOcorrencia(status). ' +
          'Só as setas do Diagrama de Estados: RC→EA, EA→ED, EA→RU, ED→RS. Cada mudança de status notifica quem acompanha (SD10).',
        security: autenticado,
        parameters: [parametroCaminho('id', 'Id da ocorrência')],
        requestBody: corpo(ref('AtualizacaoOcorrencia'), { status: 'EA', observacaoInterna: 'Equipe 3 vai vistoriar na segunda.' }),
        responses: {
          200: resposta('Ocorrência atualizada', {
            type: 'object',
            properties: { message: { type: 'string', example: 'Ocorrência atualizada.' }, ocorrencia: ref('OcorrenciaPrefeitura') },
          }),
          400: comum[400],
          401: comum[401],
          403: comum[403],
          404: comum[404],
          409: erro('Mudança fora do Diagrama de Estados (`TRANSICAO_STATUS_INVALIDA`)'),
        },
      },
      delete: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD16 – Remover ocorrência (administrador)',
        description:
          '1.1 processaRemoverOcorrencias → 1.1.1 solicitaDelete() (sem confirmação: 428) → 1.1.1.1 confirmarDelete() → 1.1.1.1.1 removerOcorrencia(): **remoção lógica**.',
        security: autenticado,
        parameters: [
          parametroCaminho('id', 'Id da ocorrência'),
          parametroConsulta('confirmacao', 'Precisa ser `true` para remover', { type: 'boolean' }),
        ],
        responses: {
          200: resposta('1.1.1.1.2 mensagemDelete()', ref('Mensagem')),
          401: comum[401],
          403: comum[403],
          404: comum[404],
          428: erro('Falta confirmar a remoção (`CONFIRMACAO_NECESSARIA`)'),
        },
      },
    },
    '/painel': {
      get: {
        tags: ['F-OCORRÊNCIA'],
        summary: 'SD15 – Acessar painel principal (prefeitura)',
        description: '1: solicitaAcessarPainelPrincipal() → 1.1 processaAcessarPainelPrincipal → 1.1.1 acessarPainelPrincipal().',
        security: autenticado,
        responses: { 200: resposta('Totais por status e categoria + 5 mais recentes', ref('Painel')), 401: comum[401], 403: comum[403] },
      },
    },

    // ----------------------------------------------- F-OCORRÊNCIA (notificações)
    '/ocorrencias/protocolo/{protocolo}/notificacoes': {
      post: {
        tags: ['F-OCORRÊNCIA (notificações)'],
        summary: 'SD10 – Receber notificações de uma ocorrência (cidadão)',
        description:
          '1: solicitarReceberNotificacao(protocolo) → 1.1 processaReceberNotificacao(protocolo) → 1.1.1 definirReceberNotificacao(protocolo) → 1.1.1.1 E-NOTIFICAÇÃO.notificar(protocolo, status). ' +
          'Quem registra a ocorrência já recebe automaticamente; esta rota serve para acompanhar a ocorrência de outra pessoa, como a duplicada informada no SD08.',
        security: autenticado,
        parameters: [parametroCaminho('protocolo', 'Protocolo, com ou sem #', 'SOS-2026-00001')],
        responses: {
          201: resposta('Inscrito; já recebe a notificação com o status atual', {
            type: 'object',
            properties: {
              message: { type: 'string', example: 'Você receberá as notificações desta ocorrência.' },
              notificacao: ref('NovaNotificacao'),
            },
          }),
          200: resposta('Já recebia as notificações', ref('Mensagem')),
          401: comum[401],
          403: comum[403],
          404: comum[404],
        },
      },
    },
    '/notificacoes': {
      get: {
        tags: ['F-OCORRÊNCIA (notificações)'],
        summary: 'SD10 – Caixa de notificações (cidadão)',
        description: 'As 50 notificações mais recentes do usuário. O push (FCM, ADR-11) é uma entrega a mais; o que foi notificado sempre aparece aqui.',
        security: autenticado,
        responses: { 200: resposta('Notificações, mais recentes primeiro', { type: 'array', items: ref('Notificacao') }), 401: comum[401], 403: comum[403] },
      },
    },
    '/notificacoes/{id}/lida': {
      patch: {
        tags: ['F-OCORRÊNCIA (notificações)'],
        summary: 'SD10 – Marcar notificação como lida (cidadão)',
        security: autenticado,
        parameters: [parametroCaminho('id', 'Id da notificação')],
        responses: { 204: resposta('Marcada como lida'), 401: comum[401], 403: comum[403], 404: erro('Notificação inexistente ou de outro usuário (`NOTIFICACAO_NAO_ENCONTRADA`)') },
      },
    },

    // ------------------------------------------------------------------- F-MAPA
    '/mapa': {
      get: {
        tags: ['F-MAPA'],
        summary: 'SD11 – Ver mapa das ocorrências (cidadão)',
        description:
          '1: solicitarVisualizaMapa() → 1.1 C-MAPA.processaVisualizarMapa(local) → 1.1.1 E-OCORRÊNCIA.acessarMapa(local). ' +
          'Sem coordenadas, abre no centro de Manaus com raio de 3 km. Mostra até 100 marcadores; recusadas (RU) só com o filtro `status=RU`.',
        security: autenticado,
        parameters: [
          parametroConsulta('latitude', 'Centro da área (junto com longitude)', { type: 'number', example: -3.1316 }),
          parametroConsulta('longitude', 'Centro da área (junto com latitude)', { type: 'number', example: -60.0233 }),
          parametroConsulta('raio', 'Raio em metros (padrão 3000, máximo 20000)', { type: 'number', example: 3000 }),
          parametroConsulta('categoria', 'Categoria', ref('Categoria')),
          parametroConsulta('status', 'Status', ref('Status')),
        ],
        responses: { 200: resposta('Marcadores da área', ref('Mapa')), 400: comum[400], 401: comum[401], 403: comum[403] },
      },
    },

    // ------------------------------------------------------------------ Sistema
    '/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Saúde da API (healthcheck do Docker)',
        responses: {
          200: resposta('API no ar', {
            type: 'object',
            properties: { status: { type: 'string', example: 'ok' }, servico: { type: 'string', example: 'sos-manaus-api' }, horario: { type: 'string', format: 'date-time' } },
          }),
        },
      },
    },
    '/fotos/{arquivo}': {
      get: {
        tags: ['Sistema'],
        summary: 'Foto de uma ocorrência',
        description: 'O atributo `foto` das ocorrências já traz este caminho (`/fotos/<uuid>.<ext>`).',
        parameters: [parametroCaminho('arquivo', 'Nome do arquivo', '1c96a90f-9a5c-4b41-9b46-9cc436892309.jpg')],
        responses: {
          200: { description: 'A imagem', content: { 'image/jpeg': {}, 'image/png': {}, 'image/webp': {} } },
          404: comum[404],
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Token `accessToken` devolvido por POST /auth/login' },
    },
    responses: {
      Invalido: erro('Formato inválido (campo faltando, tipo errado ou campo não permitido)'),
      SemSessao: erro('Sem token, token vencido ou conta removida (`SESSAO_INVALIDA`)'),
      Proibido: erro('Perfil sem permissão para este caso de uso (ator errado)'),
      NaoEncontrado: erro('Não encontrado'),
      MuitasRequisicoes: erro('Limite de requisições por minuto atingido (RNF03)'),
    },
    schemas: {
      Erro: {
        type: 'object',
        required: ['statusCode', 'message'],
        properties: {
          statusCode: { type: 'integer', example: 404 },
          codigo: { type: 'string', description: 'Código do erro de domínio, quando houver', example: 'OCORRENCIA_NAO_ENCONTRADA' },
          message: { type: 'string', example: 'Ocorrência não encontrada.' },
        },
      },
      ErroDuplicada: {
        allOf: [
          ref('Erro'),
          {
            type: 'object',
            properties: {
              codigo: { type: 'string', example: 'OCORRENCIA_DUPLICADA' },
              protocoloExistente: { type: 'string', example: 'SOS-2026-00001', description: 'Para o app oferecer o acompanhamento (SD10)' },
            },
          },
        ],
      },
      Mensagem: { type: 'object', properties: { message: { type: 'string' } } },
      Perfil: { type: 'string', enum: ['CIDADAO', 'GESTOR', 'ADMINISTRADOR'], description: 'tipoUsuario de E-USUÁRIO' },
      Canal: { type: 'string', enum: ['APP_CIDADAO', 'PAINEL_PREFEITURA'] },
      Categoria: { type: 'string', enum: ['BURACO', 'ILUMINACAO', 'LIXO', 'ALAGAMENTO', 'AGUA_ESGOTO', 'SEGURANCA', 'OUTROS'] },
      Status: {
        type: 'string',
        enum: ['RC', 'EA', 'ED', 'RS', 'RU'],
        description: 'Diagrama de Estados – Ocorrência: RC Recebido, EA Em análise, ED Em atendimento, RS Resolvido, RU Recusado',
      },
      Login: {
        type: 'object',
        required: ['email', 'senha', 'canal'],
        additionalProperties: false,
        properties: { email: { type: 'string', format: 'email' }, senha: { type: 'string', minLength: 6 }, canal: ref('Canal') },
      },
      UsuarioPublico: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          nome: { type: 'string', example: 'Maria Silva' },
          email: { type: 'string', format: 'email' },
          perfil: ref('Perfil'),
          telefone: { type: 'string', description: 'Só para cidadão, quando informado' },
        },
      },
      UsuarioAdministracao: {
        allOf: [ref('UsuarioPublico'), { type: 'object', properties: { criadoEm: { type: 'string', format: 'date-time' } } }],
      },
      AutoCadastroPainel: {
        type: 'object',
        required: ['perfil'],
        additionalProperties: false,
        properties: {
          nome: { type: 'string', maxLength: 120 },
          email: { type: 'string', format: 'email' },
          senha: { type: 'string', minLength: 6 },
          perfil: ref('Perfil'),
          codigoAcesso: { type: 'string', description: 'Código de acesso da prefeitura (obrigatório para ADMINISTRADOR)' },
        },
      },
      Sessao: {
        type: 'object',
        properties: { accessToken: { type: 'string', description: 'JWT para o cabeçalho Authorization: Bearer' }, usuario: ref('UsuarioPublico') },
      },
      UsuarioCriado: {
        type: 'object',
        properties: { message: { type: 'string', example: 'Cadastro realizado com sucesso.' }, usuario: ref('UsuarioPublico') },
      },
      NovaConta: {
        type: 'object',
        required: ['nome', 'email', 'senha'],
        additionalProperties: false,
        properties: {
          nome: { type: 'string', maxLength: 120 },
          email: { type: 'string', format: 'email' },
          senha: { type: 'string', minLength: 6, description: 'De 6 caracteres até 72 bytes' },
        },
      },
      NovoCidadao: {
        type: 'object',
        required: ['nome', 'email', 'senha'],
        additionalProperties: false,
        properties: {
          nome: { type: 'string', maxLength: 120 },
          email: { type: 'string', format: 'email' },
          senha: { type: 'string', minLength: 6 },
          telefone: { type: 'string', description: 'Telefone com DDD' },
        },
      },
      EdicaoCidadao: {
        type: 'object',
        additionalProperties: false,
        description: 'Informe pelo menos um dos campos',
        properties: { nome: { type: 'string', maxLength: 120 }, telefone: { type: 'string', nullable: true } },
      },
      Local: {
        type: 'object',
        properties: {
          latitude: { type: 'number', example: -3.1316 },
          longitude: { type: 'number', example: -60.0233 },
          endereco: { type: 'string', nullable: true },
          bairro: { type: 'string', nullable: true },
        },
      },
      NovaOcorrencia: {
        type: 'object',
        required: ['foto', 'latitude', 'longitude', 'categoria', 'descricao'],
        additionalProperties: false,
        properties: {
          foto: { type: 'string', description: 'data URL base64: data:image/jpeg|png|webp;base64,...' },
          latitude: { type: 'number' },
          longitude: { type: 'number' },
          endereco: { type: 'string', maxLength: 300 },
          bairro: { type: 'string', maxLength: 120 },
          categoria: ref('Categoria'),
          descricao: { type: 'string', minLength: 10, maxLength: 1000 },
        },
      },
      AtualizacaoOcorrencia: {
        type: 'object',
        additionalProperties: false,
        description: 'Informe status e/ou observação interna. `observacaoInterna: null` apaga.',
        properties: { status: ref('Status'), observacaoInterna: { type: 'string', maxLength: 1000, nullable: true } },
      },
      NovaAvaliacao: {
        type: 'object',
        required: ['satisfacao'],
        additionalProperties: false,
        properties: {
          satisfacao: { type: 'boolean', description: '"O problema foi realmente resolvido?"' },
          comentario: { type: 'string', maxLength: 500, nullable: true },
        },
      },
      Avaliacao: {
        type: 'object',
        description: 'E-AVALIAÇÃO',
        properties: { satisfacao: { type: 'boolean' }, comentario: { type: 'string', nullable: true }, criadoEm: { type: 'string', format: 'date-time' } },
      },
      OcorrenciaCidadao: {
        type: 'object',
        description: 'E-OCORRÊNCIA na visão do cidadão (sem observação interna)',
        properties: {
          id: { type: 'string', format: 'uuid' },
          protocolo: { type: 'string', example: 'SOS-2026-00001' },
          foto: { type: 'string', example: '/fotos/1c96a90f-9a5c-4b41-9b46-9cc436892309.jpg' },
          local: ref('Local'),
          categoria: ref('Categoria'),
          rotuloCategoria: { type: 'string', example: 'Buraco' },
          descricao: { type: 'string' },
          status: ref('Status'),
          rotuloStatus: { type: 'string', example: 'Recebido' },
          criadoEm: { type: 'string', format: 'date-time' },
          atualizadoEm: { type: 'string', format: 'date-time' },
          avaliacao: { allOf: [ref('Avaliacao')], nullable: true },
          podeSerAvaliada: { type: 'boolean', description: 'true quando está Resolvida e ainda sem avaliação (SD06)' },
        },
      },
      RegistroHistorico: {
        type: 'object',
        properties: {
          status: ref('Status'),
          rotuloStatus: { type: 'string' },
          observacao: { type: 'string', nullable: true },
          autorId: { type: 'string', nullable: true, description: 'Cidadão (RC) ou gestor que mudou o status' },
          criadoEm: { type: 'string', format: 'date-time' },
        },
      },
      OcorrenciaPrefeitura: {
        allOf: [
          ref('OcorrenciaCidadao'),
          {
            type: 'object',
            properties: {
              cidadaoId: { type: 'string', format: 'uuid' },
              observacaoInterna: { type: 'string', nullable: true },
              historico: { type: 'array', items: ref('RegistroHistorico') },
            },
          },
        ],
      },
      Acompanhamento: {
        type: 'object',
        description: 'SD09 ReturnStatus',
        properties: {
          protocolo: { type: 'string' },
          status: ref('Status'),
          rotuloStatus: { type: 'string' },
          historico: {
            type: 'array',
            items: { type: 'object', properties: { status: ref('Status'), rotuloStatus: { type: 'string' }, data: { type: 'string', format: 'date-time' } } },
          },
        },
      },
      Painel: {
        type: 'object',
        properties: {
          total: { type: 'integer' },
          porStatus: { type: 'object', additionalProperties: { type: 'integer' }, example: { RC: 4, EA: 2, ED: 1, RS: 3, RU: 0 } },
          porCategoria: { type: 'object', additionalProperties: { type: 'integer' }, example: { BURACO: 5, ILUMINACAO: 3 } },
          recentes: { type: 'array', items: ref('OcorrenciaPrefeitura') },
        },
      },
      NovaNotificacao: {
        type: 'object',
        description: 'E-NOTIFICAÇÃO (mensagem, idOcorrencia)',
        properties: {
          ocorrenciaId: { type: 'string', format: 'uuid' },
          usuarioId: { type: 'string', format: 'uuid' },
          protocolo: { type: 'string', example: 'SOS-2026-00001' },
          status: ref('Status'),
          mensagem: { type: 'string', example: 'A ocorrência SOS-2026-00001 está em análise.' },
        },
      },
      Notificacao: {
        allOf: [
          ref('NovaNotificacao'),
          {
            type: 'object',
            properties: { id: { type: 'string', format: 'uuid' }, lida: { type: 'boolean' }, criadoEm: { type: 'string', format: 'date-time' } },
          },
        ],
      },
      Marcador: {
        type: 'object',
        description: 'SD11 acessarMapa(): sem quem registrou nem observação interna',
        properties: {
          id: { type: 'string', format: 'uuid' },
          protocolo: { type: 'string' },
          latitude: { type: 'number' },
          longitude: { type: 'number' },
          bairro: { type: 'string', nullable: true },
          categoria: ref('Categoria'),
          rotuloCategoria: { type: 'string' },
          status: ref('Status'),
          rotuloStatus: { type: 'string' },
          descricao: { type: 'string' },
          criadoEm: { type: 'string', format: 'date-time' },
        },
      },
      Mapa: {
        type: 'object',
        properties: {
          centro: { type: 'object', properties: { latitude: { type: 'number' }, longitude: { type: 'number' } } },
          raioMetros: { type: 'number', example: 3000 },
          marcadores: { type: 'array', items: ref('Marcador') },
        },
      },
    },
  },
} as const;
