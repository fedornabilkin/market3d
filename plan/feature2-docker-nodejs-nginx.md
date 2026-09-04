# План: Docker для backend, frontend и nginx

## Статус на 2026-09-04

**Частично реализовано.** Backend Dockerfile, PostgreSQL/backend services, nginx-конфигурация и Makefile присутствуют. Сквозной production-сценарий пока не готов.

Осталось:

- [ ] добавить `frontend/Dockerfile` с production build;
- [ ] включить сервис `nginx` в `docker-compose.yml`;
- [ ] включить зависимость backend от healthcheck PostgreSQL;
- [ ] проверить `docker compose build`, `up`, `/health`, SPA fallback и `/api` proxy;
- [ ] описать обязательные env-переменные и сценарий первого запуска.

## Исходные требования

Добавь docker
Контейнер с nodejs для бэкенда
Контейнер с nginx для фронтенда и бэкенда
nginx должен поддерживать gzip и скрывать свою версию
Добавь Makefile с основными командами
