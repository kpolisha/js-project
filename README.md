# На обед — сервис доставки еды

Веб-приложение для заказа и доставки еды с тремя ролями (`client`, `courier`, `admin`), машиной статусов заказа, контролем остатков блюд (`stock`), отзывами и рейтингами ресторанов.

## Стек

* **Фронтенд (`frontend/`, пакет `na-obed-frontend`):** React 19, Vite 7, React Router 7, TypeScript 5.9, Vitest 4, React Testing Library
* **Бэкенд (`backend/`):** NestJS 11, TypeScript 5.7, JWT / Passport, Swagger, class-validator, decimal.js, Jest, Supertest
* **База данных и ORM:** PostgreSQL 17, Prisma 7 (`@prisma/adapter-pg`, `pg`)
* **Документация и процессы:** `AGENTS.md`, `docs/`, GitHub Actions

## Структура репозитория

* `backend/` — серверная часть, схема и миграции Prisma (`prisma/schema.prisma`), автотесты
* `frontend/` — клиентское веб-приложение
* `docs/` — спецификации и архитектурные решения

## Быстрый старт

1. Клонируйте репозиторий:
   ```bash
   git clone https://github.com/kpolisha/js-project.git
   cd js-project
   ```

2. Подготовьте PostgreSQL 17 и переменные окружения (`.env` в `backend/` — без коммита секретов в Git).

3. Запуск бэкенда и миграций:
   ```bash
   cd backend
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run start:dev
   ```

4. Запуск фронтенда:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Проверки и тесты

* Бэкенд:
  ```bash
  cd backend
  npm run build
  npm run lint
  npm test -- --watchAll=false
  npm run test:e2e
  ```
* Фронтенд:
  ```bash
  cd frontend
  npm run typecheck
  npm run build
  npm test
  ```

## Правила работы в репозитории

* Работа в отдельных ветках (`feat/...`, `fix/...`), слияние в `main` — через Pull Request.
* Изменения схемы БД — только через модели Prisma и миграции.
* Пересчёт суммы заказа и проверка ограничений — на бэкенде.
* `.env`, пароли, токены и локальные конфиги в Git не коммитятся.

## Команда

* **Катаева Полина (`kpolisha`)** — база данных, Prisma, документация
* **Иванов Егор (`iv26egor`)** — бэкенд API, интеграция с БД, слияния PR
* **Нилогова Олеся (`nilolesya`)** — архитектура фронтенда, клиент API, тесты
* **Онопина Елизавета (`onopinalz`)** — интерфейсы ролей, каталога и ограничений