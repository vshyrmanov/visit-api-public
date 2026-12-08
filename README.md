# visit-api

Бекенд для застосунку ВІЗИТ / VISIT.

Поточний етап: **авторизація**, **керування користувачами** (лише для суперадміна),
**довідник «Мета візиту»**, **візити**, **клієнти** і журнал **«Активність»**.

## Стек

- Node.js 22, Express 5, TypeScript
- MongoDB (Atlas) + Mongoose
- JWT у httpOnly-куках: access (15 хв) + refresh (7 днів)
- Zod для валідації запитів і змінних оточення
- bcryptjs, helmet, cors, express-rate-limit

## Запуск

Потрібен Node.js 22.9 або новіший.

### 1. Налаштувати MongoDB Atlas

1. Створити безкоштовний кластер M0 на https://cloud.mongodb.com
2. **Database Access** → додати користувача бази з логіном і паролем
3. **Network Access** → додати свою IP-адресу (або `0.0.0.0/0` лише на час розробки)
4. **Database → Connect → Drivers** → скопіювати рядок підключення

### 2. Заповнити `.env`

```bash
cp .env.example .env
```

- `MONGODB_URI` — рядок з Atlas. Підставте пароль і додайте назву бази `visit`
  після `.mongodb.net/`.
- `JWT_ACCESS_SECRET` і `JWT_REFRESH_SECRET` — два **різні** випадкові рядки.
  Згенерувати кожен:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

Якщо чогось бракує, сервер при старті покаже, яка саме змінна невірна.

### 3. Встановити залежності і створити superadmin

```bash
npm install
npm run seed
```

### Після оновлення до версії з клієнтами

Один раз розкласти наявні візити по клієнтах:

```bash
npm run migrate:clients
```

Скрипт безпечно запускати повторно: візити з уже призначеним клієнтом пропускаються.

### 4. Запустити

```bash
npm run dev
```

Перевірка: http://localhost:4000/api/health має повернути `{"status":"ok","db":"up",...}`.

## Скрипти

| Команда         | Що робить                                         |
| --------------- | ------------------------------------------------- |
| `npm run dev`   | Дев-сервер з перезапуском при зміні файлів        |
| `npm run seed`  | Створює superadmin з даних у `.env`               |
| `npm run migrate:clients` | Розкладає наявні візити по клієнтах     |
| `npm run build` | Компіляція в `dist/`                              |
| `npm start`     | Запуск зібраної версії                            |
| `npm run check` | Лише перевірка типів                              |
| `npm run lint`  | ESLint                                            |

## API

Усі відповіді — JSON. Помилки завжди в одному форматі:

```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Невірний логін або пароль" } }
```

Фронтенд орієнтується на `code`, `message` — для людини, яка дебажить.

| Метод | Шлях                | Доступ      | Тіло                    | Відповідь                        |
| ----- | ------------------- | ----------- | ----------------------- | -------------------------------- |
| GET   | `/api/health`       | усі         | —                       | `{ status, db, uptimeSec }`      |
| POST  | `/api/auth/login`   | усі         | `{ login, password }`   | `{ user }` + куки з токенами     |
| POST  | `/api/auth/refresh` | refresh-кука | —                      | `{ user }` + нова пара токенів   |
| POST  | `/api/auth/logout`  | усі         | —                       | `204`, куки видалено             |
| GET   | `/api/auth/me`      | access-кука | —                       | `{ user }`                       |

`user` = `{ id, login, role, fullName, position }`.

### Користувачі

Усі маршрути — лише для `superadmin`. Суперадміни у відповідях не з'являються,
їх не можна змінити чи деактивувати через API.

| Метод  | Шлях              | Тіло                                               | Відповідь          |
| ------ | ----------------- | -------------------------------------------------- | ------------------ |
| GET    | `/api/users`      | —                                                  | `{ users }`        |
| GET    | `/api/users/:id`  | —                                                  | `{ user }`         |
| POST   | `/api/users`      | `{ login, password, role, fullName, position }`    | `201 { user }`     |
| PATCH  | `/api/users/:id`  | будь-яка частина полів вище                        | `{ user }`         |
| DELETE | `/api/users/:id`  | —                                                  | `204`              |

