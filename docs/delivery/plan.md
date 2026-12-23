## План: Создание `specs/delivery/plan.md` — технический план реализации базы данных

### Анализ требований

**Из AGENTS.md:**
- PostgreSQL 17, Prisma 6
- Имена таблиц: snake_case, во множественном числе (restaurants, orders)
- Имена столбцов: snake_case, в единственном числе (restaurant_id, created_at)
- Первичный ключ: bigint generated always as identity
- У каждой таблицы created_at и updated_at
- Денежные поля: numeric(10,2), CHECK (price > 0)
- Внешние ключи: явные REFERENCES с ON DELETE
- Индексы: на все FK и часто фильтруемые поля

**Из spec.md:**
- **US-01**: Клиент выбирает ресторан, добавляет блюда в корзину, указывает способ доставки (адрес/курьер), подтверждает заказ
- **US-02**: Заказ содержит 1-N блюд, каждое блюдо имеет название/цену/количество
- **US-03**: Курьер принимает заказ на доставку, статус меняется на "доставляется"
- **AC-01**: Цена блюда фиксируется на момент оформления заказа
- **AC-02**: Статусы: `ожидает_оплаты`, `оплачен`, `принят`, `доставляется`, `доставлен`, `закрыт`
- **AC-03**: После удаления курьера история заказов сохраняется (SET NULL или CASCADE)
- **AC-04**: Заказ с отрицательной ценой невозможен (CHECK total_price > 0)
- **AC-05**: Название ресторана уникально (UNIQUE name)
- **EC-01**: При изменении цены блюда в заказе остаётся старая цена

---

## 1. Список таблиц и назначение

| Таблица | Назначение |
|--------|------------|
| `restaurants` | Информация о ресторанах (название, адрес, меню) |
| `users` | Пользователи системы: клиенты и курьеры (role: 'client' \| 'courier') |
| `dishes` | Блюда меню ресторана (название, цена) |
| `orders` | Заказы клиентов со статусом доставки |
| `order_items` | Позиции в заказе (блюдо, количество, цена на момент заказа) |
| `delivery_addresses` | Адреса доставки для заказов |

---

## 2. Детальное описание таблиц

### `restaurants`
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор ресторана |
| `name` | varchar(255) | NOT NULL, UNIQUE | Название ресторана (AC-05: уникальность) |
| `address` | text | NOT NULL | Адрес доставки |
| `phone` | varchar(20) | - | Телефон ресторана |
| `is_active` | boolean | NOT NULL, DEFAULT true | Активен ли ресторан |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | Время создания |
| `updated_at` | timestamptz | NOT NULL, DEFAULT now() | Время обновления |

### `users`
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор пользователя |
| `email` | varchar(255) | NOT NULL, UNIQUE | Email пользователя |
| `password_hash` | varchar(255) | NOT NULL | Хеш пароля |
| `role` | enum(client, courier, admin) | NOT NULL | Роль: клиент, курьер или админ|
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | Время создания |
| `updated_at` | timestamptz | NOT NULL, DEFAULT now() | Время обновления |
| `assigned_orders` | Order[] | - | Заказы, назначенные этому курьеру (обратная связь) |

### `dishes`
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор блюда |
| `restaurant_id` | bigint | NOT NULL, REFERENCES restaurants(id) ON DELETE CASCADE | Ресторан-владелец блюда |
| `name` | varchar(255) | NOT NULL | Название блюда |
| `description` | text | - | Описание блюда |
| `price` | numeric(10,2) | NOT NULL, CHECK (price > 0) | Цена блюда |
| `is_available` | boolean | NOT NULL, DEFAULT true | Доступно ли блюдо |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | Время создания |
| `updated_at` | timestamptz | NOT NULL, DEFAULT now() | Время обновления |

