# Выкладка frontend на production

Этот сценарий разворачивает только статику frontend на отдельный VPS:

- GitHub Actions выполняет тесты и `vite build`;
- на сервер передаётся только содержимое `frontend/dist`;
- nginx продолжает обслуживать `/var/www/vsqr.ru`;
- конфигурация nginx и proxy-маршруты во время релиза не меняются;
- Docker, Node.js и исходный код проекта на frontend-сервере не нужны.

Workflow запускает проверки для pull request. После push в `master` или ручного `workflow_dispatch` успешная сборка автоматически публикуется на frontend-VPS.

## Файлы сценария

- `.github/workflows/node.js.yml` — frontend CI и доставка;
- `deploy/frontend-deploy.sh` — проверка, публикация и rollback на VPS;
- `deploy/nginx/vsqr.ru.conf.example` — пример отдельной конфигурации nginx.

## 1. Подготовить frontend-VPS

Для одной статики достаточно 1 vCPU, 512 МБ–1 ГБ RAM и 10–20 ГБ диска. На Ubuntu установите необходимые пакеты:

~~~bash
sudo apt update
sudo apt install -y nginx rsync curl
~~~

Создайте пользователя и каталоги:

~~~bash
sudo adduser --disabled-password --gecos '' deploy
sudo install -d -o deploy -g deploy -m 0750 \
  /opt/vsqr-frontend/incoming \
  /opt/vsqr-frontend/releases
sudo install -d -o deploy -g www-data -m 02755 /var/www/vsqr.ru
~~~

Если `/var/www/vsqr.ru` уже существует, сохраните резервную копию и дайте пользователю `deploy` право обновлять только этот каталог:

~~~bash
sudo cp -a /var/www/vsqr.ru "/var/www/vsqr.ru.backup-$(date +%Y%m%d-%H%M%S)"
sudo chown -R deploy:www-data /var/www/vsqr.ru
sudo find /var/www/vsqr.ru -type d -exec chmod 0755 {} +
sudo find /var/www/vsqr.ru -type f -exec chmod 0644 {} +
~~~

Проверьте от имени `deploy`:

~~~bash
sudo -u deploy test -w /var/www/vsqr.ru
sudo -u deploy test -w /opt/vsqr-frontend
curl -I https://vsqr.ru/
~~~

При первом автоматическом релизе текущее содержимое web-root само копируется в `/opt/vsqr-frontend/releases/pre-automation-*`. Оно используется для rollback, если новая версия не пройдёт health check.

## 2. Настроить nginx

Механизм релиза не перезаписывает nginx. В действующем vhost должны оставаться:

~~~nginx
root /var/www/vsqr.ru;
index index.html;

location / {
    try_files $uri $uri/ /index.html;
}
~~~

Frontend уже обращается к API относительным URL `/api`. Поэтому адрес backend задаётся только через `proxy_pass` на frontend-nginx и не попадает в JavaScript bundle.

Пример для `/api`, `/ws` и двух дополнительных маршрутов находится в [`deploy/nginx/vsqr.ru.conf.example`](./nginx/vsqr.ru.conf.example). Замените:

- `BACKEND_IP` — IP второго VPS;
- `API_PORT` и `WS_PORT` — реальные порты API и WebSocket;
- `EXTRA_ONE_PATH` / `EXTRA_TWO_PATH` и соответствующие порты — реальные дополнительные маршруты.

После ручного изменения конфигурации:

~~~bash
sudo nginx -t
sudo systemctl reload nginx
~~~

Для HTTPS сохраните существующие `listen 443 ssl`, сертификаты и redirect с HTTP. Они не являются частью frontend-релиза.

## 3. Создать SSH-ключ

На доверенной локальной машине:

~~~bash
ssh-keygen -t ed25519 -C github-actions-vsqr-frontend -f ./github-actions-vsqr-frontend
ssh-copy-id -i ./github-actions-vsqr-frontend.pub -p 22 deploy@FRONTEND_SERVER
~~~

Проверьте доступ:

~~~bash
ssh -i ./github-actions-vsqr-frontend -p 22 deploy@FRONTEND_SERVER \
  'command -v rsync && test -w /var/www/vsqr.ru && test -w /opt/vsqr-frontend'
~~~

Получите host key и отдельно сверьте его fingerprint:

~~~bash
ssh-keyscan -p 22 FRONTEND_SERVER
~~~

## 4. Настроить GitHub

В репозитории GitHub откройте `Settings → Environments` и создайте environment `production-frontend`.

Добавьте в него secrets:

| Secret | Значение |
|---|---|
| `FRONTEND_DEPLOY_HOST` | IP или DNS frontend-VPS |
| `FRONTEND_DEPLOY_PORT` | SSH-порт, обычно `22` |
| `FRONTEND_DEPLOY_USER` | `deploy` |
| `FRONTEND_DEPLOY_SSH_KEY` | полное содержимое приватного SSH-ключа |
| `FRONTEND_DEPLOY_KNOWN_HOSTS` | проверенная строка `ssh-keyscan` |

Добавьте environment variables:

| Variable | Значение |
|---|---|
| `FRONTEND_HEALTHCHECK_URL` | публичный origin без пути: `https://vsqr.ru` |

Workflow добавляет в каждый релиз `deploy-version.txt` с SHA коммита. После публикации VPS запрашивает `https://vsqr.ru/deploy-version.txt?deploy=<sha>`, следует максимум по трём redirect и сравнивает ответ с ожидаемым SHA. Это проверяет именно новую версию через production-хост.

Публичные build-time параметры можно добавить в `Settings → Secrets and variables → Actions → Variables`:

| Variable | Назначение |
|---|---|
| `VITE_NODERED_HOST` | внешний Node-RED host, если он используется |
| `VITE_YM_ID` | идентификатор Яндекс Метрики |

`VITE_NODE_ENV=production` уже задан в workflow. Любое значение `VITE_*` попадает в публичный frontend bundle, поэтому секреты в таких переменных хранить нельзя.

Для ветки `master` рекомендуется потребовать проверку `Frontend checks`. Для environment можно включить required reviewer.

## 5. Первый релиз

Сделайте push в `master` либо запустите workflow `Frontend CI and production deploy` вручную. Серверный скрипт:

1. Проверит SHA-256 архива и безопасность путей.
2. Распакует релиз в `/opt/vsqr-frontend/releases/<commit-sha>`.
3. Опубликует файлы через `rsync --delete-after --delay-updates`, удаляя старые hashed assets после переноса новых.
4. Сохранит каталог `.well-known`, если он используется ACME.
5. Запросит `deploy-version.txt` через `https://vsqr.ru` и сверит SHA релиза.
6. При ошибке восстановит предыдущий набор статических файлов.

Проверка на сервере:

~~~bash
cat /opt/vsqr-frontend/releases/.current
curl --fail https://vsqr.ru/deploy-version.txt
ls -la /var/www/vsqr.ru
~~~

## 6. Ограничения

- Workflow не управляет nginx, TLS, DNS или firewall.
- Файлы в `/var/www/vsqr.ru`, которых нет в новом `dist`, удаляются, кроме `.well-known`.
- Старые releases автоматически не очищаются — retention следует добавить после оценки свободного места.
- Точные proxy routes и порты нужно подставить в nginx один раз после получения окончательной схемы backend.
