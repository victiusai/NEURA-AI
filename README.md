# NEURA AI

NEURA AI — премиальная AI-платформа в разработке. В репозитории сохранён и
доработан существующий адаптивный презентационный интерфейс. Первая этапная
интеграция добавляет серверный фундамент для авторизации, AI, базы данных,
хранилища, Premium и безопасной конфигурации.

## Выбранный стек

| Контур | Технология | Назначение |
|---|---|---|
| Frontend | HTML/CSS/JavaScript | Презентационный сайт сохранён в корне репозитория |
| Backend API | Node.js 20, TypeScript, Fastify | Маленький типизированный сервер с серверной валидацией |
| Авторизация | Supabase Auth | Реальный bearer-токен и пользовательские сессии |
| База данных | Supabase PostgreSQL | Таблицы, RLS и триггеры пользователей |
| Хранилище файлов | Supabase Storage | Приватные пользовательские файлы через signed upload URL |
| AI | OpenAI-compatible HTTP-интерфейс | Один серверный адаптер для совместимых провайдеров |
| Платежи | Подготовленный Stripe-контур | Не включён и не имитирует оплату |
| Развёртывание | Docker, GitHub Actions | Контейнеризованный API и автоматическая проверка |

Frontend и API не хранят общие секреты. Ключи провайдеров и базы данных принимаются
только сервером. Входящая авторизация ожидает `Authorization: Bearer <Supabase JWT>`.

## Архитектура

```text
Browser / static frontend
        |
        v
Fastify API (:3001)
  |- /api/health
  |- /api/status
  |- /api/ai/status
  |- /api/ai/chat          (auth required)
  |- /api/library/upload-url (auth required)
        |
        +--> Supabase Auth
        +--> Supabase PostgreSQL (RLS)
        +--> Supabase Storage
        +--> OpenAI-compatible AI provider
        +--> Stripe (only after explicit configuration)
```

## Структура проекта

```text
.
├── index.html                 # существующая презентационная страница
├── style.css                  # премиальный тёмный дизайн и адаптивность
├── script.js                  # анимации, навигация и статусы недоступных функций
├── frontend/                  # описание границы фронтенд-приложения
├── backend/
│   ├── src/
│   │   ├── server.ts          # сборка Fastify-сервера
│   │   ├── config/env.ts      # безопасная схема переменных окружения
│   │   ├── auth/              # проверка Supabase bearer-токена
│   │   ├── api/routes/        # health, status, AI и library API
│   │   ├── ai/                # единый AI-интерфейс и OpenAI-compatible adapter
│   │   ├── library/           # signed upload URL в Supabase Storage
│   │   ├── premium/           # проверка конфигурации Stripe
│   │   ├── image-generation/  # контракт будущего провайдера изображений
│   │   ├── video-generation/  # контракт будущего провайдера видео
│   │   └── middleware/        # обработка ошибок
│   ├── package.json
│   └── tsconfig.json
├── database/migrations/       # PostgreSQL-схема и RLS-политики
├── supabase/
│   ├── config.jsonc           # стандартная конфигурация Supabase CLI
│   └── migrations/            # стандартные версионированные CLI migrations
├── shared/types.ts            # общие типы контрактов
├── config/README.md           # правила конфигурации
├── scripts/setup-supabase.mjs # поиск проекта, миграции и локальная .env без service key
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── .github/workflows/
    ├── ci.yml
    └── supabase-setup.yml     # ручная миграция через GitHub Actions
```

Пустые директории-заглушки не создавались. Модули изображений и видео описывают
контракты, но не содержат фиктивных генераций.

## Локальный запуск

Требования: Node.js 20+ и npm 10+. Supabase и AI-провайдер необязательны для
запуска public health-проверок, но без них авторизованные и AI-операции будут
честно сообщать о нехватке конфигурации.

```bash
npm ci
cp .env.example .env
npm run dev
```

API: `http://localhost:3001/api/health`.

Запуск существующей страницы:

```bash
python3 -m http.server 8080
```

Откройте `http://localhost:8080`. Frontend не ожидает секреты и не вызывает платежи.

Запуск API через Docker:

```bash
docker compose up --build
```

## Настройка окружения

Скопируйте `.env.example` в `.env` и заполните только используемые сервисы.
Production-сервис не должен иметь значение `*` в `CORS_ORIGINS`.