### `orders`
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор заказа |
| `restaurant_id` | bigint? | REFERENCES restaurants(id) ON DELETE SET NULL | Ресторан заказа (NULL при удалении ресторана, AC-03) |
| `user_id` | bigint | NOT NULL, REFERENCES users(id) ON DELETE RESTRICT | Клиент-заказчик (AC-03: история заказов сохраняется) |
| `delivery_address_id` | bigint | NOT NULL, REFERENCES delivery_addresses(id) ON DELETE CASCADE | Адрес доставки |
| `assigned_courier_id` | bigint? | REFERENCES users(id) ON DELETE SET NULL | Назначенный курьер (NULL если не назначен, AC-03) |
| `status` | enum(awaiting_payment, paid, accepted, delivering, delivered, closed) | NOT NULL, DEFAULT awaiting_payment | Статус заказа (AC-02) |
| `total_price` | numeric(10,2) | NOT NULL, CHECK (total_price > 0) | Общая сумма заказа (AC-04) |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | Время создания заказа |
| `updated_at` | timestamptz | NOT NULL, DEFAULT now() | Время обновления статуса |

### `order_items`
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор позиции заказа |
| `order_id` | bigint | NOT NULL, REFERENCES orders(id) ON DELETE CASCADE | Заказ к которому относится позиция |
| `dish_id` | bigint | NOT NULL, REFERENCES dishes(id) ON DELETE RESTRICT | Блюдо в позиции заказа |
| `quantity` | integer | NOT NULL, CHECK (quantity > 0) | Количество блюда |
| `price_at_order` | numeric(10,2) | NOT NULL, CHECK (price_at_order > 0) | Цена на момент оформления заказа (AC-01, EC-01) |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | Время добавления в заказ |

### `delivery_addresses`
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор адреса |
| `user_id` | bigint | NOT NULL, REFERENCES users(id) ON DELETE CASCADE | Владелец адреса (клиент) |
| `street` | varchar(255) | NOT NULL | Улица |
| `house_number` | varchar(50) | NOT NULL | Номер дома |
| `apartment` | varchar(50) | - | Квартира (опционально) |
| `city` | varchar(100) | NOT NULL | Город |
| `country` | varchar(100) | NOT NULL, DEFAULT 'Russia' | Страна |
| `created_at` | timestamptz | NOT NULL, DEFAULT now() | Время создания адреса |
| `updated_at` | timestamptz | NOT NULL, DEFAULT now() | Время обновления адреса |

---

## 3. Внешние ключи и ON DELETE

| Отношение | FK колонка | Таблица-родитель | ON DELETE | Обоснование |
|-----------|-----------|------------------|-----------|-------------|
| `restaurants.id` → `dishes.restaurant_id` | restaurant_id | dishes | CASCADE | При удалении ресторана удаляются все его блюда |
| `users.id` → `orders.user_id` | user_id | orders | RESTRICT | Заказы клиента не должны удаляться при удалении клиента (AC-03: история сохраняется) |
| `users.id` → `orders.assigned_courier_id` | assigned_courier_id | orders | SET NULL | При удалении курьера заказы остаются с NULL (AC-03: история сохраняется) |
| `users.id` → `delivery_addresses.user_id` | user_id | delivery_addresses | CASCADE | При удалении клиента удаляются его адреса |
| `restaurants.id` → `orders.restaurant_id` | restaurant_id | orders | SET NULL | При удалении ресторана заказы остаются без ресторана (AC-03: история сохраняется) |
| `orders.id` → `order_items.order_id` | order_id | order_items | CASCADE | При удалении заказа удаляются все позиции |
| `dishes.id` → `order_items.dish_id` | dish_id | order_items | RESTRICT | Блюдо не должно удаляться, если есть позиции в заказах |

---

## 4. Индексы

### Первичные ключи (автоматически создаются)
- `restaurants.id`
- `users.id`
- `dishes.id`
- `orders.id`
- `order_items.id`
- `delivery_addresses.id`

### Индексы на внешние ключи (обязательные)
- `dishes.restaurant_id` — индекс для JOIN с ресторанами
- `orders.user_id`, `orders.assigned_courier_id` — индексы для фильтрации заказов
- `order_items.order_id`, `order_items.dish_id` — индексы для JOIN с заказами и блюдами
- `delivery_addresses.user_id` — индекс для фильтрации адресов по клиенту

### Индексы на часто фильтруемые поля (оптимизация)
- `restaurants.name` — UNIQUE индекс для AC-05 (уникальность названия)
- `orders.status` — индекс для фильтрации заказов по статусу (курьер видит заказы со статусом 'delivering')
- `orders.created_at` — индекс для сортировки заказов по дате
- `dishes.is_available` — индекс для фильтрации доступных блюд
- `delivery_addresses.city`, `delivery_addresses.country` — индексы для географической фильтрации

