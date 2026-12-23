## План: Создание `specs/delivery/plan.md` — технический план реализации базы данных

### Анализ требований

**Из AGENTS.md:**
- PostgreSQL 17, Prisma 6
- Имена таблиц: PascalCase (Restaurant, User, Dish, Order, OrderItem, DeliveryAddress)
- Имена столбцов: camelCase (restaurantId, userId, totalPrice, priceAtOrder, createdAt, updatedAt)
- Первичный ключ: bigint generated always as identity
- У каждой таблицы createdAt и updatedAt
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
- **AC-04**: Заказ с отрицательной ценой невозможен (CHECK totalPrice > 0)
- **AC-05**: Название ресторана уникально (UNIQUE name)
- **EC-01**: При изменении цены блюда в заказе остаётся старая цена

---

## 1. Список таблиц и назначение

| Таблица | Назначение |
|--------|------------|
| `Restaurant` | Информация о ресторанах (название, адрес, меню) |
| `User` | Пользователи системы: клиенты, курьеры и администраторы (role: 'client' \| 'courier' \| 'admin') |
| `Dish` | Блюда меню ресторана (название, цена) |
| `Order` | Заказы клиентов со статусом доставки |
| `OrderItem` | Позиции в заказе (блюдо, количество, цена на момент заказа) |
| `DeliveryAddress` | Адреса доставки для заказов |

---

## 2. Детальное описание таблиц

### Restaurant
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор ресторана |
| `name` | varchar(255) | NOT NULL, UNIQUE | Название ресторана (AC-05: уникальность) |
| `address` | text | NOT NULL | Адрес доставки |
| `phone` | varchar(20) | - | Телефон ресторана |
| `isActive` | boolean | NOT NULL, DEFAULT true | Активен ли ресторан |
| `createdAt` | timestamptz | NOT NULL, DEFAULT now() | Время создания |
| `updatedAt` | timestamptz | NOT NULL, DEFAULT now() | Время обновления |

### User
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор пользователя |
| `email` | varchar(255) | NOT NULL, UNIQUE | Email пользователя |
| `passwordHash` | varchar(255) | NOT NULL | Хеш пароля |
| `role` | enum(client, courier, admin) | NOT NULL | Роль: клиент, курьер или админ|
| `createdAt` | timestamptz | NOT NULL, DEFAULT now() | Время создания |
| `updatedAt` | timestamptz | NOT NULL, DEFAULT now() | Время обновления |
| `assignedOrders` | Order[] | - | Заказы, назначенные этому курьеру (обратная связь) |

### Dish
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор блюда |
| `restaurantId` | bigint | NOT NULL, REFERENCES Restaurant(id) ON DELETE CASCADE | Ресторан-владелец блюда |
| `name` | varchar(255) | NOT NULL | Название блюда |
| `description` | text | - | Описание блюда |
| `price` | numeric(10,2) | NOT NULL, CHECK (price > 0) | Цена блюда |
| `isActive` | boolean | NOT NULL, DEFAULT true | Доступно ли блюдо |
| `createdAt` | timestamptz | NOT NULL, DEFAULT now() | Время создания |
| `updatedAt` | timestamptz | NOT NULL, DEFAULT now() | Время обновления |

### Order
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор заказа |
| `restaurantId` | bigint? | REFERENCES Restaurant(id) ON DELETE SET NULL | Ресторан заказа (NULL при удалении ресторана, AC-03) |
| `userId` | bigint | NOT NULL, REFERENCES User(id) ON DELETE RESTRICT | Клиент-заказчик (AC-03: история заказов сохраняется) |
| `deliveryAddressId` | bigint | NOT NULL, REFERENCES DeliveryAddress(id) ON DELETE CASCADE | Адрес доставки |
| `assignedCourierId` | bigint? | REFERENCES User(id) ON DELETE SET NULL | Назначенный курьер (NULL если не назначен, AC-03) |
| `status` | enum(awaiting_payment, paid, accepted, delivering, delivered, closed) | NOT NULL, DEFAULT awaiting_payment | Статус заказа (AC-02) |
| `totalPrice` | numeric(10,2) | NOT NULL, CHECK (totalPrice > 0) | Общая сумма заказа (AC-04) |
| `createdAt` | timestamptz | NOT NULL, DEFAULT now() | Время создания заказа |
| `updatedAt` | timestamptz | NOT NULL, DEFAULT now() | Время обновления статуса |