- `role` — одна з `manager`, `executor`, `participant`.
- `user` тут додатково має `createdAt` і `updatedAt`.
- `login` — латиниця, цифри, `.` `-` `_`, від 3 символів. `password` — від 8 символів.
- **DELETE — це деактивація.** Запис лишається в базі з позначкою, коли і хто
  його деактивував. Логін деактивованого користувача лишається зайнятим.
- Зміна пароля, зміна ролі або деактивація завершують усі сесії користувача.

### Мета візиту

| Метод  | Шлях                 | Доступ                  | Тіло       | Відповідь         |
| ------ | -------------------- | ----------------------- | ---------- | ----------------- |
| GET    | `/api/purposes`      | усі авторизовані        | —          | `{ purposes }`    |
| POST   | `/api/purposes`      | `superadmin`, `manager` | `{ name }` | `201 { purpose }` |
| PATCH  | `/api/purposes/:id`  | `superadmin`, `manager` | `{ name }` | `{ purpose }`     |
| DELETE | `/api/purposes/:id`  | `superadmin`, `manager` | —          | `204`             |

- `purpose` = `{ id, name, isArchived }`. Список — лише діючі, за українською абеткою.
- Назва унікальна серед діючих без урахування регістру: «Довідка» і «довідка» — дублікат.
  Зайві пробіли всередині згортаються в один.
- **DELETE — це архівація.** Мета зникає з вибору, але візити, які вже її мають,
  і далі показують назву. Після архівації можна створити нову з тією самою назвою.
- Перейменування змінює назву і в уже створених візитах: вони посилаються на id.

### Візити

| Метод  | Шлях              | Доступ                                | Відповідь                                       |
| ------ | ----------------- | ------------------------------------- | ----------------------------------------------- |
| GET    | `/api/visits`     | усі авторизовані                      | `{ items, page, limit, total, totalPages }`     |
| GET    | `/api/visits/:id` | усі авторизовані                      | `{ visit }`                                     |
| POST   | `/api/visits`     | `superadmin`, `manager`, `executor`   | `201 { visit }`                                 |
| PATCH  | `/api/visits/:id` | `superadmin`, `manager`, `executor`   | `{ visit }` — лише передані поля                |
| DELETE | `/api/visits/:id` | `superadmin`, `manager`, `executor`   | `204` — м'яке видалення                         |

Параметри списку: `page` (з 1), `limit` (до 100, за замовчуванням 30),
`q` — пошук за ПІБ, єАйді і телефоном, `sort` — `visitDate` | `receiveDate` |
`name` | `createdAt`, `order` — `asc` | `desc`.

Поля візиту:

| Поле          | Тип                              | Обов'язкове |
| ------------- | -------------------------------- | ----------- |
| `lastName`, `firstName` | літери, апостроф, дефіс, до 60 | так |
| `middleName`  | те саме                          | ні          |
| `birthDate`   | `YYYY-MM-DD`, не в майбутньому   | так         |
| `eid`         | рівно 10 цифр                    | ні          |
| `phone`       | E.164, напр. `+380671234567`     | ні          |
| `visitDate`   | `YYYY-MM-DD`                     | так         |
| `purposes`    | масив id з довідника, від 1      | так         |
| `receiveDate` | `YYYY-MM-DD`, не раніше `visitDate` (запланована) | ні |
| `status`      | `in_progress` \| `ready` \| `issued` | ні, за замовчуванням `in_progress` |
| `notes`       | текст до 1000 символів           | ні          |

Порожній рядок у необов'язковому полі = `null`, тобто «очистити».

**Календарні дати — рядки `YYYY-MM-DD`, а не `Date`.** Дата візиту — це день,
а не мить часу. `Date` зберігається в UTC, і «30 листопада 00:00 у Києві» в UTC
вже 29 листопада. «Сьогодні» для перевірок рахується за Києвом.

**Журнал «Активність».** Кожне створення, редагування і видалення візиту
керівником чи виконавцем записується разом з повними знімками візиту до і після
зміни та списком змінених полів. Дії суперадміна не записуються. Зміна і запис
у журналі йдуть **в одній транзакції MongoDB**: або обидва, або жодного.
Транзакції потребують replica set — Atlas це має, локальний одиночний `mongod` — ні.

### Клієнти