### Индексы составные (для сложных запросов)
- `orders(restaurant_id, status)` — для фильтрации заказов ресторана по статусу
- `order_items(order_id, dish_id)` — для получения позиций заказа с блюдами
- `users(role, email)` — для поиска пользователей по роли и email

---

## 5. Ключевые решения

### Фиксация цены в order_items.price_at_order
- **Проблема**: AC-01 и EC-01 требуют, чтобы цена в заказе была зафиксирована на момент оформления
- **Решение**: В таблице `order_items` добавляем колонку `price_at_order` (numeric(10,2))
- **Обоснование**: При изменении цены блюда в таблице `dishes.price` цена в уже оформленных заказах не меняется
- **Расчёт общей суммы**: `total_price` в таблице `orders` рассчитывается как сумма `(price_at_order × quantity)` для всех позиций заказа, пересчитывается на бэкенде
- **Важно**: CHECK constraint `CHECK (total_price > 0)` не защищает от пустого order_items — нужно дополнительно проверять, что `order_items` содержит хотя бы одну позицию

### Статусы заказов (enum)
- **Проблема**: AC-02 требует строго определённый набор статусов
- **Решение**: Использовать PostgreSQL enum тип для колонки `status` в таблице `orders`
- **Допустимые значения**: `'awaiting_payment'`, `'paid'`, `'accepted'`, `'delivering'`, `'delivered'`, `'closed'`
- **Маппинг на русский**:
  | DB значение | Русский перевод |
  |-------------|-----------------|
  | `awaiting_payment` | ожидает_оплаты |
  | `paid` | оплачен |
  | `accepted` | принят |
  | `delivering` | доставляется |
  | `delivered` | доставлен |
  | `closed` | закрыт |
- **Обоснование**: Гарантирует, что статус всегда из допустимого набора (AC-02)

### Удаление курьера (AC-03)
- **Проблема**: AC-03 требует, чтобы после удаления курьера история заказов сохранялась
- **Решение**: ON DELETE SET NULL для FK `assigned_courier_id` в таблице `orders`
- **Обоснование**: Заказы остаются привязаны к пользователю, но без назначенного курьера

### Удаление ресторана
- **Проблема**: Нужно определить поведение при удалении ресторана
- **Решение**: ON DELETE SET NULL для FK `restaurant_id` в таблице `orders`
- **Обоснование**: При удалении ресторана заказы остаются с NULL restaurant_id (AC-03: история сохраняется)

### Расчёт общей суммы заказа
- **Проблема**: AC-04 требует валидации total_price > 0
- **Решение**: 
  - `total_price` в таблице `orders` — вычисляемое поле, пересчитывается на бэкенде
  - При создании заказа: `SUM(price_at_order × quantity)` по всем позициям
  - При изменении цены блюда: пересчитывается только `total_price` заказа, цена в позициях не меняется
- **Важно**: Нужно проверять, что `order_items` содержит хотя бы одну позицию (не пустой заказ)
- **Обоснование**: Сумма всегда пересчитывается на бэкенде (правило AGENTS.md)

---

## 6. Модели Prisma

