# План перехода на db-migrate для управления миграциями БД

## Цель
Переход с ручных SQL миграций на автоматизированную систему db-migrate для управления схемой базы данных с версионированием и автоматическим применением при запуске приложения.

## Структура миграций

### Организация файлов миграций
```
backend/
├── migrations/
│   ├── sqls/
│   │   ├── 001-create-users-table.up.sql
│   │   ├── 001-create-users-table.down.sql
│   │   ├── 002-create-addresses-table.up.sql
│   │   ├── 002-create-addresses-table.down.sql
│   │   ├── 003-create-printers-table.up.sql
│   │   ├── 003-create-printers-table.down.sql
│   │   ├── 004-create-orders-table.up.sql
│   │   ├── 004-create-orders-table.down.sql
│   │   ├── 005-create-order-files-table.up.sql
│   │   ├── 005-create-order-files-table.down.sql
│   │   ├── 006-create-order-messages-table.up.sql
│   │   └── 006-create-order-messages-table.down.sql
│   └── 20260105175929-create-users.js (опционально, для JS миграций)
├── database.json (конфигурация db-migrate)
└── src/
    └── services/
        └── migrate.js (сервис для запуска миграций)
```

## Установка и настройка

### 1. Установка зависимостей

Добавить в `backend/package.json`:
```json
{
  "dependencies": {
    "db-migrate": "^1.0.0",
    "db-migrate-pg": "^1.5.0"
  },
  "scripts": {
    "migrate:up": "db-migrate up",
    "migrate:down": "db-migrate down",
    "migrate:create": "db-migrate create",
    "migrate:reset": "db-migrate reset",
    "migrate:status": "db-migrate status"
  }
}
```

### 2. Конфигурация database.json

Создать файл `backend/database.json`:
```json
{
  "defaultEnv": "development",
  "development": {
    "driver": "pg",
    "user": { "ENV": "DB_USER" },
    "password": { "ENV": "DB_PASSWORD" },
    "host": { "ENV": "DB_HOST" },
    "database": { "ENV": "DB_NAME" },
    "port": { "ENV": "DB_PORT" },
    "schema": "public"
  },
  "production": {
    "driver": "pg",
    "user": { "ENV": "DB_USER" },
    "password": { "ENV": "DB_PASSWORD" },
    "host": { "ENV": "DB_HOST" },
    "database": { "ENV": "DB_NAME" },
    "port": { "ENV": "DB_PORT" },
    "schema": "public"
  },
  "test": {
    "driver": "pg",
    "user": { "ENV": "DB_USER" },
    "password": { "ENV": "DB_PASSWORD" },
    "host": { "ENV": "DB_HOST" },
    "database": { "ENV": "DB_NAME_TEST" },
    "port": { "ENV": "DB_PORT" },
    "schema": "public"
  }
}
```

### 3. Переменные окружения (.env)

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=marketplace
DB_USER=postgres
DB_PASSWORD=postgres

# Migration Environment
NODE_ENV=development

# Application
PORT=3000
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=7d
UPLOAD_DIR=./uploads
```

## Структура миграций по моделям

### Миграция 001: Users
- **Файл**: `001-create-users-table.up.sql`
- **Описание**: Создание таблицы users с полями id, email, password_hash, password_salt, created_at, updated_at
- **Индексы**: idx_users_email

### Миграция 002: Addresses
- **Файл**: `002-create-addresses-table.up.sql`
- **Описание**: Создание таблицы addresses для хранения адресов пользователей и принтеров
- **Индексы**: idx_addresses_user_id, idx_addresses_printer_id

### Миграция 003: Printers
- **Файл**: `003-create-printers-table.up.sql`
- **Описание**: Создание таблицы printers с полем user_id (не owner_id)
- **Индексы**: idx_printers_user_id, idx_printers_state

### Миграция 004: Orders
- **Файл**: `004-create-orders-table.up.sql`
- **Описание**: Создание таблицы orders с полем user_id (не customer_id), без printer_id, с полем state (не status)
- **Индексы**: idx_orders_user_id, idx_orders_state

### Миграция 005: Order Files
- **Файл**: `005-create-order-files-table.up.sql`
- **Описание**: Создание таблицы order_files для хранения файлов заказов
- **Индексы**: idx_order_files_order_id

### Миграция 006: Order Messages
- **Файл**: `006-create-order-messages-table.up.sql`
- **Описание**: Создание таблицы order_messages для сообщений по заказам
- **Индексы**: idx_order_messages_order_id

## Сервис миграций

### Создать `backend/src/services/migrate.js`:

```javascript
import dbmigrate from 'db-migrate';
import dotenv from 'dotenv';

dotenv.config();

export const runMigrations = async () => {
  try {
    const dbm = dbmigrate.getInstance(true, {
      env: process.env.NODE_ENV || 'development',
      config: './database.json',
      cwd: process.cwd(),
    });

    await dbm.up();
    console.log('Migrations applied successfully');
  } catch (error) {
    console.error('Migration error:', error);
    throw error;
  }
};
```

### Интеграция в app.js

Добавить в начало `backend/src/app.js` (перед запуском сервера):

```javascript
import { runMigrations } from './services/migrate.js';

// Запуск миграций перед стартом сервера
runMigrations()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Failed to run migrations:', error);
    process.exit(1);
  });
```

## Команды package.json

```json
{
  "scripts": {
    "start": "node src/app.js",
    "dev": "node --watch src/app.js",
    "migrate:up": "db-migrate up",
    "migrate:down": "db-migrate down",
    "migrate:create": "db-migrate create",
    "migrate:reset": "db-migrate reset",
    "migrate:status": "db-migrate status",
    "migrate:up:users": "db-migrate up 001",
    "migrate:down:users": "db-migrate down 001"
  }
}
```

## Примеры миграций

### 001-create-users-table.up.sql
```sql
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    password_salt VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
```

### 001-create-users-table.down.sql
```sql
DROP INDEX IF EXISTS idx_users_email;
DROP TABLE IF EXISTS users;
```

## Порядок выполнения

1. Установить зависимости: `npm install db-migrate db-migrate-pg`
2. Создать `database.json` с конфигурацией
3. Обновить `.env` с переменными БД
4. Создать директорию `migrations/sqls/`
5. Создать миграции для каждой модели (001-006)
6. Создать сервис `migrate.js`
7. Интегрировать запуск миграций в `app.js`
8. Протестировать: `npm run migrate:up`
9. Удалить старые SQL файлы из `database/` (после проверки)

## Преимущества

- Автоматическое применение миграций при запуске
- Версионирование схемы БД
- Откат миграций (down)
- Отслеживание статуса миграций
- Разделение миграций по моделям
- Безопасное применение изменений

## Важные замечания

- Миграции применяются автоматически при каждом запуске приложения
- В production рекомендуется отключить автоматический запуск и применять миграции вручную
- Всегда создавайте down-миграции для возможности отката
- Тестируйте миграции на тестовой БД перед применением в production