### OrderItem
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор позиции заказа |
| `orderId` | bigint | NOT NULL, REFERENCES Order(id) ON DELETE CASCADE | Заказ к которому относится позиция |
| `dishId` | bigint | NOT NULL, REFERENCES Dish(id) ON DELETE RESTRICT | Блюдо в позиции заказа |
| `quantity` | integer | NOT NULL, CHECK (quantity > 0) | Количество блюда |
| `priceAtOrder` | numeric(10,2) | NOT NULL, CHECK (priceAtOrder > 0) | Цена на момент оформления заказа (AC-01, EC-01) |
| `createdAt` | timestamptz | NOT NULL, DEFAULT now() | Время добавления в заказ |

### DeliveryAddress
| Поле | Тип | Ограничения | Описание |
|------|-----|------------|----------|
| `id` | bigint generated always as identity | PRIMARY KEY | Уникальный идентификатор адреса |
| `userId` | bigint | NOT NULL, REFERENCES User(id) ON DELETE CASCADE | Владелец адреса (клиент) |
| `street` | varchar(255) | NOT NULL | Улица |
| `houseNumber` | varchar(50) | NOT NULL | Номер дома |
| `apartment` | varchar(50) | - | Квартира (опционально) |
| `city` | varchar(100) | NOT NULL | Город |
| `country` | varchar(100) | NOT NULL, DEFAULT 'Russia' | Страна |
| `createdAt` | timestamptz | NOT NULL, DEFAULT now() | Время создания адреса |
| `updatedAt` | timestamptz | NOT NULL, DEFAULT now() | Время обновления адреса |

---

## 3. Внешние ключи и ON DELETE

| Отношение | FK колонка | Таблица-родитель | ON DELETE | Обоснование |
|-----------|-----------|------------------|-----------|-------------|
| `Restaurant.id` → `Dish.restaurantId` | restaurantId | Dish | CASCADE | При удалении ресторана удаляются все его блюда |
| `User.id` → `Order.userId` | userId | Order | RESTRICT | Заказы клиента не должны удаляться при удалении клиента (AC-03: история сохраняется) |
| `User.id` → `Order.assignedCourierId` | assignedCourierId | Order | SET NULL | При удалении курьера заказы остаются с NULL (AC-03: история сохраняется) |
| `User.id` → `DeliveryAddress.userId` | userId | DeliveryAddress | CASCADE | При удалении клиента удаляются его адреса |
| `Restaurant.id` → `Order.restaurantId` | restaurantId | Order | SET NULL | При удалении ресторана заказы остаются без ресторана (AC-03: история сохраняется) |
| `Order.id` → `OrderItem.orderId` | orderId | OrderItem | CASCADE | При удалении заказа удаляются все позиции |
| `Dish.id` → `OrderItem.dishId` | dishId | OrderItem | RESTRICT | Блюдо не должно удаляться, если есть позиции в заказах |

---

## 4. Индексы

### Первичные ключи (автоматически создаются)
- `Restaurant.id`
- `User.id`
- `Dish.id`
- `Order.id`
- `OrderItem.id`
- `DeliveryAddress.id`

### Индексы на внешние ключи (обязательные)
- `Dish.restaurantId` — индекс для JOIN с ресторанами
- `Order.userId`, `Order.assignedCourierId` — индексы для фильтрации заказов
- `OrderItem.orderId`, `OrderItem.dishId` — индексы для JOIN с заказами и блюдами
- `DeliveryAddress.userId` — индекс для фильтрации адресов по клиенту

### Индексы на часто фильтруемые поля (оптимизация)
- `Restaurant.name` — UNIQUE индекс для AC-05 (уникальность названия)
- `Order.status` — индекс для фильтрации заказов по статусу (курьер видит заказы со статусом 'delivering')
- `Order.createdAt` — индекс для сортировки заказов по дате
- `Dish.isActive` — индекс для фильтрации доступных блюд
- `DeliveryAddress.city`, `DeliveryAddress.country` — индексы для географической фильтрации

### Индексы составные (для сложных запросов)
- `Order(restaurantId, status)` — для фильтрации заказов ресторана по статусу
- `OrderItem(orderId, dishId)` — для получения позиций заказа с блюдами
- `User(role, email)` — для поиска пользователей по роли и email

---

## 5. Ключевые решения