```prisma
// models/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// Enum для статусов заказов
enum OrderStatus {
  awaiting_payment
  paid
  accepted
  delivering
  delivered
  closed
}

// Enum для ролей пользователей
enum UserRole {
  client
  courier
}

// Таблица restaurants
model Restaurant {
  id             BigInt                       @id @default(autoincrement())
  name           String                       @unique
  address        String
  phone          String?
  isActive       Boolean                      @default(true)
  createdAt      DateTime                     @default(now())
  updatedAt      DateTime                     @updatedAt
  
  dishes         Dish[]                       // Блюда ресторана
  orders         Order[]                      // Заказы в ресторане
  
  @@index([name])                            // Уникальность названия
}

// Таблица users (клиенты и курьеры)
model User {
  id             BigInt                       @id @default(autoincrement())
  email          String                       @unique
  passwordHash   String
  role           UserRole                     // 'client' или 'courier'
  createdAt      DateTime                     @default(now())
  updatedAt      DateTime                     @updatedAt
  
  orders         Order[]                      // Заказы клиента/курьера
  addresses      DeliveryAddress[]             // Адреса доставки
  
  @@index([role, email])                     // Поиск пользователей по роли и email
}

// Таблица dishes (блюды)
model Dish {
  id             BigInt                       @id @default(autoincrement())
  restaurantId   BigInt                       // FK к restaurants
  name           String
  description    String?
  price          Decimal                      // numeric(10,2)
  isActive       Boolean                      @default(true)
  createdAt      DateTime                     @default(now())
  updatedAt      DateTime                     @updatedAt
  
  restaurant     Restaurant                   @relation(fields: [restaurantId], references: [id])
  orderItems     OrderItem[]                  // Позиции в заказах
  
  @@unique([restaurantId, name])             // Уникальность названия в ресторане
  @@index([restaurantId])                    // Индекс на FK
}

// Таблица orders (заказы)
model Order {
  id                    BigInt                       @id @default(autoincrement())
  restaurantId          BigInt?                     // FK к restaurants (SET NULL при удалении ресторана)
  userId                BigInt                      // FK к users (RESTRICT — нельзя удалить клиента с заказами)
  deliveryAddressId     BigInt                      // FK к delivery_addresses
  assignedCourierId     BigInt?                     // FK к users (SET NULL при удалении курьера)
  status                OrderStatus                 @default(awaiting_payment)
  totalPrice            Decimal                    // numeric(10,2)
  createdAt             DateTime                   @default(now())
  updatedAt             DateTime                   @updatedAt
  
  restaurant            Restaurant                 @relation(fields: [restaurantId], references: [id], onDelete: SetNull)
  user                  User                       @relation(fields: [userId], references: [id], onDelete: Restrict)
  deliveryAddress       DeliveryAddress             @relation(fields: [deliveryAddressId], references: [id])
  assignedCourier       User?                      @relation("AssignedOrder", fields: [assignedCourierId], references: [id], onDelete: SetNull)
  orderItems            OrderItem[]                 // Позиции заказа
  
  @@index([restaurantId, status])             // Фильтрация заказов ресторана по статусу
  @@index([status])                           // Фильтрация по статусу (для курьера)
  @@index([userId])                           // Индекс на FK user_id
}

// Таблица order_items (позиции заказов)
model OrderItem {
  id              BigInt                       @id @default(autoincrement())
  orderId         BigInt                       // FK к orders (CASCADE)
  dishId          BigInt                       // FK к dishes (RESTRICT)
  quantity        Int                          // integer > 0
  priceAtOrder    Decimal                      // numeric(10,2) — цена на момент заказа
  createdAt       DateTime                     @default(now())
  
  order           Order                        @relation(fields: [orderId], references: [id])
  dish            Dish                         @relation(fields: [dishId], references: [id])
  
  @@index([orderId, dishId])                  // Получение позиций заказа
  @@index([orderId])                          // Индекс на FK order_id
}

// Таблица delivery_addresses (адреса доставки)
model DeliveryAddress {
  id              BigInt                       @id @default(autoincrement())
  userId          BigInt                       // FK к users (CASCADE)
  street          String
  houseNumber     String
  apartment       String?
  city            String
  country         String                       @default("Russia")
  createdAt       DateTime                     @default(now())
  updatedAt       DateTime                     @updatedAt
  
  user            User                         @relation(fields: [userId], references: [id])
  orders          Order[]                      // Заказы с этим адресом
  
  @@index([userId])                           // Индекс на FK user_id
  @@index([city, country])                    // Фильтрация по городу и стране
}

// Индексы на внешние ключи (автоматически создаются Prisma)
```

---

## 7. Миграции

### Миграция 1: Создание базовой схемы
- Создать все таблицы с первичными ключами и ограничениями
- Создать enum типы `OrderStatus` и `UserRole`
- Создать индексы на внешние ключи

### Миграция 2: Добавление составных индексов
- Добавить индексы на часто фильтруемые поля (status, city, country и т.д.)
- Добавить UNIQUE constraint на колонку `name` в таблице `restaurants`

---

## 8. Валидация на уровне приложения (NestJS)