```dotenv
CORS_ORIGINS=https://neura.example.com
SUPABASE_URL=https://PROJECT.supabase.co
SUPABASE_ANON_KEY=...
AI_API_KEY=...
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-...
```

Для AI-провайдера допустим не OpenAI-провайдер, а любой совместимый endpoint с тем
же форматом `/chat/completions`. При отсутствии `AI_API_KEY` или `AI_MODEL` endpoint
`POST /api/ai/chat` возвращает `503 AI_NOT_CONFIGURED`; он не генерирует тестовый ответ.

Backend читает root `.env` и валидирует каждый пользовательский access token запросом `auth.getUser()` к
Supabase. Service-role key не используется: database/storage операции идут с
пользовательским JWT и anon key, а доступ ограничен RLS. Frontend получает URL и
публичный anon key через `/api/public-config`; endpoint не выдаёт серверных секретов.

## Подключение Supabase

CLI версии 3.8.0 запускается через `npx` и не добавляется в зависимости приложения.
Чтобы безопасно войти в Supabase через официальный браузерный процесс, запустите в
своём терминале `npx --yes supabase@3.8.0 login`. Не отправляйте access token в чат.

Локальные SQL-источники — `database/migrations/*.sql`; перед CLI операциями они
копируются без перезаписи в `supabase/migrations/` под версионированными именами.
Если копия уже существует и отличается, синхронизация завершится ошибкой, не
перезаписывая migration history.

После входа сначала сформируйте план. Если workspace связан через `supabase link`,
скрипт сверит project ref; если link metadata отсутствует (например, в GitHub
Actions), remote-команды используют ref единственного найденного проекта NEURA AI:

```bash
npm run supabase:plan
```

План проверит, что CLI token обнаруживает ровно один проект с точным именем NEURA AI
и что linked ref не указывает на другой проект; выполнит read-only preflight по столбцам существующих
таблиц, конфликтующим RLS policies и публичности целевого bucket; затем покажет
remote migration history и `db push --dry-run`. Если preflight находит несовместимую
существующую схему или политику, применение останавливается.

Только после просмотра плана применяйте его отдельной командой:

```bash
npm run supabase:apply
```

Локальный запуск потребует ввести `NEURA-AI` после вывода плана. Workflow GitHub
Actions использует отдельное ручное подтверждение и secret `SUPABASE_ACCESS_TOKEN`.
После push скрипт повторно проверяет migration history, наличие таблиц с RLS,
пользовательских policies и private Storage bucket, затем записывает только URL и
public anon key в `.env` с правами `0600`. Данные/пользователи не удаляются; bucket
при конфликте не перенастраивается. Auth signup и подтверждение email удалённого
проекта миграции не меняют.

`database/migrations/001_initial.sql` задаёт профили, библиотеку, AI usage,
подписки, RLS и отдельные NEURA AI триггеры без удаления одноимённых триггеров.
`002_private_storage.sql` создаёт private bucket только если его ещё нет и
ограничивает object policies каталогом с ID авторизованного пользователя. Публичный
existing bucket или конфликтующие policy блокируют применение до ручного разбора.
Повторный запуск миграций идемпотентен для уже созданных объектов.

### Настройка через GitHub Actions

Workflow `.github/workflows/supabase-setup.yml` запускается вручную и требует
подтверждения входного параметра. Для него в GitHub Repository → Settings → Secrets
and variables → Actions создайте secret `SUPABASE_ACCESS_TOKEN` со своим Supabase
access token. Не используйте database password и не добавляйте токен в файлы
репозитория. При запуске workflow выберите branch с этим workflow и подтвердите
миграции. Рекомендуется включить required reviewer для environment
`supabase-production`; secret доступен только шагу настройки.

GitHub-интеграция этой сессии не имеет прав читать Actions secrets (GitHub API
возвращает 403), поэтому наличие секрета проверить нельзя. Другой вариант без
GitHub secret — выполнить `npx --yes supabase@3.8.0 login`, затем
`npm run supabase:setup` в локальном терминале.

## Подключение backend к frontend

Если API размещён на другом домене, задайте публичный URL перед модульным скриптом
frontend (на одном origin настройка не нужна):

```html
<script>window.NEURA_CONFIG = { apiBaseUrl: "https://api.example.com" };</script>
```

Кнопка «Войти» в шапке открывает вход/регистрацию через Supabase Auth. Supabase JS
подключается с зафиксированной версией; сессия хранится в `sessionStorage` браузера,
обновляется SDK и не сохраняется между браузерными сессиями. `window.NeuraAuth.apiFetch`
добавляет access token только к same-origin API URL в `/api/*`; backend повторно
валидирует токен у Supabase перед защищёнными операциями.