### Фиксация цены в OrderItem.priceAtOrder
- **Проблема**: AC-01 и EC-01 требуют, чтобы цена в заказе была зафиксирована на момент оформления
- **Решение**: В таблице `OrderItem` добавляем колонку `priceAtOrder` (numeric(10,2))
- **Обоснование**: При изменении цены блюда в таблице `Dish.price` цена в уже оформленных заказах не меняется
- **Расчёт общей суммы**: `totalPrice` в таблице `Order` рассчитывается как сумма `(priceAtOrder × quantity)` для всех позиций заказа, пересчитывается на бэкенде
- **Важно**: CHECK constraint `CHECK (totalPrice > 0)` не защищает от пустого OrderItem — нужно дополнительно проверять, что `OrderItem` содержит хотя бы одну позицию

### Статусы заказов (enum)
- **Проблема**: AC-02 требует строго определённый набор статусов
- **Решение**: Использовать PostgreSQL enum тип для колонки `status` в таблице `Order`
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
- **Решение**: ON DELETE SET NULL для FK `assignedCourierId` в таблице `Order`
- **Обоснование**: Заказы остаются привязаны к пользователю, но без назначенного курьера

### Удаление ресторана
- **Проблема**: Нужно определить поведение при удалении ресторана
- **Решение**: ON DELETE SET NULL для FK `restaurantId` в таблице `Order`
- **Обоснование**: При удалении ресторана заказы остаются с NULL restaurantId (AC-03: история сохраняется)

### Расчёт общей суммы заказа
- **Проблема**: AC-04 требует валидации totalPrice > 0
- **Решение**: 
  - `totalPrice` в таблице `Order` — вычисляемое поле, пересчитывается на бэкенде
  - При создании заказа: `SUM(priceAtOrder × quantity)` по всем позициям
  - При изменении цены блюда: пересчитывается только `totalPrice` заказа, цена в позициях не меняется
- **Важно**: Нужно проверять, что `OrderItem` содержит хотя бы одну позицию (не пустой заказ)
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
  admin
}

// Таблица Restaurant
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

// Таблица User (клиенты, курьеры и админы)
model User {
  id             BigInt                       @id @default(autoincrement())
  email          String                       @unique
  passwordHash   String
  role           UserRole                     // 'client' или 'courier' или 'admin'
  createdAt      DateTime                     @default(now())
  updatedAt      DateTime                     @updatedAt
  
  orders         Order[]                      // Заказы клиента/курьера
  addresses      DeliveryAddress[]             // Адреса доставки

  assignedOrders Order[]                       @relation("AssignedOrder")
  
  @@index([role, email])                     // Поиск пользователей по роли и email
}

// Таблица Dish (блюды)
model Dish {
  id             BigInt                       @id @default(autoincrement())
  restaurantId   BigInt                       // FK к Restaurant
  name           String
  description    String?
  price          Decimal                      // numeric(10,2)
  isActive       Boolean                      @default(true)
  createdAt      DateTime                     @default(now())
  updatedAt      DateTime                     @updatedAt
  
  restaurant     Restaurant                   @relation(fields: [restaurantId], references: [id])
  orderItems     OrderItem[]                  // Позиции в заказах
  
  @@unique([restaurantId, name])             // Уникальность названия в ресторане
  @@index([restaurantId])                    // Индекс на FK restaurantId
}

// Таблица Order (заказы)
model Order {
  id                    BigInt                       @id @default(autoincrement())
  restaurantId          BigInt?                     // FK к Restaurant (SET NULL при удалении ресторана)
  userId                BigInt                      // FK к User (RESTRICT — нельзя удалить клиента с заказами)
  deliveryAddressId     BigInt                      // FK к DeliveryAddress
  assignedCourierId     BigInt?                     // FK к User (SET NULL при удалении курьера)
  status                OrderStatus                 @default(awaiting_payment)
  totalPrice            Decimal                    // numeric(10,2)
  createdAt             DateTime                   @default(now())
  updatedAt             DateTime                   @updatedAt
  
  restaurant            Restaurant?                @relation(fields: [restaurantId], references: [id], onDelete: SetNull)
  user                  User                       @relation(fields: [userId], references: [id], onDelete: Restrict)
  deliveryAddress       DeliveryAddress             @relation(fields: [deliveryAddressId], references: [id])
  assignedCourier       User?                      @relation("AssignedOrder", fields: [assignedCourierId], references: [id], onDelete: SetNull)
  orderItems            OrderItem[]                 // Позиции заказа
  
  @@index([restaurantId, status])             // Фильтрация заказов ресторана по статусу
  @@index([status])                           // Фильтрация по статусу (для курьера)
  @@index([userId])                           // Индекс на userId
}

