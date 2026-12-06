# SOS Manaus: Documento de Arquitetura

> A API implementa **todos os 17 casos de uso** do Diagrama de Casos de Uso, organizados conforme os diagramas em `docs/Diagramas` (ver seção 4.2): **usuários** (UC01, UC02, UC03, UC04, UC07, UC17), **ocorrências** (UC05, UC08, UC09, UC12, UC13, UC14, UC15, UC16), **avaliação** (UC06), **notificações** (UC10) e **mapa** (UC11).
> A seção de perfis do documento de requisitos descreve cidadão e gestor; os diagramas também modelam administrador como ator. A API inclui esse perfil para aplicar a autorização exigida em UC02.
> O painel da prefeitura (React) tem login, cadastro com recusa do cidadão e as telas do **Gestor Público** (UC12, UC13, UC14, UC15) e do **Administrador** (UC02, UC03, UC16, UC17), descritas na seção 9. Com o app Android (ator Cidadão), os 17 casos de uso estão implementados de ponta a ponta.

**Sumário**

1. [Visão geral em camadas](#1-visão-geral-em-camadas)
2. [Containers e redes (Docker Compose)](#2-containers-e-redes-docker-compose)
3. [O padrão Fronteira → Controle → Entidade](#3-o-padrão-fronteira--controle--entidade)
4. [BCE na API (Express)](#4-bce-na-api-express)
5. [BCE no app Android (Kotlin + Jetpack Compose)](#5-bce-no-app-android-kotlin--jetpack-compose)
6. [O caso de uso "Fazer login" atravessando as camadas](#6-o-caso-de-uso-fazer-login-atravessando-as-camadas)
7. [Testes por camada](#7-testes-por-camada)
8. [Como criar um novo caso de uso seguindo o padrão](#8-como-criar-um-novo-caso-de-uso-seguindo-o-padrão)
9. [BCE no painel web (React)](#9-bce-no-painel-web-react)

A avaliação das decisões arquiteturais está em [`AVALIACAO-DECISOES.md`](AVALIACAO-DECISOES.md).

---

## 1. Visão geral em camadas

O sistema segue uma **arquitetura cliente-servidor em camadas**. Cada camada só conversa com a camada imediatamente abaixo:

| Camada | Componente | Tecnologia | Responsabilidade |
|---|---|---|---|
| **Apresentação (mobile)** | App do cidadão | Kotlin + Jetpack Compose | Interface do cidadão: login, registrar e acompanhar ocorrências |
| **Apresentação (front)** | Painel da prefeitura | React + Vite (TypeScript) | Interface do gestor público: gerenciar ocorrências |
| **Aplicação** | API REST | Node.js + Express (TypeScript) + JWT | Regras de negócio, autenticação, autorização e acesso aos dados |
| **Dados** | Banco de dados | PostgreSQL + PostGIS | Persistência, incluindo dados geoespaciais das ocorrências |

```mermaid
flowchart TB
    subgraph Apresentacao["Camada de apresentação"]
        M["📱 App do cidadão<br/>Kotlin + Compose"]
        F["🖥️ Painel da prefeitura<br/>React + Vite"]
    end
    subgraph Aplicacao["Camada de aplicação"]
        A["⚙️ API REST<br/>Express + JWT"]
    end
    subgraph Dados["Camada de dados"]
        D[("🗄️ PostgreSQL + PostGIS")]
    end
    M -- "HTTP/JSON<br/>canal APP_CIDADAO" --> A
    F -- "HTTP/JSON<br/>canal PAINEL_PREFEITURA" --> A
    A -- "SQL (Prisma)" --> D
```

**Regras entre camadas**

- Os clientes (mobile e front) **nunca** acessam o banco. Toda leitura e escrita passa pela API.
- A API é a **única fonte das regras de negócio**. Os clientes validam formato apenas para dar retorno rápido ao usuário, e a API valida de novo.
- Os clientes se identificam por um **canal** (`APP_CIDADAO` ou `PAINEL_PREFEITURA`). A API decide quais perfis podem usar cada canal.

---

## 2. Containers e redes (Docker Compose)

Cada camada roda em **um container próprio**, todos definidos no mesmo `docker-compose.yml`:

| Serviço | Imagem / build | Porta no PC | Redes | O que faz |
|---|---|---|---|---|
| `db` | `postgis/postgis:16-3.4` | — (não exposta) | `rede_dados` | Guarda os dados. Tem healthcheck com `pg_isready` |
| `api` | `./backend/Dockerfile` | `3000` | `rede_dados` + `rede_aplicacao` | Aplica as migrações, roda o seed e sobe a API. Healthcheck em `GET /health` |
| `front` | `./frontend/Dockerfile` | `5173` | `rede_aplicacao` | Build do Vite servido por Nginx |
| `mobile` | `./android/Dockerfile` | `8081` | `rede_aplicacao` | Compila o APK com Gradle e Android SDK, roda os testes JUnit e publica o APK para download |

```mermaid
flowchart LR
    subgraph PC["Computador (Docker Compose)"]
        subgraph RA["rede_aplicacao"]
            front["front<br/>:5173"]
            mobile["mobile<br/>:8081 (APK)"]
            api["api<br/>:3000"]
        end
        subgraph RD["rede_dados"]
            api2(["api"])
            db[("db<br/>PostGIS")]
        end
    end
    celular["📱 Celular/Emulador<br/>(app instalado)"] -- "baixa o APK" --> mobile
    celular -- "HTTP :3000" --> api
    navegador["🧑‍💼 Navegador do gestor"] -- ":5173" --> front
    navegador -- "HTTP :3000" --> api
    api --- api2
    api2 --> db
```

**Decisões importantes do compose** (justificadas no ADR-09 da avaliação):

- **Redes separadas:** só a `api` participa da `rede_dados`. Mesmo que o container do front ou do mobile fosse comprometido, ele não teria rota até o banco.
- **Banco sem porta exposta:** para inspecionar o banco dentro do container, use `docker compose exec db psql -U sos -d sos_manaus`.
- **Ordem de subida com healthchecks:** `db` saudável → `api` saudável → `front` e `mobile`.
- **Segredos fora do código:** `JWT_SECRET` vem do `.env`, e o compose recusa subir sem ele.
- **Container mobile:** um app Android não "roda" dentro de um container, ele roda no celular ou no emulador. Por isso o container da camada mobile é o **ambiente de build e distribuição**. Ele compila o APK num ambiente reprodutível (JDK 17, Android SDK 36, Gradle 8.14), roda os testes e serve o APK em `http://localhost:8081`.

---

## 3. O padrão Fronteira → Controle → Entidade

O padrão **BCE** (*Boundary–Control–Entity*) foi proposto por Ivar Jacobson no método OOSE e é o que se usa nos **diagramas de robustez** (ICONIX) para ligar os casos de uso ao código. Cada classe recebe um de três estereótipos:

| Estereótipo | Símbolo UML | Pergunta que responde | No SOS Manaus |
|---|---|---|---|
| **Fronteira** (*boundary*) | ⊢○ | *Como o sistema conversa com o mundo de fora?* | Telas Compose, controllers HTTP, DTOs, cliente da API, armazenamento local |
| **Controle** (*control*) | ○ com seta | *Qual é o fluxo do caso de uso?* | `AutenticacaoControle`, `SessaoControle`, `LoginControle` |
| **Entidade** (*entity*) | ○ sublinhado | *Quais dados e regras de negócio existem?* | `Usuario`, `Credenciais`, `Perfil`, `Canal`, `EstadoSessao` |

### 3.1 Regras de comunicação (regras de robustez)

| De ↓ / Para → | Ator | Fronteira | Controle | Entidade |
|---|---|---|---|---|
| **Ator** | — | ✅ | ❌ | ❌ |
| **Fronteira** | ✅ | ✅ | ✅ | ⚠️ só lê dados (ver nota) |
| **Controle** | ❌ | ✅ (via portas) | ✅ | ✅ |
| **Entidade** | ❌ | ❌ | ❌ | ✅ |

Em resumo:

1. O **ator** (cidadão, gestor, sistema externo) só fala com **fronteiras**.
2. A **fronteira** nunca aplica regra de negócio e nunca acessa banco nem repositório: ela entrega o pedido ao **controle**.
3. O **controle** coordena o caso de uso: busca entidades, chama as regras delas e decide o próximo passo.
4. A **entidade** não depende de nada: nem de framework, nem de banco, nem de HTTP.

> **Nota (decisão consciente):** a fronteira pode *receber e exibir* dados que vêm do controle, mesmo quando o tipo está declarado na camada de entidade (por exemplo, a tela inicial recebe um `Usuario` para mostrar o nome, e a rota de login usa o enum `Canal` para validar o formato). O que a fronteira **não pode** é chamar regras de negócio, criar ou persistir entidades. Isso evita duplicar classes "espelho" só para atravessar a camada. O ADR-02 discute esse trade-off.

### 3.2 Complemento: portas e infraestrutura

O BCE clássico não diz onde ficam o banco, o bcrypt ou o JWT. Se o controle usasse essas bibliotecas diretamente, ele ficaria preso a elas e só poderia ser testado com banco de verdade. Por isso aplicamos o **Princípio da Inversão de Dependência**:

- O **controle** declara uma **porta** (interface/classe abstrata) com o que precisa: `UsuarioRepositorio`, `CifradorSenha`, `EmissorToken` (API); `AutenticacaoGateway`, `ArmazenamentoSessao` (app).
- Uma classe de **infraestrutura** (na API) ou de **fronteira com sistema externo** (no app) implementa a porta: `PrismaUsuarioRepositorio`, `BcryptCifradorSenha`, `AutenticacaoApiGateway`...
- A API liga os componentes com chamadas de construtor em `main.ts` e `configurar-app.ts`. No Android, a ligação acontece no `AppContainer`.

```mermaid
flowchart LR
    F["Fronteira"] --> C["Controle"]
    C --> E["Entidade"]
    C --> P["Portas<br/>(interfaces)"]
    I["Infraestrutura /<br/>Fronteira externa"] -. implementa .-> P
    I --> E
    style P stroke-dasharray: 5 5
```

**Direção das dependências:** todas as setas apontam para dentro, para a entidade. Trocar Prisma por outro ORM, ou Retrofit por Ktor, não exige mudar nenhuma linha de controle ou entidade.

---

## 4. BCE na API (Express)

### 4.1 Estrutura de pastas

O módulo `usuarios` segue os nomes do **Diagrama de Classes Geral**: cada fronteira (`F-*`) conversa com um controle (`C-*`), e os controles usam as entidades (`E-*`) do **Diagrama de Classes de Entidades**.

```
backend/src/
├── main.ts                         abre a conexão com o banco e inicia o servidor
├── configurar-app.ts               liga cada F-* ao seu C-* (Diagrama de Classes Geral)
├── compartilhado/
│   ├── entidade/erro-dominio.ts            classe-base dos erros de regra de negócio
│   ├── fronteira/erro-http.ts             converte erros em HTTP (cada código cita a mensagem do SD)
│   └── fronteira/limitar-requisicoes.ts    limita requisições por IP (RNF03)
└── modulos/
    ├── saude/fronteira/saude.controller.ts FRONTEIRA técnica: GET /health
    └── usuarios/
        ├── fronteira/
        │   ├── usuario.fronteira.ts        F-USUÁRIO       → SD01 Login, SD03 Remover usuário
        │   ├── administrador.fronteira.ts  F-ADMINISTRADOR → SD02 Cadastrar gestor, SD17 Cadastrar administrador
        │   ├── cidadao.fronteira.ts        F-CIDADÃO       → SD04 Cadastrar cidadão, SD07 Editar informações, SD06 Avaliar resolução
        │   ├── sessao.ts                   exige usuário logado (sessão aberta no SD01)
        │   └── validacao.ts                formato dos campos (login, senha, nome, telefone)
        ├── controle/
        │   ├── usuario.controle.ts         C-USUÁRIO       (UC01, UC03)
        │   ├── administrador.controle.ts   C-ADMINISTRADOR (UC02, UC17)
        │   ├── cidadao.controle.ts         C-CIDADÃO       (UC04, UC07)
        │   └── portas/cifrador-senha.ts, emissor-token.ts
        ├── entidade/
        │   ├── usuario.ts                  E-USUÁRIO (classe-mãe abstrata)
        │   ├── cidadao.ts                  E-CIDADÃO (telefone, registrarContaCidadao, editarInformacao)
        │   ├── gestor.ts                   E-GESTOR (registrarContaGestor)
        │   ├── administrador.ts            E-ADMINISTRADOR (registrarContaAdministrador)
        │   ├── reconstituir-usuario.ts     generalização: recria a especialização pelo tipoUsuario
        │   ├── perfil.ts                   tipoUsuario, Canal e a regra "perfil × canal"
        │   ├── erros.ts                    erros de domínio (cada um cita a mensagem do SD)
        │   └── usuario.repositorio.ts      contrato de persistência (porta)
        ├── infraestrutura/
        │   ├── prisma-usuario.repositorio.ts
        │   ├── bcrypt-cifrador-senha.ts
        │   └── jwt-emissor-token.ts
        └── testes/                         repositório em memória e portas falsas
    └── ocorrencias/
        ├── fronteira/
        │   ├── ocorrencia.fronteira.ts     F-OCORRÊNCIA → SD05, SD08, SD09, SD10, SD12, SD13, SD14, SD15, SD16
        │   ├── mapa.fronteira.ts           F-MAPA       → SD11 Ver mapa das ocorrências
        │   └── validacao.ts                formato: foto (data URL + assinatura do arquivo), filtros da RN07
        ├── controle/
        │   ├── ocorrencia.controle.ts      C-OCORRÊNCIA (um método por diagrama de sequência, inclusive SD06 e SD10)
        │   ├── mapa.controle.ts            C-MAPA (SD11)
        │   ├── portas/armazenador-fotos.ts onde a foto é guardada (disco hoje, S3 no futuro: ADR-10)
        │   └── portas/notificador.ts       entrega por push (log hoje, FCM no futuro: ADR-11)
        ├── entidade/
        │   ├── ocorrencia.ts               E-OCORRÊNCIA (registrar, bloquear repetida, atualizar, remover, painel,
        │   │                                             avaliarResolucao, definirReceberNotificacao, acessarMapa)
        │   ├── avaliacao.ts                E-AVALIAÇÃO (registrarSatisfacao)
        │   ├── notificacao.ts              E-NOTIFICAÇÃO (notificar)
        │   ├── notificacao.repositorio.ts  consultas da caixa de notificações (porta)
        │   ├── status.ts                   Diagrama de Estados – Ocorrência (RC, EA, ED, RS, RU e as transições)
        │   ├── categoria.ts                categorias do protótipo
        │   ├── local.ts                    atributo local (GPS + endereço/bairro) e distância
        │   ├── atores.ts                   quem pode cada caso de uso (Diagrama de Casos de Uso)
        │   ├── erros.ts                    erros de domínio (cada um cita a mensagem do SD)
        │   └── ocorrencia.repositorio.ts   contrato de persistência (porta)
        ├── infraestrutura/
        │   ├── prisma-ocorrencia.repositorio.ts   Prisma + consultas de proximidade no PostGIS
        │   ├── prisma-notificacao.repositorio.ts
        │   ├── disco-armazenador-fotos.ts
        │   └── log-notificador.ts
        └── testes/                         repositórios em memória, armazenador e notificador falsos
```

### 4.2 Rastreabilidade: diagrama → código

| UC | Diagrama | Rota (fronteira) | Controle e método | Entidades e métodos |
|---|---|---|---|---|
| UC01 Login | SD01 / VCP01 | `POST /auth/login`, `GET /auth/me` (F-USUÁRIO) | `UsuarioControle.inserirDadosLogin` (1.1) | `E-USUÁRIO.garantirAcessoAo` (1.1.2 acesso / 1.1.3 acessoNegado) |
| UC03 Remover usuário | SD03 / VCP03 | `GET /usuarios` (buscarUsuario, lista do administrador) e `DELETE /usuarios/:id?confirmacao=true` (F-USUÁRIO) | `UsuarioControle.buscarUsuarios` e `UsuarioControle.deletarUsuario` (1.1 → 1.1.1 solicitarDelete → 1.1.1.1 confirmarDelete) | `E-USUÁRIO.removerUsuario` (1.1.1.1.1): **desativa** a conta |
| UC02 Cadastrar gestor | SD02 / VCP02 | `POST /gestores` (F-ADMINISTRADOR) | `AdministradorControle.processaCadastroGestor` (1.1) | `E-USUÁRIO.bloqueiaContaRepetida` (1.1.1.1.1), `E-GESTOR.registrarContaGestor` (1.1.1.1.2.1) |
| UC17 Cadastrar administrador | SD17 / VCP17 | `POST /administradores` e, na tela de cadastro do painel, `POST /auth/cadastro-painel` (F-ADMINISTRADOR) | `AdministradorControle.processaCadastroAdministrador` (1.1) e `processaAutoCadastroPainel` | `E-USUÁRIO.bloqueiaContaRepetida`, `E-ADMINISTRADOR.registrarContaAdministrador` (1.1.1.1.2.1) |
| UC04 Cadastrar cidadão | SD04 / VCP04 | `POST /cidadaos` (F-CIDADÃO) | `CidadaoControle.processarCadastroCidadao` (1.1) | `E-USUÁRIO.bloqueiaContaRepetida`, `E-CIDADÃO.registrarContaCidadao` (1.1.1.1.2.1) |
| UC07 Editar informações | SD07 / VCP07 | `PATCH /cidadaos/me` (F-CIDADÃO) | `CidadaoControle.editarInformacao` (1.1) | `E-USUÁRIO.editarUsuario` (1.1.1), `E-CIDADÃO.editarInformacao(telefone)` (1.1.1.1) |
| UC08 Registrar ocorrência | SD08 / VCP08 | `POST /ocorrencias` (F-OCORRÊNCIA) | `OcorrenciaControle.processaRegistroOcorrencia` (1.1) | `getListaLocalCategoriaDescricaoOcorrencias` (1.1.1.1, repositório), `E-OCORRÊNCIA.bloqueiaOcorrenciaRepetida` (1.1.1.2), `E-OCORRÊNCIA.registrarOcorrencia` (1.1.1.3) |
| UC05 Visualizar ocorrências (cidadão) | SD05 / VCP05 | `GET /ocorrencias/minhas` | `processaVisualizarOcorrenciasCidadao` (1.1) | `visualizarOcorrenciasCidadao` (1.1.1, repositório) + `paraCidadao()` |
| UC09 Acompanhar status | SD09 / VCP09 | `GET /ocorrencias/protocolo/:protocolo` | `acessaAcompanharStatus` (1.1) | `E-OCORRÊNCIA.acompanharStatus` (1.1.1 → ReturnStatus); resposta = 1.1.2 mostrarStatus |
| UC12 Visualizar ocorrências (prefeitura) | SD12 / VCP12 | `GET /ocorrencias?categoria&status&bairro&latitude&longitude&raio` | `processaVisualizarOcorrenciasPrefeitura` (1.1) | `visualizarOcorrenciasPrefeitura` (1.1.1, repositório, filtros da RN07) |
| UC13 Atualizar ocorrência | SD13 / VCP13 | `PATCH /ocorrencias/:id` | `processaAtualizarOcorrencias` (1.1) | `E-OCORRÊNCIA.atualizarOcorrencia(status)` (1.1.1) → `atualizarStatus` (Diagrama de Estados) |
| UC14 Buscar protocolo | SD14 / VCP14 | `GET /ocorrencias/busca?protocolo&categoria` | `processaBuscarProtocolo` (1.1) | `buscarProtocolo(protocolo, categoria)` (1.1.1) |
| UC15 Acessar painel principal | SD15 / VCP15 | `GET /painel` | `processaAcessarPainelPrincipal` (1.1) | `E-OCORRÊNCIA.acessarPainelPrincipal` (1.1.1) |
| UC16 Remover ocorrências | SD16 / VCP16 | `DELETE /ocorrencias/:id?confirmacao=true` | `processaRemoverOcorrencias` (1.1 → 1.1.1 solicitaDelete → 1.1.1.1 confirmarDelete) | `E-OCORRÊNCIA.removerOcorrencia` (1.1.1.1.1): **remoção lógica** |
| UC06 Avaliar resolução | SD06 / VCP06 | `POST /cidadaos/me/ocorrencias/:id/avaliacao` (F-CIDADÃO) | `OcorrenciaControle.avaliarResolucao` (1.1) | `E-OCORRÊNCIA.avaliarResolucao` (1.1.1) → `E-AVALIAÇÃO.registrarSatisfacao` (1.1.1.1) |
| UC10 Receber notificação | SD10 / VCP10 | `POST /ocorrencias/protocolo/:protocolo/notificacoes`; caixa: `GET /notificacoes`, `PATCH /notificacoes/:id/lida` (F-OCORRÊNCIA) | `processaReceberNotificacao(protocolo)` (1.1) | `E-OCORRÊNCIA.definirReceberNotificacao(protocolo)` (1.1.1) → `E-NOTIFICAÇÃO.notificar(protocolo, status)` (1.1.1.1); também a cada mudança do SD13 |
| UC11 Ver mapa das ocorrências | SD11 / VCP11 | `GET /mapa?latitude&longitude&raio&categoria&status` (F-MAPA) | `MapaControle.processaVisualizarMapa(local)` (1.1) | `E-OCORRÊNCIA.acessarMapa(local)` (1.1.1) |

**Decisões de implementação em relação aos diagramas:**

- **Login = e-mail.** O atributo `login` de E-USUÁRIO é o e-mail da conta.
- **Canal no login (SD01).** O cliente informa `canal` (`APP_CIDADAO` ou `PAINEL_PREFEITURA`); a entidade decide se o `tipoUsuario` pode usar esse canal (ADR-08).
- **getListaLoginUsuarios() (SD02/SD04/SD17).** Em vez de carregar todos os logins, o repositório responde se *aquele* login já existe (`existeLogin`); a decisão de bloquear continua na entidade (`bloqueiaContaRepetida`).
- **Remoção lógica (SD03).** `removerUsuario()` marca a conta como inativa: ela não faz mais login, suas sessões abertas caem na hora e o histórico de ocorrências é preservado. O login continua reservado.
- **Confirmação (SD03 1.1.1 / 1.1.1.1).** Sem `?confirmacao=true` a API responde **428** (`CONFIRMACAO_NECESSARIA`), que é o `solicitarDelete`; com a confirmação, executa o `confirmarDelete`.
- **Primeiro administrador (SD17).** No diagrama, um administrador cadastra outro; o primeiro é provisionado pelo seed (`ADMIN_EMAIL`/`ADMIN_PASSWORD` no `.env`).
- **Cadastro pela tela do painel (SD17 sem administrador logado).** `POST /auth/cadastro-painel` recebe o `perfil` escolhido na tela. A regra fica na entidade (`Usuario.garantirAutoCadastroNoCanal` + `PERFIS_COM_AUTOCADASTRO_POR_CANAL`): no painel só o **administrador** se cadastra sozinho; o **cidadão** recebe 403 `CADASTRO_NAO_PERMITIDO_NO_CANAL` com a mensagem para usar o app (o cadastro dele é o SD04), e o **gestor** recebe a mesma recusa, porque quem o cadastra é o administrador (SD02). O administrador precisa do **código de acesso da prefeitura** (`ADMIN_CODIGO_CADASTRO`): sem ele, qualquer pessoa na internet poderia virar administrador. Com o código certo, segue o fluxo do SD17 (`bloqueiaContaRepetida` → `registrarContaAdministrador`) e a resposta já traz o token, como o login (`acesso()`). Sem o código configurado, o autocadastro fica desligado.
- **Cidadão no login do painel (SD01 1.1.3).** `CanalNaoPermitidoErro` agora recebe o perfil: para o cidadão no canal `PAINEL_PREFEITURA`, a mensagem diz para usar o aplicativo; o painel mostra essa mensagem com o link de download do APK.
- **Lista de usuários (SD03, `buscarUsuario()` do VCP03).** Antes de `deletarLoginSenha`, o administrador precisa achar a conta: `GET /usuarios` lista só contas **ativas** (busca por nome/e-mail e filtro por perfil, mais novas primeiro). Só o administrador pode listar.
- **Generalização numa tabela só.** E-CIDADÃO, E-GESTOR e E-ADMINISTRADOR ficam na tabela `usuarios`, diferenciados pela coluna `perfil` (tipoUsuario); `telefone` só é aceito para cidadão.

**Decisões de implementação das ocorrências:**

- **Diagrama de Estados – Ocorrência.** Os códigos do banco são os do diagrama (`RC`, `EA`, `ED`, `RS`, `RU`). A entidade só aceita as setas do diagrama: RC→EA (Analisar queixa), EA→ED (Avaliar [válidas]), EA→RU (Avaliar [inválidas]) e ED→RS (Concluir). RS e RU são finais. Qualquer outra mudança responde **409** `TRANSICAO_STATUS_INVALIDA`.
- **Linha do tempo.** Cada transição fica na tabela `historico_status`, com o gestor que a fez. Essa tabela é a associação E-GESTOR — E-OCORRÊNCIA do diagrama de entidades e o que o cidadão vê no SD09.
- **Protocolo (RN01).** É gerado pelo sistema a partir de um número sequencial, no formato do protótipo: `SOS-2026-00042`. Por isso, no SD08, `protocolo` e `observacaoInterna` **não** são aceitos do cidadão (a API responde 400 se vierem); a observação interna é do gestor, no SD13.
- **Ocorrência repetida (SD08 1.1.1.1/1.1.1.2).** `getListaLocalCategoriaDescricaoOcorrencias()` busca ocorrências **abertas** (RC, EA ou ED) da **mesma categoria** a até **50 m** do local, usando o PostGIS (`ST_DWithin`). A descrição não entra na comparação, porque dois cidadãos descrevem o mesmo buraco com palavras diferentes. A resposta **409** traz o `protocoloExistente`, para o app oferecer o acompanhamento (e, no futuro, a confirmação da RN05).
- **Foto (RN02).** O app envia a foto no próprio JSON, como data URL base64 (JPEG, PNG ou WebP, até 5 MB). A fronteira confere a assinatura do arquivo; a porta `ArmazenadorFotos` grava e devolve o endereço `/fotos/<uuid>.<ext>`, que é o atributo `foto : String`. Hoje a gravação é em disco, num volume Docker; o ADR-10 prevê trocar por S3 sem mudar o controle.
- **Local.** O diagrama tipa `local` como `int`; na implementação ele é latitude/longitude do GPS (RFC_02) mais endereço e bairro opcionais, que permitem os filtros de localização da RN07.
- **Atores.** Cidadão: SD05, SD08, SD09 (só as próprias). Gestor Público: SD12, SD13, SD14, SD15. Administrador: SD16, e também consulta (SD12, SD14, SD15) para localizar o que vai remover. Só o gestor muda status.
- **Remoção lógica (SD16).** A ocorrência fica com `ativa = false` e guarda quem a removeu (associação E-ADMINISTRADOR — E-OCORRÊNCIA); some de todas as consultas, mas o registro é preservado.

**Decisões de implementação da avaliação, das notificações e do mapa:**

- **Avaliação (SD06).** No diagrama, o Cidadão fala com **F-CIDADÃO**, que chama o **C-OCORRÊNCIA**; por isso a rota fica em `/cidadaos/me/...` e a fronteira do cidadão recebe também o controle de ocorrência. O corpo é a pergunta do Design Sprint, "O problema foi realmente resolvido?" (`satisfacao: true/false`), mais um `comentario` opcional de até 500 caracteres: são os atributos de E-AVALIAÇÃO.
- **Regras da avaliação.** Só se avalia uma ocorrência **Resolvida** (RN04: 409 `AVALIACAO_NAO_PERMITIDA`). Só avalia quem a registrou (para os demais, 404). Cada ocorrência tem **uma** avaliação (409 `OCORRENCIA_JA_AVALIADA`), garantida também por índice único no banco. As respostas para o cidadão trazem `podeSerAvaliada` e `avaliacao`, para o app saber quando mostrar o botão.
- **Notificações (SD10).** `definirReceberNotificacao(protocolo)` inscreve o usuário na ocorrência (tabela `inscricoes_notificacao`) e gera a primeira E-NOTIFICAÇÃO com o status atual. Quem registra a ocorrência já entra inscrito (RFA_05). Qualquer cidadão com o protocolo pode se inscrever: é o caminho natural quando o SD08 bloqueia uma ocorrência repetida e devolve o `protocoloExistente`. Quem está inscrito também acompanha o status no SD09.
- **Quando se notifica.** Toda mudança de status do SD13 gera uma E-NOTIFICAÇÃO (`mensagem`, `idOcorrencia`) para cada inscrito, gravada **na mesma transação** da mudança. Só mudar a observação interna não notifica ninguém.
- **Entrega por push.** Depois de gravar, o C-OCORRÊNCIA entrega pela porta `Notificador`. Hoje a implementação é o `LogNotificador` (só registra no log); o FCM do ADR-11 entra como outra implementação, sem mexer em controle ou entidade. Se o push falhar, a operação não é desfeita: o app sempre encontra as notificações em `GET /notificacoes`.
- **Mapa (SD11).** O `local` do diagrama é o centro e o raio da área visível (até 20 km; sem coordenadas, o centro de Manaus com 3 km). A busca usa o mesmo `ST_DWithin` do PostGIS. Por padrão o mapa mostra RC, EA, ED e RS; as recusadas (RU) só aparecem se pedidas pelo filtro `status`. Os marcadores não levam quem registrou nem a observação interna (RN06), e são no máximo 100 por consulta.
- **Atores da fase.** SD06 e SD10: Cidadão. SD11: "Usuário do app", que no app é o Cidadão; gestores e administradores usam a lista filtrada do SD12.

### 4.3 Erros atravessando as camadas

A entidade lança `CanalNaoPermitidoErro`, o controle não captura e a fronteira (`tratarErroHttp`) converte em HTTP:

```json
HTTP 403
{ "statusCode": 403, "codigo": "CANAL_NAO_PERMITIDO",
  "message": "Esta conta não é de cidadão. Acesse pelo painel da prefeitura." }
```

O app usa o `codigo` e a `message` sem precisar conhecer a regra.

---

## 5. BCE no app Android (Kotlin + Jetpack Compose)

### 5.1 Estrutura de pastas

O app usa os mesmos nomes dos diagramas que a API: as telas são as fronteiras (F-*) dos VCPs, e os controles (C-*) coordenam cada caso de uso do ator Cidadão.

```
android/app/src/main/java/br/com/sosmanaus/app/
├── MainActivity.kt                  ponto de entrada Android (aplica o tema e abre a navegação)
├── SosManausApplication.kt          AppContainer: liga portas às implementações
├── fronteira/
│   ├── ui/
│   │   ├── NavegacaoSosManaus.kt    Deslogado → Login/Criar conta; Logado → app principal
│   │   ├── login/LoginScreen.kt     F-USUÁRIO   → SD01 Login
│   │   ├── cadastro/CadastroScreen.kt F-CIDADÃO → SD04 Cadastrar cidadão
│   │   ├── principal/AppPrincipal.kt barra inferior: Início, Mapa, Registrar, Solicitações, Perfil
│   │   ├── inicio/InicioScreen.kt   Tela Inicial: sininho (SD10), mapa pequeno (SD11) e solicitações recentes (SD05)
│   │   ├── registrar/RegistrarScreen.kt      F-OCORRÊNCIA → SD08 (foto, categoria, descrição, GPS + mapa)
│   │   ├── registrar/OcorrenciaEnviadaScreen.kt fim do SD08: protocolo e status Recebido
│   │   ├── solicitacoes/SolicitacoesScreen.kt F-OCORRÊNCIA → SD05 Minhas solicitações
│   │   ├── solicitacoes/DetalheScreen.kt     F-OCORRÊNCIA → SD09 linha do tempo + F-CIDADÃO → SD06 avaliação
│   │   ├── mapa/MapaScreen.kt                F-MAPA       → SD11 (filtro, legenda, "Também vejo esse problema")
│   │   ├── notificacoes/NotificacoesScreen.kt F-OCORRÊNCIA → SD10 caixa de notificações
│   │   ├── perfil/PerfilScreen.kt   dados do cidadão e sair
│   │   ├── perfil/EditarPerfilScreen.kt      F-CIDADÃO    → SD07 Editar informações
│   │   ├── componentes/             campos, botões, cartão de ocorrência, selo de status, ícones
│   │   └── tema/Tema.kt             cores do protótipo
│   ├── api/
│   │   ├── SosManausApi.kt          contrato HTTP (Retrofit) + DTOs JSON (ver Swagger da API)
│   │   ├── ClienteHttp.kt           OkHttp/Retrofit: anexa o token e detecta sessão expirada (401)
│   │   ├── ChamadaApi.kt            traduz erros HTTP em FalhaApi (com o `codigo` da API)
│   │   ├── AutenticacaoApiGateway.kt  porta de autenticação (SD01)
│   │   ├── CidadaoApiGateway.kt     porta do C-CIDADÃO (SD04)
│   │   ├── OcorrenciaApiGateway.kt  porta do C-OCORRÊNCIA (SD05, SD06, SD08, SD09, SD10)
│   │   └── MapaApiGateway.kt        porta do C-MAPA (SD11)
│   ├── aparelho/
│   │   ├── LocalizacaoAndroid.kt    porta do GPS (LocationManager + Geocoder, sem Play Services)
│   │   └── ProcessadorFotoAndroid.kt porta da foto: gira pelo EXIF, reduz e comprime em JPEG
│   ├── mapa/MapaOsm.kt              mapa OpenStreetMap (osmdroid) dentro do Compose
│   └── armazenamento/
│       └── ArmazenamentoSessaoDataStore.kt  implementa a porta; guarda o token
├── controle/
│   ├── SessaoControle.kt            C-USUÁRIO no app: entrar (SD01), restaurar, sair, expirar
│   ├── LoginControle.kt             estado da tela de login (ViewModel)
│   ├── CidadaoControle.kt           C-CIDADÃO: processarCadastroCidadao (SD04), editarInformacao (SD07)
│   ├── CadastroControle.kt          estado da tela de cadastro (ViewModel)
│   ├── OcorrenciaControle.kt        C-OCORRÊNCIA: processaRegistroOcorrencia (SD08),
│   │                                processaVisualizarOcorrenciasCidadao (SD05), acessaAcompanharStatus (SD09),
│   │                                avaliarResolucao (SD06), processaReceberNotificacao (SD10)
│   ├── MapaControle.kt              C-MAPA: processaVisualizarMapa(local) (SD11)
│   ├── RegistrarControle.kt, SolicitacoesControle.kt, DetalheControle.kt,
│   │   MapaTelaControle.kt, NotificacoesControle.kt, EditarPerfilControle.kt   estado das telas (ViewModels)
│   └── portas/
│       ├── AutenticacaoGateway.kt, ArmazenamentoSessao.kt
│       ├── CidadaoGateway.kt        o que o C-CIDADÃO precisa da API
│       ├── OcorrenciaGateway.kt     o que o C-OCORRÊNCIA precisa da API
│       ├── MapaGateway.kt           o que o C-MAPA precisa da API
│       ├── LocalizacaoGateway.kt, ProcessadorFoto.kt   o que a tela Registrar precisa do aparelho
│       └── FalhaApi.kt              falha de API já sem HTTP (tipo + codigo)
└── entidade/
    ├── Usuario.kt                   E-USUÁRIO + Perfil (tipoUsuario) + telefone de E-CIDADÃO
    ├── NovoCidadao.kt               E-CIDADÃO no cadastro: regras de nome, e-mail, senha e telefone
    ├── Ocorrencia.kt                E-OCORRÊNCIA (visão do cidadão) + E-AVALIAÇÃO
    ├── NovaOcorrencia.kt            E-OCORRÊNCIA no registro: RN02 (foto, local, categoria, descrição)
    ├── Acompanhamento.kt            SD09 ReturnStatus + linha do tempo
    ├── NovaAvaliacao.kt             E-AVALIAÇÃO no envio (SD06, RN04)
    ├── Notificacao.kt               E-NOTIFICAÇÃO (SD10)
    ├── MarcadorOcorrencia.kt        resultado de acessarMapa + AreaMapa (o `local` do SD11)
    ├── EdicaoCidadao.kt             SD07: editarUsuario (nome) + editarInformacao (telefone)
    ├── StatusOcorrencia.kt, Categoria.kt, Local.kt
    ├── Credenciais.kt               e-mail/senha + regras de validação e normalização
    └── EstadoSessao.kt              Carregando | Deslogado | Logado(usuario)
```

**Rastreabilidade no app (diagrama → código):**

| UC | Diagrama | Fronteira (tela) | Controle | Entidade | Rota da API |
|---|---|---|---|---|---|
| UC01 Login | SD01 / VCP01 | `LoginScreen` | `LoginControle` → `SessaoControle.entrar` | `Credenciais`, `Usuario` | `POST /auth/login`, `GET /auth/me` |
| UC04 Cadastrar cidadão | SD04 / VCP04 | `CadastroScreen` (aba "Criar conta") | `CadastroControle` → `CidadaoControle.processarCadastroCidadao` | `NovoCidadao` (E-CIDADÃO) | `POST /cidadaos` |
| UC08 Registrar ocorrência | SD08 / VCP08 | `RegistrarScreen` → `OcorrenciaEnviadaScreen` | `RegistrarControle` → `OcorrenciaControle.processaRegistroOcorrencia` | `NovaOcorrencia` (RN02), `Ocorrencia` | `POST /ocorrencias` |
| UC05 Visualizar ocorrências | SD05 / VCP05 | `SolicitacoesScreen` (e recentes no Início) | `SolicitacoesControle` → `OcorrenciaControle.processaVisualizarOcorrenciasCidadao` | `Ocorrencia` | `GET /ocorrencias/minhas` |
| UC09 Acompanhar status | SD09 / VCP09 | `DetalheScreen` | `DetalheControle` → `OcorrenciaControle.acessaAcompanharStatus` | `Acompanhamento.linhaDoTempo()` | `GET /ocorrencias/protocolo/{protocolo}` |
| UC06 Avaliar resolução | SD06 / VCP06 | `DetalheScreen` ("O problema foi realmente resolvido?") | `DetalheControle` → `OcorrenciaControle.avaliarResolucao` | `NovaAvaliacao` (RN04), `Avaliacao` | `POST /cidadaos/me/ocorrencias/{id}/avaliacao` |
| UC07 Editar informações | SD07 / VCP07 | `EditarPerfilScreen` (Perfil → Editar) | `EditarPerfilControle` → `CidadaoControle.editarInformacao` | `EdicaoCidadao` | `PATCH /cidadaos/me` |
| UC10 Receber notificação | SD10 / VCP10 | `NotificacoesScreen` + sininho do Início; "Também vejo esse problema" (Mapa) e "Acompanhar este problema" (duplicada do SD08) | `NotificacoesControle`, `MapaTelaControle`, `RegistrarControle` → `OcorrenciaControle.processaReceberNotificacao` | `Notificacao` (E-NOTIFICAÇÃO) | `POST /ocorrencias/protocolo/{protocolo}/notificacoes`, `GET /notificacoes`, `PATCH /notificacoes/{id}/lida` |
| UC11 Ver mapa das ocorrências | SD11 / VCP11 | `MapaScreen` + mapa pequeno do Início | `MapaTelaControle` → `MapaControle.processaVisualizarMapa(local)` | `MarcadorOcorrencia`, `AreaMapa` | `GET /mapa` |

Com isso o app cobre **todos os casos de uso do ator Cidadão** do Diagrama de Casos de Uso (UC01, UC04, UC05, UC06, UC07, UC08, UC09, UC10, UC11). Os do Gestor Público e do Administrador ficam no painel web.

**Decisões do app:**

- **Token em toda chamada.** O `ClienteHttp` pede o token ao `SessaoControle` e o anexa como `Authorization: Bearer`. Se uma rota autenticada responder **401** (token vencido ou conta removida no SD03), a sessão é encerrada e o login mostra "Sua sessão expirou".
- **Erros com `codigo`.** A API devolve o código do erro de domínio (por exemplo `EMAIL_JA_CADASTRADO`); a fronteira o entrega ao controle dentro de `FalhaApi`, e o controle decide sem depender do texto da mensagem. No cadastro, o login repetido (SD04 `bloqueiaContaRepetida()`) vira erro no campo de e-mail.
- **Mesmas regras da API.** Senha com pelo menos 6 caracteres e telefone com 10 a 13 dígitos são conferidos no app (entidade) e de novo na API.
- **Cadastro já entra no app.** Depois do 201 do SD04, o controle faz o SD01 com o mesmo e-mail e senha.
- **Foto (SD08).** Câmera (FileProvider, sem pedir a permissão CAMERA) ou galeria (Photo Picker, sem permissão de armazenamento). A porta `ProcessadorFoto` gira a imagem pelo EXIF, reduz o lado maior para 1600 px e comprime em JPEG 80%: uma foto de 12 MP vira ~300–600 KB, longe do limite de 5 MB da API. O envio é a data URL base64 que a API espera.
- **Localização (SD08 / RFC_02).** A porta `LocalizacaoGateway` usa o `LocationManager` do Android, sem Google Play Services, e o `Geocoder` para endereço e bairro aproximados (opcionais na API). Sem permissão ou sem GPS, o cidadão marca o ponto tocando no mapa, que abre no centro de Manaus.
- **Mapa.** OpenStreetMap via osmdroid: gratuito e sem chave de API. O cache do mapa fica na pasta privada do app.
- **Ocorrência repetida → acompanhar (SD08 → SD10).** O 409 `OCORRENCIA_DUPLICADA` do SD08 abre um aviso com o `protocoloExistente` e o botão "Acompanhar este problema", que faz o `solicitarReceberNotificacao(protocolo)` e abre o acompanhamento. Assim o cidadão não registra de novo e ainda recebe as atualizações.
- **Mapa por área visível (SD11).** O `local` do SD11 é o centro e o raio da parte do mapa que o cidadão está vendo (até 20 km). O mapa avisa a área 600 ms depois que o gesto para; o controle só busca de novo quando a área mudou de verdade, e cada busca nova cancela a anterior. Os alfinetes têm a cor do status (a mesma do selo) e a legenda fica no canto.
- **"Também vejo esse problema" (protótipo) = SD10.** No alfinete de uma ocorrência de outro cidadão, o botão faz `solicitarReceberNotificacao(protocolo)`: ele passa a receber as atualizações e a ver a linha do tempo, sem duplicar o registro. A API não conta "quantas pessoas também viram", por isso o app não mostra esse número.
- **Notificações sem push (SD10).** O servidor ainda não envia push (o FCM é o ADR-11), então o app busca a caixa toda vez que o Início aparece e ao puxar a lista para baixo. O sininho mostra quantas não foram lidas; abrir marca como lida. Quando o FCM existir, só a forma de chegar muda: as telas e o C-OCORRÊNCIA ficam iguais.
- **Detalhes de quem acompanha.** Uma notificação de ocorrência de outro cidadão abre os Detalhes pelo protocolo: o app mostra só protocolo, status e linha do tempo (é o que o SD09 libera para quem acompanha), sem foto nem descrição.
- **Avaliação (SD06 / RN04).** O cartão "O problema foi realmente resolvido?" só aparece quando a API diz `podeSerAvaliada` (Resolvida e sem avaliação). Depois do envio, vira "Sua avaliação" com a resposta e o comentário.
- **Editar informações (SD07).** Nome e telefone; o e-mail é o login e não muda. Telefone vazio vai como `null` explícito, que é como a API apaga o telefone. Sem mudança, a API nem é chamada. Depois de salvar, a sessão passa a mostrar os dados novos (Perfil e saudação do Início).
- **Uma lista para todas as telas.** O C-OCORRÊNCIA guarda "minhas ocorrências": Início, Solicitações e Detalhes mostram os mesmos dados, e a ocorrência recém-registrada entra no topo sem recarregar. Ao trocar de conta, a lista é descartada.

### 5.2 Classe por classe

| Classe | Camada | Responsabilidade | Não pode... |
|---|---|---|---|
| `LoginScreen`, `CadastroScreen` | Fronteira (UI) | Desenhar o card do protótipo e repassar eventos (digitar, Entrar, Criar conta) | ...validar, chamar a API ou guardar token |
| `NavegacaoSosManaus`, `AppPrincipal` | Fronteira (UI) | Observar `SessaoControle.estado`, alternar Login/Criar conta e montar a barra inferior | ...decidir se a sessão é válida |
| `CidadaoApiGateway` | Fronteira (sistema externo) | Converter `NovoCidadao` → JSON e HTTP → `FalhaApi` (via `chamarApi`) | ...ter regra de negócio |
| `AutenticacaoApiGateway` | Fronteira (sistema externo) | Converter `Credenciais` → `LoginRequest`, JSON → `Usuario` e HTTP 401/403/429/IOException → `FalhaAutenticacao` | ...ter regra de negócio |
| `ArmazenamentoSessaoDataStore` | Fronteira (aparelho) | Ler, gravar e apagar o token no DataStore | — |
| `LoginControle` | Controle | Manter o `LoginUiState`, validar com `Credenciais.validar()` e pedir login ao `SessaoControle` | ...importar Compose, Retrofit ou DataStore |
| `SessaoControle` | Controle | Fluxo de sessão: autentica pela porta, salva o token, publica `EstadoSessao`, restaura (apaga token vencido, mantém se for só falta de internet), sai e expira a sessão no 401 | ...saber que existe HTTP |
| `CidadaoControle` (C-CIDADÃO) | Controle | SD04: valida com `NovoCidadao`, cadastra pela porta, traduz `EMAIL_JA_CADASTRADO` em erro de campo e abre a sessão | ...importar Compose ou Retrofit |
| `CadastroControle` | Controle | Manter o `CadastroUiState` da tela de cadastro | ...ter regra de negócio |
| `AutenticacaoGateway`, `ArmazenamentoSessao` | Controle (portas) | Contratos que a fronteira implementa | — |
| `Credenciais` | Entidade | Regras: e-mail obrigatório e válido, senha ≥ 6, normalização | ...depender do Android |
| `NovoCidadao` (E-CIDADÃO) | Entidade | Regras do cadastro: nome, e-mail, senha (≥ 6), confirmação e telefone com DDD | ...depender do Android |
| `Usuario`, `Perfil`, `EstadoSessao` | Entidade | Dados do domínio | ...depender do Android |

> `LoginControle` estende `ViewModel` apenas para sobreviver à rotação da tela. Ele não importa nada de Compose.
> **Entidade e controle são Kotlin puro** e por isso são testados com JUnit comum, sem emulador.

---

## 6. O caso de uso "Fazer login" atravessando as camadas

### 6.1 Diagrama de robustez

```mermaid
flowchart LR
    Cidadao(("👤 Cidadão"))
    subgraph APP["App Android"]
        TL["⊢ LoginScreen"]
        CL(("⟳ LoginControle"))
        CS(("⟳ SessaoControle"))
        EC["◯ Credenciais"]
        GW["⊢ AutenticacaoApiGateway"]
        AR["⊢ ArmazenamentoSessaoDataStore"]
    end
    subgraph API["API Express"]
        CT["⊢ rotasAutenticacao"]
        CA(("⟳ AutenticacaoControle"))
        EU["◯ Usuario"]
        RP["◯ UsuarioRepositorio"]
    end
    DB[("PostGIS")]

    Cidadao --> TL --> CL
    CL --> EC
    CL --> CS
    CS --> GW
    CS --> AR
    GW -- "POST /auth/login" --> CT --> CA
    CA --> RP --> DB
    CA --> EU
```

### 6.2 Diagrama de sequência

```mermaid
sequenceDiagram
    autonumber
    actor C as Cidadão
    box App Android
    participant T as LoginScreen<br/>«fronteira»
    participant LC as LoginControle<br/>«controle»
    participant CR as Credenciais<br/>«entidade»
    participant SC as SessaoControle<br/>«controle»
    participant GW as AutenticacaoApiGateway<br/>«fronteira»
    end
    box API
    participant AC as rotasAutenticacao<br/>«fronteira»
    participant AU as AutenticacaoControle<br/>«controle»
    participant U as Usuario<br/>«entidade»
    participant R as PrismaUsuarioRepositorio<br/>«infra»
    end
    participant DB as PostGIS

    C->>T: digita e-mail/senha e toca "Entrar"
    T->>LC: entrar()
    LC->>CR: validar()
    CR-->>LC: sem erros
    LC->>SC: entrar(credenciais)
    SC->>GW: autenticar(credenciais.normalizadas())
    GW->>AC: POST /auth/login {email, senha, canal: APP_CIDADAO}
    AC->>AC: Valida formato (400 se inválido)
    AC->>AU: executar(comando)
    AU->>R: buscarPorEmail(email)
    R->>DB: SELECT ... WHERE email = ?
    DB-->>R: linha
    R-->>AU: Usuario
    AU->>AU: CifradorSenha.comparar(senha, hash)
    AU->>U: garantirAcessoAo(APP_CIDADAO)
    U-->>AU: ok (ou CanalNaoPermitidoErro → 403)
    AU-->>AC: {accessToken, usuario}
    AC-->>GW: 200 OK
    GW-->>SC: SessaoAutenticada
    SC->>SC: salva token (ArmazenamentoSessao) e estado = Logado
    SC-->>LC: Sucesso
    T-->>C: navega para a tela inicial
```

### 6.3 Fluxos alternativos

| Situação | Onde é detectada | Resultado para o cidadão |
|---|---|---|
| Campo vazio, e-mail malformado, senha < 6 | Entidade `Credenciais` (app) | Erro abaixo do campo, sem chamar a API |
| Mesmo caso, mas vindo de um cliente que pulou a validação | Rota Express (fronteira da API) | HTTP 400 |
| E-mail inexistente ou senha errada | `AutenticacaoControle` | 401 "E-mail ou senha incorretos." (mesma mensagem nos dois casos) |
| Conta de gestor no app | Entidade `Usuario.garantirAcessoAo` | 403 "Esta conta não é de cidadão..." |
| Conta desativada | Entidade `Usuario.garantirAcessoAo` | 403 "Esta conta está desativada." |
| Mais de 5 tentativas por minuto | `limitarRequisicoes` (fronteira da API) | 429, e o app mostra "Muitas tentativas..." |
| Sem internet ou API fora do ar | `AutenticacaoApiGateway` (IOException) | "Não foi possível conectar ao servidor..." |
| Token vencido ao reabrir o app | `SessaoControle.restaurar` | Token apagado e tela de login |

---

## 7. Testes por camada

A separação em camadas é o que permite testar cada parte isolada:

| Camada | API (Jest) | App (JUnit) | O que é substituído |
|---|---|---|---|
| Entidade | `usuario.spec.ts` (E-USUÁRIO e especializações), `ocorrencia.spec.ts` (E-OCORRÊNCIA e todas as setas do Diagrama de Estados), `fase4.spec.ts` (E-AVALIAÇÃO, E-NOTIFICAÇÃO, acessarMapa) | `CredenciaisTest.kt`, `NovoCidadaoTest.kt`, `OcorrenciaTest.kt`, `Fase3EntidadeTest.kt` | Nada: regras puras |
| Controle | `usuario.controle.spec.ts`, `administrador.controle.spec.ts`, `cidadao.controle.spec.ts`, `ocorrencia.controle.spec.ts` (um bloco por SD), `fase4.controle.spec.ts` (SD06, SD10, SD11) | `SessaoControleTest.kt`, `LoginControleTest.kt`, `CidadaoControleTest.kt`, `CadastroControleTest.kt`, `OcorrenciaControleTest.kt`, `TelasOcorrenciaControleTest.kt`, `Fase3ControleTest.kt` (SD06, SD07, SD10, SD11) | Portas trocadas por implementações falsas em memória |
| Fronteira | `usuarios.http.spec.ts`, `ocorrencias.http.spec.ts`, `fase4.http.spec.ts` (Supertest, HTTP real) | — (testes de UI ficam para depois) | Só o banco (repositório em memória) |

Comandos: `npm test` em `backend/`; `gradlew test` em `android/`. O build do container `mobile` também roda os testes JUnit e **falha se algum teste quebrar**.

---

## 8. Como criar um novo caso de uso seguindo o padrão

Exemplo: **UC08 – Registrar ocorrência**.

**API**: criar `modulos/ocorrencias/` com:

1. `entidade/ocorrencia.ts` com as regras (categoria válida, foto obrigatória, protocolo) e `ocorrencia.repositorio.ts` (porta).
2. `controle/registrar-ocorrencia.controle.ts`, com novas portas se precisar (por exemplo, `ArmazenadorFotos` para o S3).
3. `fronteira/ocorrencias.controller.ts` com a rota Express e a validação da entrada.
4. `infraestrutura/prisma-ocorrencia.repositorio.ts` (com SQL PostGIS para a localização) e `s3-armazenador-fotos.ts`.
5. Registrar a rota e ligar as portas às implementações em `configurar-app.ts`.

**App**: `entidade/Ocorrencia.kt` → `controle/RegistrarOcorrenciaControle.kt` + porta `OcorrenciaGateway` → `fronteira/ui/registrar/RegistrarScreen.kt` + `fronteira/api/OcorrenciaApiGateway.kt` → ligação no `AppContainer`.

Se uma classe não se encaixa claramente em fronteira, controle ou entidade, é sinal de que ela está fazendo coisas demais.

---

## 9. BCE no painel web (React)

O painel (`frontend/`) segue as mesmas três camadas. Ele não instala biblioteca nova: navegação por `#/rota`, ícones em SVG próprios e CSS com as cores do app (`fronteira/estilos.css` usa a paleta de `Tema.kt`).

```
frontend/src/
├── entidade/            E-USUÁRIO e E-OCORRÊNCIA do lado do painel
│   ├── Usuario.ts       Perfil, podeUsarPainel (SD01), validarCredenciais, validarNovaConta (SD02/SD17)
│   ├── Ocorrencia.ts    Categoria, StatusOcorrencia (Diagrama de Estados), cores, pareceProtocolo (SD14)
│   └── datas.ts, StatusApi.ts
├── controle/            um hook por caso de uso (equivalem aos C-* e aos ViewModels do app)
│   ├── SessaoControle.tsx      SD01: guarda o token, restaura com GET /auth/me, sai no 401
│   ├── useLoginControle.ts     SD01: 1.1 inserirDadosLogin → 1.1.2 acesso / 1.1.3 acessoNegado (cidadão → "use o app")
│   ├── useCadastroControle.ts  cadastro do painel: cidadão e gestor recusados; administrador = SD17 + código
│   ├── useUsuariosControle.ts  SD03: buscarUsuario → solicitarDelete → confirmarDelete → mensagemDelete
│   ├── useNovaContaControle.ts SD02 (POST /gestores) e SD17 (POST /administradores)
│   ├── useLocalizarOcorrencias.ts SD12 (filtros da RN07) e SD14 (protocolo): usado pelo gestor e pelo administrador
│   ├── useOcorrenciasControle.ts  administrador: localizar + SD16 solicitaDelete → confirmarDelete
│   ├── usePainelPrincipalControle.ts SD15: GET /painel + as 100 mais recentes para o mapa
│   └── useDetalheOcorrenciaControle.ts abre pelo protocolo (SD14) e faz o SD13 (PATCH /ocorrencias/:id)
└── fronteira/
    ├── api/ClienteApi.ts       FRONTEIRA com a API: único arquivo que conhece URL, cabeçalho e JSON
    ├── App.tsx                 decide a tela pela sessão: login/cadastro, administrador ou gestor
    ├── autenticacao/           LoginTela, CadastroTela, UseOAplicativo (recusa do cidadão), LayoutAcesso
    ├── administrador/          PainelAdministrador, UsuariosTela, NovaContaModal, OcorrenciasTela
    ├── gestor/                 PainelGestor, PainelPrincipalTela (SD15), ListaOcorrenciasTela (SD12/SD14),
    │                           DetalheOcorrenciaTela (SD13)
    ├── mapa/MapaOsm.tsx        mapa OpenStreetMap feito no painel (tiles + projeção Web Mercator, sem biblioteca)
    └── componentes/            Botao, Campo, Modal, Toast, selos, ícones, casca com menu lateral
```

**Rastreabilidade no painel:**

| UC | Diagrama | Tela (fronteira) | Controle | Rota da API |
|---|---|---|---|---|
| UC01 Login | SD01 | `LoginTela` | `useLoginControle`, `SessaoControle` | `POST /auth/login` (canal `PAINEL_PREFEITURA`), `GET /auth/me` |
| — Recusa do cidadão | SD01 1.1.3 / UC04 é do app | `UseOAplicativo` (no login e no cadastro) | `useLoginControle` (`CANAL_NAO_PERMITIDO`), `useCadastroControle` | `POST /auth/login`, `POST /auth/cadastro-painel` |
| UC17 Cadastrar administrador | SD17 | `CadastroTela` (autocadastro) e `NovaContaModal` (pelo administrador) | `useCadastroControle`, `useNovaContaControle` | `POST /auth/cadastro-painel`, `POST /administradores` |
| UC02 Cadastrar gestor | SD02 | `NovaContaModal` ("Novo gestor") | `useNovaContaControle` | `POST /gestores` |
| UC03 Remover usuário | SD03 | `UsuariosTela` + janela de confirmação | `useUsuariosControle` | `GET /usuarios`, `DELETE /usuarios/:id?confirmacao=true` |
| UC15 Acessar painel principal | SD15 | `PainelPrincipalTela` (totais, mapa, recentes, por categoria) | `usePainelPrincipalControle` | `GET /painel` (+ `GET /ocorrencias?limite=100` para o mapa) |
| UC12 Visualizar ocorrências Prefeitura | SD12 | `ListaOcorrenciasTela` (tabela + filtros) | `useLocalizarOcorrencias` | `GET /ocorrencias?categoria&status&bairro` |
| UC14 Buscar protocolo | SD14 | busca da `ListaOcorrenciasTela`; abertura dos detalhes | `useLocalizarOcorrencias`, `useDetalheOcorrenciaControle` | `GET /ocorrencias/busca?protocolo` |
| UC13 Atualizar ocorrência | SD13 (extend do UC12) | `DetalheOcorrenciaTela` ("Atualizar ocorrência") | `useDetalheOcorrenciaControle` | `PATCH /ocorrencias/:id` |
| UC16 Remover ocorrências | SD16 (+ SD12/SD14 para localizar) | `OcorrenciasTela` + janela de confirmação | `useOcorrenciasControle` | `GET /ocorrencias`, `GET /ocorrencias/busca`, `DELETE /ocorrencias/:id?confirmacao=true` |

**Decisões do painel:**

- **Para onde cada perfil vai.** Depois do `acesso()`, o `App` olha o `perfil`: administrador → painel do administrador; gestor → painel do gestor. O cidadão nunca fica logado no painel: a API recusa e a tela mostra "Cidadão, use o aplicativo", com o link do APK (`VITE_APP_URL`, padrão `http://localhost:8081`).
- **Cadastro em dois passos.** Primeiro a pessoa diz quem é. "Sou cidadão" mostra a recusa na hora, sem pedir dados à toa; "Sou gestor público" explica que a conta é criada pelo administrador; "Sou administrador" abre o formulário com o código de acesso.
- **Confirmação antes de remover (SD03 e SD16).** O botão "Remover" só abre a janela (`solicitarDelete`); a chamada com `?confirmacao=true` é feita no botão vermelho (`confirmarDelete`), e o aviso verde é a `mensagemDelete()`. O administrador não consegue remover a própria conta (o botão fica desativado e a API também recusa).
- **Status pelo Diagrama de Estados (SD13).** A tela de detalhes não oferece uma lista livre de status: mostra só as setas que saem do status atual, com o nome do diagrama (RC→EA "Analisar queixa", EA→ED "Informações válidas", EA→RU "Informações inválidas", ED→RS "Concluir"). RS e RU são finais e a tela avisa isso. A API confere a mesma regra (409 `TRANSICAO_STATUS_INVALIDA`); se isso acontecer (outro gestor mudou antes), a tela recarrega a ocorrência.
- **"Setor responsável" do protótipo = observação interna.** O protótipo pedia um campo "Setor responsável"; o Diagrama de Classes de Entidades tem o atributo `observacaoInterna` de E-OCORRÊNCIA, que só a prefeitura vê (RN06). O painel usa esse campo para o setor, equipe e prazo, sem criar um atributo fora do diagrama.
- **Mapa do painel.** O gestor não é o ator do SD11 na API (é o Cidadão), então o mapa do painel principal usa as ocorrências da lista do SD12 (as 100 mais recentes). O mapa é OpenStreetMap, como no app, desenhado pelo próprio painel para não depender de biblioteca.
- **Detalhes pelo endereço.** Cada ocorrência abre em `#/ocorrencias/<protocolo>`: dá para recarregar a página ou mandar o link para outro gestor. A tela carrega pelo SD14 (busca por protocolo).
- **Sessão.** O token fica no `localStorage` para sobreviver ao F5. Qualquer 401 (token vencido ou conta removida no SD03) fecha a sessão e volta ao login com aviso.