| Метод | Шлях | Доступ | Відповідь |
| ----- | ---- | ------ | --------- |
| GET   | `/api/clients?page&limit&q` | усі авторизовані | `{ items, page, limit, total, totalPages }` |
| GET   | `/api/clients/match?eid&lastName&firstName&birthDate` | `superadmin`, `manager`, `executor` | `{ matches }` |
| GET   | `/api/clients/:id` | усі авторизовані | `{ client }` |
| PATCH | `/api/clients/:id` | `superadmin`, `manager`, `executor` | `{ client }` |

`client` = `{ id, lastName, firstName, middleName, fullName, birthDate, eid, phone, createdAt, updatedAt }`.

**Клієнт — джерело даних особи.** У кожному візиті лежить копія ПІБ, дати
народження, єАйді і телефону — для таблиці, пошуку і сортування візитів.
`PATCH /api/clients/:id` в одній транзакції оновлює клієнта, копію в усіх
його візитах і пише запис «редагування клієнта» в журнал.

**Окремого створення клієнта нема:** він з'являється разом із першим візитом.
`POST /api/visits` приймає або `clientId` (наявний клієнт), або `client`
(дані нового). єАйді унікальний: якщо новий клієнт має єАйді наявного,
повертається `409 CLIENT_EID_EXISTS` з цим клієнтом у `details.client`.

**`/match`** — підказка для форми візиту: за єАйді (однозначно) або за
прізвищем, ім'ям і датою народження без урахування регістру. Невалідні
параметри ігноруються — людина ще друкує.

Список візитів приймає `clientId` — візити одного клієнта для його профілю.
`PATCH /api/visits/:id` змінює лише поля візиту; дані особи — тільки через клієнта.

### Активність

| Метод | Шлях                          | Доступ       | Відповідь                                   |
| ----- | ----------------------------- | ------------ | ------------------------------------------- |
| GET   | `/api/activities?page&limit`  | `superadmin` | `{ items, page, limit, total, totalPages }` |

Найновіші першими. Запис: `{ id, action, entity, entityId, createdAt, actor,
subjectName, subjectBirthDate, changes, before, after }`. `actor` — ім'я, логін
і роль **на момент дії**. `before` / `after` — повні знімки візиту
(`null` для створення / видалення відповідно). Журнал через API лише читається.

### Перевірка користувача на кожен запит

`requireAuth` після перевірки токена читає користувача з бази. Деактивований
користувач отримує `401 SESSION_REVOKED` одразу, а не після закінчення
15-хвилинного access-токена; зміна ролі теж діє миттєво.

### Коди помилок

| Статус | Код                   | Що означає і що робити фронту                        |
| ------ | --------------------- | ---------------------------------------------------- |
| 400    | `VALIDATION_ERROR`    | Поля невалідні, деталі в `details`                   |
| 401    | `INVALID_CREDENTIALS` | Невірний логін або пароль                            |
| 401    | `UNAUTHENTICATED`     | Куки нема — показати сторінку входу                  |
| 401    | `TOKEN_EXPIRED`       | Access протермінований — викликати `/refresh` і повторити запит |
| 401    | `TOKEN_INVALID`       | Токен зламаний — на вхід                             |
| 401    | `SESSION_REVOKED`     | Вийшов на іншому пристрої або вимкнений — на вхід    |
| 403    | `FORBIDDEN`           | Нема прав для цієї дії                               |
| 429    | `TOO_MANY_ATTEMPTS`   | Забагато спроб входу, зачекати                       |
| 404    | `USER_NOT_FOUND`      | Користувача нема або він деактивований               |
| 409    | `LOGIN_TAKEN`         | Логін зайнятий, поле в `details`                     |
| 404    | `PURPOSE_NOT_FOUND`   | Мети нема або вона архівна                           |
| 409    | `PURPOSE_EXISTS`      | Мета з такою назвою вже є                            |
| 404    | `VISIT_NOT_FOUND`     | Візиту нема або його видалено                        |
| 400    | `INVALID_PURPOSE`     | Мета не існує або архівна; поле `purposes`           |
| 404    | `CLIENT_NOT_FOUND`    | Клієнта не знайдено                                  |
| 409    | `CLIENT_EID_EXISTS`   | єАйді вже має інший клієнт; він у `details.client`   |

### Перевірка з терміналу

```bash
# вхід: куки збережуться у файл cookies.txt
curl -i -c cookies.txt -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"login":"superadmin","password":"superadmin"}'

# поточний користувач з тими самими куками
curl -b cookies.txt http://localhost:4000/api/auth/me

# вихід
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/auth/logout
```

