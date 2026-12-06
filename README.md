# SOS Manaus

Plataforma para cidadãos de Manaus registrarem problemas urbanos com foto e localização, e para gestores públicos acompanharem e resolverem essas ocorrências.

**Etapa atual:** projeto completo. O app Android cobre todos os casos de uso do Cidadão, e o painel web cobre os do Gestor Público e do Administrador, com login e cadastro que recusam o cidadão. A API cobre os 17 casos de uso dos diagramas em `docs/Diagramas`: usuários (UC01, UC02, UC03, UC04, UC07, UC17), ocorrências (UC05, UC08, UC09, UC12, UC13, UC14, UC15, UC16), avaliação (UC06), notificações (UC10) e mapa (UC11). O backend usa Express, Prisma e PostgreSQL/PostGIS, organizado em Fronteira → Controle → Entidade (F-USUÁRIO, F-ADMINISTRADOR, F-CIDADÃO, F-OCORRÊNCIA, F-MAPA e seus controles). A rastreabilidade diagrama → código está na seção 4.2 do `docs/ARQUITETURA.md`.

| Documento | Conteúdo |
|---|---|
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Camadas, containers, redes, padrão BCE na API e no app, diagramas de robustez e de sequência |
| [`docs/AVALIACAO-DECISOES.md`](docs/AVALIACAO-DECISOES.md) | 11 ADRs, matrizes de decisão ponderadas, cenários de qualidade, trade-offs, riscos e atendimento aos RNFs |
| [`docs/openapi.json`](docs/openapi.json) | Especificação OpenAPI 3 (Swagger) de todas as rotas da API, para importar no Postman/Insomnia |

## Stack

| Camada | Container | Tecnologia |
|---|---|---|
| Mobile (cidadão) | `mobile` | Kotlin + Jetpack Compose, testes JUnit |
| Front (prefeitura) | `front` | React + Vite (TypeScript): login, cadastro, painel do gestor e painel do administrador |
| API | `api` | Node.js + Express + JWT, Prisma ORM, documentação **Swagger (OpenAPI 3)**, testes Jest + Supertest |
| Banco | `db` | PostgreSQL + PostGIS |

## Rodar tudo com Docker Compose

Pré-requisito: Docker Desktop.

```powershell
copy .env.example .env      # depois configure JWT_SECRET, ADMIN_PASSWORD, ADMIN_CODIGO_CADASTRO e, se usar celular físico, SOS_API_URL
docker compose up -d --build
docker compose ps           # os 4 serviços devem ficar "healthy"/"running"
```

| Serviço | Endereço |
|---|---|
| API | http://localhost:3000/health |
| Documentação da API (Swagger) | http://localhost:3000/docs |
| Painel da prefeitura | http://localhost:5173 |
| Download do APK | http://localhost:8081 |

> O **primeiro** build do container `mobile` baixa o Android SDK e as dependências do Gradle (alguns GB) e pode levar bastante tempo. Ele também roda os testes JUnit: se algum falhar, o build para.
> Para subir só banco + API + painel: `docker compose up -d --build db api front`.

**Instalar o app:** no emulador, arraste o APK baixado para a janela. No celular físico, defina `SOS_API_URL=http://IP_DO_PC:3000/` no `.env`, rode `docker compose up -d --build mobile` e abra `http://IP_DO_PC:8081` no navegador do celular.

## Desenvolvimento sem Docker

**API**

Use Node.js 22.9 ou superior e uma instância PostgreSQL com PostGIS. Configure `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL` e `ADMIN_PASSWORD` em `backend/.env`.

```powershell
cd backend
copy .env.example .env
npm ci
npm run prisma:generate
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
npm test                    # testes de entidade, controle e fronteira (Supertest)
```

