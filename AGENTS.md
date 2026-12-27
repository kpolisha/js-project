# AGENTS.md

Веб-сервис доставки еды

## Стек
- Язык: TypeScript, JavaScript
- Бэкенд: NestJS 11
- БД и ORM: PostgreSQL 17, Prisma 7
- Фронтенд: React
- Тесты и стиль: Jest, Supertest, React Testing Library
- CI/CD: GitHub Actions

## Структура репозитория
- `backend/` — серверные решения, модели БД, миграции и автотесты
- `frontend/` — клиентское веб-приложение
- `docs/` — спецификации и архитектурные решения

## Команды проверки
- бэкенд, юнит-тесты: `cd backend && npm test -- --watchAll=false`
- бэкенд, сборка и проверка типов: `cd backend && npm run build`
- бэкенд, линтер: `cd backend && npm run lint`
- фронтенд, сборка: `cd frontend && npm run build`
- фронтенд, линтер: `cd frontend && npm run lint`

## База данных
- СУБД: PostgreSQL
- Имена таблиц: PascalCase (Restaurant, User, Dish, Order, OrderItem, DeliveryAddress)
- Имена столбцов: camelCase (restaurantId, userId, totalPrice, priceAtOrder, createdAt, updatedAt)
- Первичный ключ: bigint generated always as identity
- У каждой таблицы createdAt и updatedAt
- Денежные поля: numeric(10,2), CHECK (price > 0)
- Внешние ключи: явные REFERENCES с ON DELETE
- Индексы: на все FK и часто фильтруемые поля

## Доменные термины

## Правила работы агента
- перед правкой кода изучи только файлы, относящиеся к текущему тикету
- все изменения схемы БД делай через модели ORM и миграции, не правь таблицы вручную
- сумму заказа и скидки всегда пересчитывай на бэкенде, не доверяй значениям с клиента
- после изменений запускай тесты и линтер затронутой части проекта
- не читай и не коммить `.env`, пароли, токены и локальные конфиги (`opencode.json`)
- не пушь напрямую в `main` — работай в отдельной ветке (`feat/...`, `fix/...`)
- если задача неоднозначна, сначала спроси подтверждение