## Структура

```
src/
  server.ts               точка входу: база → порт → коректна зупинка
  app.ts                  мідлвари, роути, обробка помилок
  config/
    env.ts                змінні оточення з перевіркою Zod
    db.ts                 підключення до MongoDB
  models/
    user.model.ts         схема користувача, ролі, PublicUser / ManagedUser
    purpose.model.ts      довідник «Мета візиту»
    visit.model.ts        візит, PublicVisit, знімок для журналу
    client.model.ts       клієнт, PublicClient, знімок для журналу
    activity.model.ts     журнал дій
  validators/
    auth.schemas.ts       схеми тіла запитів
    user.schemas.ts
    purpose.schemas.ts
    common.schemas.ts     спільні поля: ПІБ, дати, єАйді, телефон, id
    visit.schemas.ts      тіло запитів і параметри списку
    client.schemas.ts
    activity.schemas.ts
  services/
    auth.service.ts       логіка входу, виходу, оновлення
    token.service.ts      підпис і перевірка JWT
    user.service.ts       список, створення, редагування, деактивація
    purpose.service.ts    довідник цілей: список, створення, перейменування, архівація
    visit.service.ts      список з пошуком і сортуванням, зміни в транзакції з журналом
    client.service.ts     клієнти: список, підказка, редагування з оновленням візитів
    activity.service.ts   запис дії в журнал і читання сторінки журналу
  controllers/
    auth.controller.ts    HTTP-обгортка над сервісом
    user.controller.ts
    purpose.controller.ts
    visit.controller.ts
    client.controller.ts
    activity.controller.ts
    health.controller.ts
  routes/
    index.ts              збирає всі модулі під /api
    auth.routes.ts
    user.routes.ts
    purpose.routes.ts
    visit.routes.ts
    client.routes.ts
    activity.routes.ts
    health.routes.ts
  middleware/
    validate.ts           validateBody(schema), validateQuery(schema)
    requireAuth.ts        перевірка access-токена
    requireRole.ts        перевірка ролі
    rateLimit.ts          обмеження спроб входу
    errorHandler.ts       єдиний формат помилок
    notFound.ts
  utils/
    HttpError.ts          помилка зі статусом і кодом
    cookies.ts            встановлення і видалення кук
    dates.ts              календарні дати YYYY-MM-DD, «сьогодні» за Києвом
    search.ts             рядок пошуку людини і безпечний regex
  types/
    express.d.ts          req.auth у типах Express
  scripts/
    seed.ts               створення superadmin
    migrate-clients.ts    одноразова міграція: візити → клієнти
```

### Як додавати новий модуль (наприклад, Візити)

Кожна сторінка — свій набір файлів з однаковими іменами:

```
models/visit.model.ts
validators/visit.schemas.ts
services/visit.service.ts
controllers/visit.controller.ts
routes/visit.routes.ts
```

і один рядок у `routes/index.ts`: `apiRouter.use("/visits", visitRouter)`.

**Розподіл відповідальності:** роут визначає шлях і мідлвари, контролер
працює з `req`/`res`, сервіс містить логіку і не знає про HTTP, модель описує дані.

## Рішення, які варто знати

**Чому імпорти з `.js`.** Проєкт на нативних ES-модулях Node (`"type": "module"`).
Node запускає зібрані `.js`-файли і вимагає повного шляху з розширенням.
TypeScript розуміє, що `./app.js` — це `./app.ts` у вихідному коді.

**Вихід розлогінює всі пристрої.** У користувача є `tokenVersion`, вшитий
у refresh-токен. Вихід збільшує його, і всі старі refresh-токени стають
недійсними. Для окремих сесій на кожен пристрій знадобиться окрема колекція.

**Access-токен живе 15 хвилин і не відкликається.** Після виходу вкрадений
access-токен ще може працювати до кінця свого терміну. Це звичайна ціна
JWT без звернення до бази на кожен запит. Тому термін короткий.

**Захист від атаки за часом.** Якщо логіна нема, сервер усе одно перевіряє
пароль проти хеша-заглушки, тож за часом відповіді не можна дізнатися,
які логіни існують.

**Локально `secure: false` для кук**, інакше браузер не встановить їх по HTTP.
У продакшені (`NODE_ENV=production`) — лише HTTPS.