// Таблица OrderItem (позиции заказов)
model OrderItem {
  id              BigInt                       @id @default(autoincrement())
  orderId         BigInt                       // FK к Order (CASCADE)
  dishId          BigInt                       // FK к Dish (RESTRICT)
  quantity        Int                          // integer > 0
  priceAtOrder    Decimal                      // numeric(10,2) — цена на момент заказа
  createdAt       DateTime                     @default(now())
  
  order           Order                        @relation(fields: [orderId], references: [id])
  dish            Dish                         @relation(fields: [dishId], references: [id])
  
  @@index([orderId, dishId])                  // Получение позиций заказа
  @@index([orderId])                          // Индекс на orderId
}

// Таблица DeliveryAddress (адреса доставки)
model DeliveryAddress {
  id              BigInt                       @id @default(autoincrement())
  userId          BigInt                       // FK к User (CASCADE)
  street          String
  houseNumber     String
  apartment       String?
  city            String
  country         String                       @default("Russia")
  createdAt       DateTime                     @default(now())
  updatedAt       DateTime                     @updatedAt
  
  user            User                         @relation(fields: [userId], references: [id])
  orders          Order[]                      // Заказы с этим адресом
  
  @@index([userId])                           // Индекс на userId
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
- Добавить UNIQUE constraint на колонку `name` в таблице `Restaurant`

---

## 8. Валидация на уровне приложения (NestJS)

### Guards/Validators
- **OrderStatusGuard**: Проверка допустимого статуса при изменении (AC-02)
  ```typescript
  const ALLOWED_STATUSES: OrderStatus[] = [
    'awaiting_payment', 'paid', 'accepted', 
    'delivering', 'delivered', 'closed'
  ];
  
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

- **AdminGuard**: Проверка роли пользователя (`role === 'admin'`) для операций создания/редактирования ресторанов и блюд.
  - Применяется к эндпоинтам:
    - `POST /restaurants`, `PUT /restaurants/:id`, `DELETE /restaurants/:id`
    - `POST /dishes`, `PUT /dishes/:id`, `DELETE /dishes/:id`
  

- **OrderTotalPriceValidator**: Проверка totalPrice > 0 (AC-04)
- **RestaurantNameUniqueValidator**: Проверка уникальности названия ресторана (AC-05)
- **OrderItemsNotEmptyValidator**: Проверка, что OrderItem содержит хотя бы одну позицию

### Services
- **OrderService**: 
  - При создании заказа: пересчитать totalPrice из OrderItem
  - Проверить доступность блюд перед добавлением в заказ (US-01)
  - Проверка, что OrderItem не пустой
  
- **CourierService**: 
  - При назначении курьера: проверить статус заказа (только 'delivering')

- **RestaurantService**:
  - При создании ресторана: проверить уникальность названия (AC-05), проверить роль администратора
  
- **DishService**:
  - При создании блюда: проверить, что ресторан существует и активен, проверить роль администратора
---

## 9. Тесты

### Юнит-тесты (backend)
- **OrderService.createOrder**: проверка пересчёта totalPrice, валидация цены
- **OrderService.updateStatus**: проверка допустимых переходов статусов (AC-02)
- **RestaurantService.create**: проверка уникальности названия (AC-05)

### Интеграционные тесты
- **US-01**: Клиент оформляет заказ с несколькими блюдами
- **US-02**: Проверка расчёта totalPrice при изменении цены блюда (EC-01)
- **US-03**: Курьер принимает заказ, статус меняется на 'delivering'
- **AC-02**: Попытка установить недопустимый статус — отклоняется
- **AC-03**: Удаление курьера, проверка что заказы остаются в истории
- **AC-04**: Попытка создать заказ с пустым OrderItem — отклоняется

---

## 10. Риски и ограничения

### Риски
- **Конкурентные обновления**: одновременное изменение цены блюда может привести к несогласованности totalPrice
  - **Митигация**: использовать транзакции, оптимистичные блокировки
- **Удаление курьера**: может привести к зависшим заказам со статусом 'delivering' без курьера
  - **Митигация**: триггер или job для переназначения заказа

### Ограничения
- **Производительность**: при большом количестве OrderItem расчёт totalPrice может быть дорогим
  - **Митигация**: материализованная вычисляемая колонка totalPrice с периодической синхронизацией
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

### Функции маппинга статусов (TypeScript)

```typescript
// Из русского в DB значение
export function statusToDbValue(russian: string): OrderStatus | null {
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
export function dbValueToStatus(db: OrderStatus): string {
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