Примеры проверок:

```bash
curl http://localhost:3001/api/health
curl http://localhost:3001/api/ai/status
curl -X POST http://localhost:3001/api/ai/chat \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <SUPABASE_USER_TOKEN>' \
  -d '{"messages":[{"role":"user","content":"Привет"}]}'
```

## Секреты

| Переменная | Обязательна | Назначение |
|---|---:|---|
| `SUPABASE_URL` | Для auth/DB/storage | URL проекта Supabase |
| `SUPABASE_ANON_KEY` | Для auth JWT | Публичный ключ клиента на backend |
| `AI_API_KEY` | Для AI chat | Ключ провайдера |
| `AI_BASE_URL` | Нет | Совместимый OpenAI endpoint |
| `AI_MODEL` | Для AI chat | ID реальной модели |
| `STRIPE_SECRET_KEY` | Для будущих платежей | Секрет Stripe |
| `STRIPE_WEBHOOK_SECRET` | Для будущих платежей | Подпись Stripe webhook |
| `STRIPE_PREMIUM_PRICE_ID` | Для будущих платежей | Реальный идентификатор тарифа |

Supabase anon key предназначен для клиентских приложений. RLS остаётся обязательной
границей доступа; service-role ключ не нужен для описанного текущего API.

## Безопасность

- Все пользовательские AI/library endpoints проверяют bearer-токен.
- Запросы проверяются Zod-схемами до вызова провайдера.
- Добавлен глобальный Fastify rate limit с настройкой через переменные.
- Ошибки внутренних сервисов не раскрывают stack trace или провайдерские ответы.
- CORS работает через явный allowlist.
- `.env` и production-секреты исключены из Git через `.gitignore`.
- Supabase public anon key не даёт прав в обход RLS; AI/Stripe/database secrets нельзя помещать в HTML/JS.

## Реальные возможности после настройки

- API health/status доступны без внешних сервисов.
- Frontend поддерживает email-регистрацию/вход и session lifecycle Supabase, если проект настроен.
- Backend валидирует bearer-токен через Supabase Auth.
- `/api/ai/chat` вызывает реального OpenAI-compatible провайдера и не выдумывает ответы.
- SQL создаёт профили, пользовательские таблицы, RLS и private Storage bucket.
- Library endpoint выдаёт signed upload URL через anon key и пользовательский JWT.
- Глобальный rate limiting активен.
- Премиум-контур честно сообщает о конфигурации и не принимает оплату.

## Пока не реализовано

- Панель чата и реальный вызов `/api/ai/chat` из страницы.
- Генерация изображений и видео с конкретными провайдерами.
- Биллинг, Stripe Checkout, webhook-события и Premium-права.
- Планирование лимитов по подписке и токенам.
- Полный тестовый UI библиотеки.
- Production secret manager, SSO и аудит админ-действий.

Кнопки Download/Premium честно сообщают, что функции ещё не готовы, и не имитируют
платежи или загрузку.

## Развёртывание

### Frontend на GitHub Pages

GitHub Pages подходит только для статического frontend. Включите Pages для ветки
`main` и каталога `/` или публикуйте из Actions через отдельный workflow. Frontend
должен обращаться к публичному HTTPS URL backend.

### Backend на облачном контейнере

Соберите Docker-образ из `Dockerfile` и задайте переменные окружения в платформе
(например Render, Fly.io или управляемый container service). Для production:

- задайте постоянный HTTPS домен;
- укажите точные origins в `CORS_ORIGINS`;
- используйте Secret Manager платформы;
- не используйте `.env` как единственное хранилище production-секретов;
- настройте health check на `/api/health`;
- включите логи и внешний алертинг.

GitHub Actions выполняет build и unit checks для backend. Deployment secrets должны
быть заведены отдельно в GitHub и deployment provider.

## Проверка и стоимость

```bash
npm ci
npm run check
```

Типичные платные контуры: Supabase/PostgreSQL и Storage сверх лимита хостинга,
AI-токены или минуты генерации провайдера, Stripe обрабатывает только реальные
платежи со своей комиссией, а production-хостинг API. Бесплатные лимиты не являются
гарантированным SLA. Переменные не отключают расходов автоматически; проверяйте
лимиты и бюджетные алерты у каждого провайдера.
