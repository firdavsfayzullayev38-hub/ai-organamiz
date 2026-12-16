# ✨ AI O'rganamiz — кабинет учителя и учеников

FastAPI + SQLite + чистый HTML/CSS/JS (без сборки). Один сервер, одна база, два кабинета.

## 🌐 Сайт в интернете

| Кто | Ссылка |
|---|---|
| Учитель | https://fedyaai.pythonanywhere.com |
| Ученик | https://fedyaai.pythonanywhere.com/student |
| Заявка на курс (без входа) | https://fedyaai.pythonanywhere.com/apply |

Хостинг: PythonAnywhere (бесплатный тариф, аккаунт `fedyaAi`), код — GitHub `firdavsfayzullayev38-hub/ai-organamiz`.
Логин учителя — `ustoz`, пароль задаётся командой `manage.py setpass` (стандартного пароля на сервере нет).

### ⏰ Раз в месяц — продлить сайт

PythonAnywhere → вкладка **Web** → кнопка **«Run until 1 month from today»**.
Без этого бесплатный сайт отключится (за неделю до этого приходит письмо).

### 🔄 Обновить сайт после изменений в коде

1. Отправить изменения в GitHub (`git push`).
2. PythonAnywhere → **Consoles** → Bash:
   ```bash
   cd ~/ai-organamiz && git pull && venv/bin/pip install -q -r requirements.txt
   ```
3. Вкладка **Web** → **Reload fedyaAi.pythonanywhere.com**.

### 🔑 Пароль учителя и резервная копия (в консоли PythonAnywhere)

```bash
cd ~/ai-organamiz
CRM_ENV=production venv/bin/python manage.py setpass   # сменить пароль учителя
CRM_ENV=production venv/bin/python manage.py backup    # копия базы в backups/
```

Если ученик забыл пароль — учитель нажимает **Yangi parol** в разделе «O'quvchilar».

## 💳 Оплата

**Сейчас работает (без договоров):** учитель в «To'lovlar» указывает сумму за месяц и номер карты.
Ученик нажимает «To'lash» → переводит на карту → «Men to'ladim» (можно приложить фото чека) →
у учителя появляется «To'lovni tekshirish» → «Tasdiqlash» или «Rad etish».

**Онлайн (Click / Payme / Uzum) — включается после договора учителя с платёжкой.**
Каждая платёжка выдаёт ключи. Их вписывают в WSGI-файл на PythonAnywhere
(Web → WSGI configuration file), **не в GitHub**:

```python
os.environ["SITE_URL"] = "https://fedyaai.pythonanywhere.com"
# Payme (merchant.payme.uz → касса)
os.environ["PAYME_MERCHANT_ID"] = "..."
os.environ["PAYME_KEY"] = "..."
# Click (merchant.click.uz)
os.environ["CLICK_SERVICE_ID"] = "..."
os.environ["CLICK_MERCHANT_ID"] = "..."
os.environ["CLICK_SECRET_KEY"] = "..."
# Uzum Bank (через менеджера Uzum)
os.environ["UZUM_SERVICE_ID"] = "..."
os.environ["UZUM_LOGIN"] = "..."
os.environ["UZUM_PASSWORD"] = "..."
```

Адреса, которые нужно отдать платёжке при подключении:

| Платёжка | Адрес для уведомлений |
|---|---|
| Payme (Endpoint URL) | `https://fedyaai.pythonanywhere.com/payments/payme` |
| Click — Prepare URL | `https://fedyaai.pythonanywhere.com/payments/click/prepare` |
| Click — Complete URL | `https://fedyaai.pythonanywhere.com/payments/click/complete` |
| Uzum (check/create/confirm/reverse/status) | `https://fedyaai.pythonanywhere.com/payments/uzum/<метод>` |

После вписывания ключей — **Reload** на вкладке Web. Кнопка платёжки у учеников появится сама.
Для теста Payme можно добавить `os.environ["PAYME_TEST"] = "1"` (песочница test.paycom.uz).
⚠️ Поля Uzum сверить с документацией, которую даст менеджер Uzum (их протокол закрытый).

## 🙂 Вход по Face ID / отпечатку (passkeys)

- Ученик или учитель: **Профиль → «Face ID qo'shish»** → дальше на странице входа кнопка
  «Face ID / barmoq izi bilan kirish» — без пароля. Фото лица на сайт не отправляется: проверяет сам телефон,
  сайт хранит только открытый ключ.
- **Учитель:** если у него добавлен Face ID, вход по паролю **обязательно** просит Face ID вторым шагом.
- Потерян телефон → в консоли PythonAnywhere:
  `CRM_ENV=production venv/bin/python manage.py reset-passkeys` — ключи учителя удаляются, вход снова по паролю.
