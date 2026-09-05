# План: автоматический деплой frontend из GitHub на VPS

## Статус на 2026-09-05

**Код frontend-деплоя подготовлен; настройка GitHub/VPS и production-приёмка не выполнены.**

Новые ограничения:

- frontend и backend работают на разных VPS;
- frontend-VPS использует системный nginx и статику из `/var/www/vsqr.ru`;
- `/api`, `/ws` и дополнительные маршруты nginx проксирует на backend-VPS по отдельным портам;
- текущий этап не меняет и не выкатывает backend;
- Docker на frontend-VPS не используется.

Инструкция: [`deploy/README.md`](../deploy/README.md).

## Реализованный поток

~~~text
push/master или workflow_dispatch
        |
        v
GitHub Actions
  npm ci -> tests -> vite build -> artifact -> tar.gz + SHA-256
                                               |
                                               v SSH/SCP
frontend VPS
  /opt/vsqr-frontend/releases/<commit-sha>
                         |
                         v rsync
  /var/www/vsqr.ru -> system nginx -> browser
                         |
                         +-> /api, /ws, ... -> backend VPS
~~~

## Что подготовлено

- [x] Workflow выполняется из `frontend` на Node.js 22.
- [x] Pull request запускает тесты и build без production-деплоя.
- [x] Push в `master` и `workflow_dispatch` публикуют frontend.
- [x] В artifact входит только готовый `frontend/dist`.
- [x] Release привязан к commit SHA и проверяется по SHA-256.
- [x] SSH host key проверяется, параллельные релизы сериализуются.
- [x] На VPS сохраняются неизменяемые каталоги releases.
- [x] Перед первым релизом сохраняется существующее содержимое web-root.
- [x] Публикация использует `rsync --delete-after --delay-updates`.
- [x] `.well-known` сохраняется для ACME.
- [x] Healthcheck запрашивает через production-хост release marker и сверяет SHA.
- [x] При failed healthcheck возвращается предыдущая статика.
- [x] Добавлена инструкция GitHub/VPS.
- [x] Добавлен nginx-шаблон для разных upstream-портов.

## Оставшиеся задачи

### Настроить frontend-VPS

- [ ] Установить/проверить nginx, rsync и curl.
- [ ] Создать пользователя `deploy`.
- [ ] Подготовить `/opt/vsqr-frontend`.
- [ ] Передать пользователю `deploy` права только на `/var/www/vsqr.ru` и deploy-каталог.
- [ ] Проверить доступность `https://vsqr.ru` с frontend-VPS.

### Зафиксировать proxy-схему

- [ ] Получить IP backend-VPS.
- [ ] Получить порт и ожидаемый URI для `/api`.
- [ ] Получить порт, URI и протокол для `/ws`.
- [ ] Перечислить ещё два proxy-маршрута и их порты.
- [ ] Уточнить, должен ли nginx сохранять исходный URI или срезать prefix.
- [ ] Подставить данные в `deploy/nginx/vsqr.ru.conf.example`.
- [ ] Выполнить `nginx -t` и reload отдельно от frontend-релиза.

### Настроить GitHub

- [ ] Создать environment `production-frontend`.
- [ ] Добавить пять `FRONTEND_DEPLOY_*` secrets.
- [ ] При необходимости добавить публичные `VITE_NODERED_HOST` и `VITE_YM_ID`.
- [ ] Включить required check `Frontend checks` для `master`.
- [ ] При необходимости включить required reviewer.

### Принять первый релиз

- [ ] Выполнить workflow.
- [ ] Проверить главную страницу и SPA fallback.
- [ ] Проверить cache headers и загрузку JS/CSS/WASM.
- [ ] Проверить `/api` и `/ws` через production-домен.
- [ ] Проверить оба дополнительных proxy-маршрута.
- [ ] Выполнить второй релиз и подтвердить rollback тестовым сбоем healthcheck.
- [ ] Определить retention для `/opt/vsqr-frontend/releases`.

## Критерии готовности

- [x] Frontend собирается вне production-сервера.
- [x] На VPS доставляется только проверенный `dist` конкретного SHA.
- [x] Деплой не требует Docker, Node.js, Git или backend-кода.
- [x] Действующий nginx-конфиг не перезаписывается workflow.
- [x] Есть backup первой версии и application rollback.
- [ ] Точные upstream IP/ports подтверждены.
- [ ] Первый и повторный production-деплой прошли успешно.
- [ ] API/WS и дополнительные маршруты проверены через `vsqr.ru`.

План переносится в `plan/done` после production-приёмки frontend и проверки rollback.
