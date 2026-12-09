# Практическая работа № 14

Подготовка релиза API. Тихомиров Иван, ЭФБО-06-25, вариант 14. Версия 1.0.0.

## Запуск

Скопировать .env.example в .env и задать пароль PostgreSQL для учебного окружения. Запустить `docker compose up --build --wait`, затем `docker compose ps`. Локальный API использует порт 5505. `npm run smoke` проверяет liveness, readiness и чтение задач. Альтернативный локальный запуск — `npm ci`, `npm run db:prepare`, `npm start` с DATABASE_URL.

## Релиз

Liveness подтверждает, что HTTP-процесс доступен, readiness проверяет PostgreSQL и возвращает 503 при его отказе. GET /api/health возвращает время работы и потребление памяти. Запрос и строка журнала связываются через X-Request-Id. Query, пароль и cookie в журнале не раскрываются. При SIGTERM новые подключения прекращаются, затем закрывается пул.

Вариант 14 включает читаемый текст в development и однострочный JSON в production. Автоматический тест проверяет оба формата и маскирование чувствительных ключей. Локально пройдены 56 проверок качества и два теста PostgreSQL. Production-режим проверен с локальной БД. Получен HTTP 200 и JSON-журнал с совпадающим идентификатором.

В GitHub Actions контейнеры API и PostgreSQL запустились со статусом healthy. Smoke-проверка прошла. GET /api/health вернул HTTP 200, статус ok и метрики процесса. Идентификатор X-Request-Id совпал с идентификатором в журнале контейнера. Эксплуатация и сценарий демонстрации описаны в docs.

[Успешный запуск GitHub Actions](https://github.com/dizzy-go/tip-js-practices/actions/runs/48283399500).

[Тег релиза practice-14-v1.0.0](https://github.com/dizzy-go/tip-js-practices/tree/practice-14-v1.0.0).