- «Yangi parol» у ученика удаляет и его Face ID.
- На сервере в WSGI-файле должен быть `os.environ["SITE_URL"] = "https://fedyaai.pythonanywhere.com"` —
  Face ID привязан к этому адресу.

## 💻 Запуск на своём компьютере

В Antigravity / VS Code: откройте **run.py** и нажмите ▶ (Run Python File) справа вверху —
сервер запустится, а в Chrome откроются входы учителя и ученика. Остановить: Ctrl+C в терминале.

Из терминала:

```bash
bash start.sh --open
```

Вручную:

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python seed.py            # (необязательно) демо-данные
uvicorn main:app --reload
```

Локально: учитель `ustoz` / `ustoz123`, демо-ученик `aziz` / `aziz123` (после `python seed.py`).
Это только для компьютера — на сервере (`CRM_ENV=production`) демо и стандартного пароля нет.

## Как ученик получает доступ

1. Учитель → **O'quvchilar** → кнопка **Kirish berish** у ученика.
2. Появится логин (номер телефона без «+») и пароль — **Nusxa olish** копирует всё сразу вместе со ссылкой.
3. Учитель отправляет это ученику. Пароль показывается один раз; если забыли — **Yangi parol**.

## Кабинет учителя (фиолетовый)

Главная · Посещаемость (таблица по месяцам, клик по клетке, выгрузка в Excel) · Оплаты · Ученики (доступ, переименовать, удалить, поиск) · Заявки ·
Домашние задания (ответы учеников, оценка 1–5, комментарий) · **Объявления** (закрепить сверху) · **Материалы** (ссылка или файл до 8 МБ) ·
**Тесты** (вопросы с вариантами, автоматическая оценка, результаты, разрешить пересдачу) · Календарь · Профиль · Настройки · Помощь.

На телефоне меню внизу экрана: 5 главных разделов + «Yana» (остальные).

## Кабинет ученика (бирюзовый, меню сверху / снизу на телефоне)

Обзор (объявления, следующий урок, посещаемость, оплата, задания, тесты, средняя оценка) · Домашние задания (сдать ответ,
увидеть оценку и комментарий) · **Тесты** (сдаётся один раз, потом видно правильные ответы) · Посещаемость по месяцам · Оплаты ·
**Материалы** · Календарь · Профиль · Настройки · Помощь.

## 📱 Установка на телефон (иконка как у приложения)

Сайт можно добавить на главный экран — он откроется как приложение, без адресной строки.
- **Android / Chrome:** Sozlamalar → «O'rnatish» (или меню ⋮ → «Установить приложение»).
- **iPhone:** Safari → «Поделиться» → «На экран «Домой»».

Учитель ставит со своего кабинета (иконка «Ustoz»), ученик — со своего. Файлы материалов хранятся в папке `uploads/` (не в GitHub).

Учитель и ученик могут быть залогинены в одном браузере одновременно — сессии хранятся раздельно.

## Безопасность

- Пароли хранятся только в виде хеша (PBKDF2), cookie — `HttpOnly`, на сервере ещё и `Secure` (HTTPS).
- Защита от подбора: 8 неверных попыток на один логин за 10 минут → временная блокировка
  (на весь IP — 40, чтобы не блокировать учебный центр с одним интернетом).
- На сервере выключена страница `/docs` и демо-данные.

## Структура

```
main.py        — API: вход, учитель (/api/...), ученик (/api/me/...)
database.py    — таблицы, миграции, хеширование паролей
manage.py      — setpass / setuser / backup / reset-passkeys
billing.py     — оплата: карта + «Я оплатил», Click / Payme / Uzum
passkeys.py    — вход по Face ID / отпечатку (WebAuthn), 2-й шаг для учителя
classroom.py   — объявления, материалы (файлы), тесты
wsgi.py        — вход для PythonAnywhere (через a2wsgi)
seed.py        — демо-данные (только локально)
run.py         — запуск кнопкой ▶ в Antigravity / VS Code (+ открывает Chrome)
start.sh       — то же из терминала: bash start.sh --open
static/
  common.js    — общее для обоих кабинетов (иконки, фон, календарь, настройки)
  app.js       — кабинет учителя      index.html
  student.js   — кабинет ученика      student.html
  login.html   — вход (учитель / ученик)
  apply.html   — публичная форма заявки
  help.js      — раздел «Помощь» для обоих кабинетов
  i18n.js      — переводы uz / ru / en
  style.css    — стили, тёмная / светлая тема
```

Старая база `crm.db` обновляется сама при запуске — данные сохраняются.
