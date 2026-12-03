# SOS Manaus

Plataforma para cidadãos de Manaus registrarem problemas urbanos com foto e localização, e para gestores públicos acompanharem e resolverem essas ocorrências.

**Etapa atual:** UC01 login, UC04 cadastro de cidadão e UC02 cadastro de gestor (restrito a administrador). O backend usa Express, Prisma e PostgreSQL; o login e os cadastros passam por um único controle.

| Documento | Conteúdo |
|---|---|
| [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) | Camadas, containers, redes, padrão BCE na API e no app, diagramas de robustez e de sequência |
| [`docs/AVALIACAO-DECISOES.md`](docs/AVALIACAO-DECISOES.md) | 11 ADRs, matrizes de decisão ponderadas, cenários de qualidade, trade-offs, riscos e atendimento aos RNFs |

## Stack

| Camada | Container | Tecnologia |
|---|---|---|
| Mobile (cidadão) | `mobile` | Kotlin + Jetpack Compose, testes JUnit |
| Front (prefeitura) | `front` | React + Vite (TypeScript), por enquanto só esqueleto |
| API | `api` | Node.js + Express + JWT, Prisma ORM, testes Jest + Supertest |
| Banco | `db` | PostgreSQL + PostGIS |

## Rodar tudo com Docker Compose

Pré-requisito: Docker Desktop.

```powershell
copy .env.example .env      # depois configure JWT_SECRET, ADMIN_PASSWORD e, se usar celular físico, SOS_API_URL
docker compose up -d --build
docker compose ps           # os 4 serviços devem ficar "healthy"/"running"
```

| Serviço | Endereço |
|---|---|
| API | http://localhost:3000/health |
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

**App Android:** abra a pasta `android/` no Android Studio, ajuste `SOS_API_URL` em `android/gradle.properties` se precisar e clique em **Run ▶**. Para os testes, clique com o botão direito em `app/src/test` → **Run Tests**.

## Usuários de teste (seed)

| Perfil | E-mail | Senha | App Android | Painel |
|---|---|---|---|---|
| Cidadão | cidadao@sosmanaus.com | sos12345 | ✅ entra | ❌ 403 |
| Gestor | gestor@sosmanaus.com | sos12345 | ❌ 403 | ✅ entra |

O seed também cria o administrador inicial com `ADMIN_EMAIL` e `ADMIN_PASSWORD` do `.env`; a senha deve ter ao menos 12 caracteres. Esse perfil entra no painel e é o único que pode cadastrar gestores.

## API

| Método | Rota | Corpo / cabeçalho | Respostas |
|---|---|---|---|
| POST | `/auth/login` | `{ "email", "senha", "canal": "APP_CIDADAO" \| "PAINEL_PREFEITURA" }` | 200 token + usuário · 400 formato · 401 credenciais · 403 canal/conta inativa · 429 tentativas |
| POST | `/auth/cidadaos` | `{ "nome", "email", "senha", "telefone?" }` | 201 usuário público · 400 formato · 409 e-mail cadastrado |
| POST | `/auth/gestores` | Mesmo corpo + `Authorization: Bearer <token>` de administrador | 201 usuário público · 401 sem sessão · 403 sem perfil administrador · 409 e-mail cadastrado |
| GET | `/auth/me` | `Authorization: Bearer <token>` | 200 usuário · 401 sessão inválida |
| GET | `/health` | — | 200 |

```powershell
curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d "{\"email\":\"cidadao@sosmanaus.com\",\"senha\":\"sos12345\",\"canal\":\"APP_CIDADAO\"}"
```