**Painel web:** com a API rodando, `cd frontend`, `npm install` e `npm run dev` (abre em http://localhost:5173). O endereço da API vem de `VITE_API_URL` (padrão `http://localhost:3000`).

**App Android:** abra a pasta `android/` no Android Studio, ajuste `SOS_API_URL` em `android/gradle.properties` se precisar e clique em **Run ▶**. Para os testes, clique com o botão direito em `app/src/test` → **Run Tests**.

## Usuários de teste (seed)

| Perfil | E-mail | Senha | App Android | Painel |
|---|---|---|---|---|
| Cidadão | cidadao@sosmanaus.com | sos12345 | ✅ entra | ❌ 403 |
| Gestor | gestor@sosmanaus.com | sos12345 | ❌ 403 | ✅ entra |

O seed também cria o administrador inicial com `ADMIN_EMAIL` e `ADMIN_PASSWORD` do `.env`; a senha deve ter ao menos 12 caracteres. Esse perfil entra no painel e é o único que pode cadastrar gestores (SD02), cadastrar outros administradores (SD17), remover usuários (SD03) e remover ocorrências (SD16).

## Painel web (http://localhost:5173)

| Quem | Login | Cadastro |
|---|---|---|
| Cidadão | Recusado: aparece "Cidadão, use o aplicativo", com o link para baixar o APK | Ao escolher "Sou cidadão", a tela manda para o app (o cadastro do cidadão é o UC04, no app) |
| Gestor público | Entra no painel do gestor | Não se cadastra sozinho: a conta é criada por um administrador (UC02) |
| Administrador | Entra no painel do administrador | Cria a conta com o **código de acesso da prefeitura** (`ADMIN_CODIGO_CADASTRO` do `.env`) e entra direto no painel |

Painel do gestor (as 3 telas do "Painel do servidor" do protótipo):

- **Painel principal (UC15):** totais (total, recebidas, em análise, em atendimento, resolvidas e recusadas), mapa de Manaus com as ocorrências na cor do status, ocorrências recentes e totais por categoria.
- **Ocorrências (UC12 e UC14):** tabela com protocolo, categoria, bairro, data e status, filtros por categoria, status e bairro, e busca pelo protocolo.
- **Detalhes (UC13):** foto, descrição, endereço, mapa, linha do tempo e avaliação do cidadão. O gestor escolhe só as mudanças permitidas pelo Diagrama de Estados (Analisar queixa; Informações válidas: atender; Informações inválidas: recusar; Concluir) e escreve a observação interna. Quem acompanha a ocorrência no app recebe a notificação.

Painel do administrador:

- **Usuários:** lista com busca e filtro por perfil, **Novo gestor** (UC02), **Novo administrador** (UC17) e **Remover** com confirmação (UC03; a conta é desativada).
- **Ocorrências:** filtros por categoria e status, busca pelo protocolo e **Remover** com confirmação (UC16; remoção lógica).

> Sem `ADMIN_CODIGO_CADASTRO` no `.env`, o autocadastro de administrador fica desligado e a tela avisa isso. Os administradores continuam podendo cadastrar outros pelo painel.

## API

### Documentação Swagger

A API é documentada com **Swagger**, no padrão **OpenAPI 3.0**. Com a API rodando:

| Endereço | O que é |
|---|---|
| http://localhost:3000/docs | **Swagger UI**: lista todas as rotas, com corpo, parâmetros e respostas, e permite testar pelo navegador |
| http://localhost:3000/openapi.json | Especificação OpenAPI em JSON (a mesma de `docs/openapi.json`) |

Cada rota aparece agrupada pela sua **fronteira** (F-USUÁRIO, F-ADMINISTRADOR, F-CIDADÃO, F-OCORRÊNCIA, F-MAPA) e cita o **diagrama de sequência** que implementa (SD01 a SD17), com as mensagens do diagrama na descrição.

**Testar pelo Swagger:**

1. Abra http://localhost:3000/docs.
2. Em **F-USUÁRIO → POST /auth/login**, clique em **Try it out**, use um usuário do seed (o exemplo já vem preenchido com o cidadão) e clique em **Execute**.
3. Copie o `accessToken` da resposta, clique em **Authorize** (cadeado no topo), cole o token e confirme.
4. Agora as rotas protegidas podem ser executadas com esse usuário. Para testar como gestor, faça login com `gestor@sosmanaus.com` e o canal `PAINEL_PREFEITURA` e troque o token em **Authorize**.

Como foi feito:

- A especificação fica no código da API, em `backend/src/compartilhado/fronteira/documentacao/openapi.ts`, e a fronteira técnica `swagger.fronteira.ts` serve `/openapi.json` e `/docs`.
- A página `/docs` carrega o Swagger UI do CDN jsDelivr, então o **navegador** precisa de internet. A API não ganhou nenhuma dependência nova.
- O teste `documentacao.http.spec.ts` compara as rotas registradas no Express com as documentadas: **criar uma rota sem documentá-la (ou documentar uma rota que não existe) quebra o `npm test`**.
- Depois de mudar o `openapi.ts`, rode `npm run docs:openapi` em `backend/` para atualizar o `docs/openapi.json`.

### Rotas

| Método | Rota | Corpo / cabeçalho | Respostas |
|---|---|---|---|
| POST | `/auth/login` | `{ "email", "senha", "canal": "APP_CIDADAO" \| "PAINEL_PREFEITURA" }` | **SD01** · 200 token + usuário · 400 formato · 401 credenciais · 403 canal/conta inativa · 429 tentativas |
| GET | `/auth/me` | `Authorization: Bearer <token>` | **SD01** (sessão) · 200 usuário · 401 sessão inválida |
| GET | `/usuarios?busca&perfil&limite&pagina` | Token de **administrador** | **SD03** (buscarUsuario) · 200 contas ativas · 400 filtro · 403 não é administrador |
| POST | `/auth/cadastro-painel` | `{ "nome", "email", "senha", "perfil", "codigoAcesso" }` (público) | **SD17** pela tela do painel · 201 token + usuário · 403 cidadão/gestor ou código inválido · 409 login já cadastrado · 429 tentativas |
| DELETE | `/usuarios/:id?confirmacao=true` | Token de **administrador** | **SD03** · 200 removido (conta desativada) · 428 falta confirmar · 403 não é administrador · 404 não encontrado · 409 a própria conta |
| POST | `/gestores` | `{ "nome", "email", "senha" }` + token de **administrador** | **SD02** · 201 cadastro realizado · 400 formato · 401 sem sessão · 403 não é administrador · 409 login já cadastrado |
| POST | `/administradores` | `{ "nome", "email", "senha" }` + token de **administrador** | **SD17** · mesmas respostas do `/gestores` |
| POST | `/cidadaos` | `{ "nome", "email", "senha", "telefone?" }` (público) | **SD04** · 201 cadastro realizado · 400 formato · 409 login já cadastrado · 422 telefone inválido |
| PATCH | `/cidadaos/me` | `{ "nome?", "telefone?" }` + token de **cidadão** | **SD07** · 200 dados atualizados · 400 formato · 403 não é cidadão · 422 telefone inválido |
| POST | `/ocorrencias` | `{ "foto": "data:image/jpeg;base64,...", "latitude", "longitude", "endereco?", "bairro?", "categoria", "descricao" }` + token de **cidadão** | **SD08** · 201 com o protocolo · 400 formato/foto · 409 ocorrência repetida (`protocoloExistente`) · 422 descrição/local |
| GET | `/ocorrencias/minhas` | Token de **cidadão** | **SD05** · 200 lista do cidadão |
| GET | `/ocorrencias/protocolo/:protocolo` | Token (cidadão: só as próprias) | **SD09** · 200 status + linha do tempo · 404 não encontrada |
| GET | `/ocorrencias?categoria&status&bairro&latitude&longitude&raio&limite&pagina` | Token de **gestor/administrador** | **SD12** · 200 lista filtrada (RN07) · 400 filtro inválido |
| GET | `/ocorrencias/busca?protocolo&categoria` | Token de **gestor/administrador** | **SD14** · 200 resultado da busca |
| PATCH | `/ocorrencias/:id` | `{ "status?": "EA"\|"ED"\|"RS"\|"RU", "observacaoInterna?" }` + token de **gestor** | **SD13** · 200 atualizada · 409 transição fora do Diagrama de Estados |
| DELETE | `/ocorrencias/:id?confirmacao=true` | Token de **administrador** | **SD16** · 200 removida (lógica) · 428 falta confirmar · 404 |
| GET | `/painel` | Token de **gestor/administrador** | **SD15** · 200 totais por status e categoria + recentes |
| POST | `/cidadaos/me/ocorrencias/:id/avaliacao` | `{ "satisfacao": true\|false, "comentario?" }` + token de **cidadão** (dono) | **SD06** · 201 avaliada · 400 formato · 404 não é sua · 409 ainda não Resolvida / já avaliada · 422 comentário > 500 |
| POST | `/ocorrencias/protocolo/:protocolo/notificacoes` | Token de **cidadão** | **SD10** · 201 inscrito + notificação do status atual · 200 já recebia · 404 protocolo |
| GET | `/notificacoes` | Token de **cidadão** | **SD10** · 200 notificações (mais recentes primeiro) |
| PATCH | `/notificacoes/:id/lida` | Token de **cidadão** | **SD10** · 204 marcada · 404 |
| GET | `/mapa?latitude&longitude&raio&categoria&status` | Token de **cidadão** | **SD11** · 200 `{ centro, raioMetros, marcadores }` · 400 parâmetros (raio até 20 km) |
| GET | `/fotos/<arquivo>` | — | Foto da ocorrência |
| GET | `/health` | — | 200 |

```powershell
curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d "{\"email\":\"cidadao@sosmanaus.com\",\"senha\":\"sos12345\",\"canal\":\"APP_CIDADAO\"}"
```