### Guards/Validators
- **OrderStatusGuard**: Проверка допустимого статуса при изменении (AC-02)
  ```typescript
  const ALLOWED_STATUSES: OrderStatus[] = [
    'awaiting_payment', 'paid', 'accepted', 
    'delivering', 'delivered', 'closed'
  ];
  - **AdminGuard**: Проверка роли пользователя (`role === 'admin'`) для операций создания/редактирования ресторанов и блюд.
  - Применяется к эндпоинтам:
    - `POST /restaurants`, `PUT /restaurants/:id`, `DELETE /restaurants/:id`
    - `POST /dishes`, `PUT /dishes/:id`, `DELETE /dishes/:id`
  
  // Маппинг для валидации:
  const STATUS_MAP: Record<string, OrderStatus> = {
    'ожидает_оплаты': 'awaiting_payment',
    'оплачен': 'paid',
    'принят': 'accepted',
    'доставляется': 'delivering',
    'доставлен': 'delivered',
    'закрыт': 'closed'
  };
  ```

- **OrderTotalPriceValidator**: Проверка total_price > 0 (AC-04)
- **RestaurantNameUniqueValidator**: Проверка уникальности названия ресторана (AC-05)
- **OrderItemsNotEmptyValidator**: Проверка, что order_items содержит хотя бы одну позицию

### Services
- **OrderService**: 
  - При создании заказа: пересчитать total_price из order_items
  - Проверить доступность блюд перед добавлением в заказ (US-01)
  - Проверка, что order_items не пустой
  
- **CourierService**: 
  - При назначении курьера: проверить статус заказа (только 'delivering')

- **RestaurantService**:
  - При создании ресторана: проверить уникальность названия (AC-05), проверить роль администратора
  
- **DishService**:
  - При создании блюда: проверить, что ресторан существует и активен, проверить роль администратора
---

## 9. Тесты

### Юнит-тесты (backend)
- **OrderService.createOrder**: проверка пересчёта total_price, валидация цены
- **OrderService.updateStatus**: проверка допустимых переходов статусов (AC-02)
- **RestaurantService.create**: проверка уникальности названия (AC-05)

### Интеграционные тесты
- **US-01**: Клиент оформляет заказ с несколькими блюдами
- **US-02**: Проверка расчёта total_price при изменении цены блюда (EC-01)
- **US-03**: Курьер принимает заказ, статус меняется на 'delivering'
- **AC-02**: Попытка установить недопустимый статус — отклоняется
- **AC-03**: Удаление курьера, проверка что заказы остаются в истории
- **AC-04**: Попытка создать заказ с пустым order_items — отклоняется

---

## 10. Риски и ограничения

### Риски
- **Конкурентные обновления**: одновременное изменение цены блюда может привести к несогласованности total_price
  - **Митигация**: использовать транзакции, оптимистичные блокировки
- **Удаление курьера**: может привести к зависшим заказам со статусом 'delivering' без курьера
  - **Митигация**: триггер или job для переназначения заказа

### Ограничения
- **Производительность**: при большом количестве order_items расчёт total_price может быть дорогим
  - **Митигация**: материализованная вычисляемая колонка total_price с периодической синхронизацией
- **Географическая фильтрация**: индексы на city/country могут быть неэффективны
  - **Митигация**: использовать геопространственные индексы (pg_geometry)

---

## 11. Маппинг статусов (для фронтенда)

| DB значение | Русский перевод |
|-------------|-----------------|
| `awaiting_payment` | ожидает_оплаты |
| `paid` | оплачен |
| `accepted` | принят |
| `delivering` | доставляется |
| `delivered` | доставлен |
| `closed` | закрыт |

### Функции маппинга (TypeScript)
```typescript
// Из русского в DB значение
export function mapStatusToDb(russian: string): OrderStatus {
  const map: Record<string, OrderStatus> = {
    'ожидает_оплаты': 'awaiting_payment',
    'оплачен': 'paid',
    'принят': 'accepted',
    'доставляется': 'delivering',
    'доставлен': 'delivered',
    'закрыт': 'closed'
  };
  return map[russian] || null;
}

// Из DB значения в русский
export function mapStatusToRu(db: OrderStatus): string {
  const map: Record<OrderStatus, string> = {
    'awaiting_payment': 'ожидает_оплаты',
    'paid': 'оплачен',
    'accepted': 'принят',
    'delivering': 'доставляется',
    'delivered': 'доставлен',
    'closed': 'закрыт'
  };
  return map[db] || db;
}

// Валидация статуса (только допустимые)
export function isValidStatus(status: string): status is OrderStatus {
  const validValues = ['awaiting_payment', 'paid', 'accepted', 
                      'delivering', 'delivered', 'closed'];
  return validValues.includes(status);
}
```