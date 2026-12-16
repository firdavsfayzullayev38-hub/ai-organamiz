// ================== "Yordam" — sayt haqida (ustoz va o'quvchi uchun alohida) ==================
const HELP = {
  uz: {
    teacher: {
      title: "AI O'rganamiz — ustoz kabineti",
      intro: "Bu sayt guruhingizni bir joyda boshqarish uchun: davomat, to'lovlar, uy vazifalari va yangi arizalar. O'quvchilaringizning ham o'z kabineti bor — ular vazifani shu yerda topshiradi, siz esa baho qo'yasiz.",
      stepsTitle: "Qanday boshlash kerak",
      steps: [
        ["O'quvchilarni qo'shing", "«O'quvchilar» bo'limida ism va telefon kiriting yoki «Arizalar»dan yangi o'quvchini qabul qiling."],
        ["Kirish bering", "O'quvchi qatoridagi «Kirish berish» tugmasi login va parol yaratadi. «Nusxa olish» bilan ularni o'quvchiga yuboring."],
        ["Har darsda davomat belgilang", "«Davomat»da oy jadvali: katakni bosing — keldi, yana bosing — kelmadi. Darhol saqlanadi. Sana ostidagi ✓ — hammasi keldi."],
        ["Oylik to'lovlarni belgilang", "«To'lovlar»da oyni tanlang va to'laganlarni yoqib qo'ying. O'quvchi buni o'z kabinetida ko'radi."],
        ["Vazifa bering va baholang", "«Uy vazifalari»da vazifa qo'shing. Topshirilgan javoblar «Javoblar» tugmasida — 1 dan 5 gacha baho va izoh qo'ying."],
      ],
      featuresTitle: "Bo'limlar",
      features: [
        ["home", "Bosh sahifa", "Keyingi darsgacha necha kun qolgani, guruh soni, to'lovlar, o'rtacha davomat va davomat grafigi."],
        ["check", "Davomat", "Oylar bo'yicha jadval: har bir dars, har bir o'quvchi, oy foizi. «Excel» tugmasi jadvalni yuklab beradi."],
        ["megaphone", "E'lonlar", "Guruhga xabar: dars ko'chdi, bayram, eslatma. Muhimini tepaga mahkamlang — o'quvchilar bosh sahifada ko'radi."],
        ["folder", "Materiallar", "Darsga havola (video, sayt) yoki fayl (PDF, Word, PowerPoint, rasm; 8 MB gacha)."],
        ["quiz", "Testlar", "Savol va variantlar qo'shing, to'g'ri javobni belgilang. O'quvchi bir marta topshiradi, baho o'zi qo'yiladi."],
        ["card", "To'lovlar", "Har oy uchun alohida: to'ladi yoki to'lamadi. Tepada umumiy hisob."],
        ["users", "O'quvchilar", "Qo'shish, nomini o'zgartirish, o'chirish, ism bo'yicha qidirish va kabinetga kirish berish."],
        ["inbox", "Arizalar", "/apply sahifasidan kelgan arizalar. Qabul qilsangiz, o'quvchi guruhga avtomatik qo'shiladi."],
        ["book", "Uy vazifalari", "Vazifa va muddat. Kim topshirgani, tekshirilmagan javoblar soni va baholash."],
        ["calendar", "Kalendar", "Dars kunlari va vazifa muddatlari bir oyda."],
        ["sliders", "Sozlamalar", "Oq yoki qora mavzu, uch til va 15 xil shrift. «Saqlash» bosilmaguncha hech narsa o'zgarmaydi."],
      ],
      faqTitle: "Ko'p beriladigan savollar",
      faq: [
        ["Telefonim yo'qolsa, Face ID tufayli kira olmay qolamanmi?", "Yo'q. PythonAnywhere konsolida `CRM_ENV=production venv/bin/python manage.py reset-passkeys` buyrug'i Face ID kalitlarini o'chiradi — keyin parol bilan kirib, yangi telefondan Face ID qo'shasiz."],
        ["O'quvchilar qanday to'laydi?", "«To'lovlar»da oylik summa va karta raqamini kiriting. O'quvchi kartaga o'tkazib «Men to'ladim»ni bosadi — sizda «To'lovni tekshirish» paydo bo'ladi, pul kelganini ko'rib «Tasdiqlash»ni bosasiz. Click, Payme va Uzum bilan shartnoma tuzilsa, onlayn to'lov avtomatik belgilanadi."],
        ["O'quvchi parolini unutdi. Nima qilish kerak?", "«O'quvchilar»da uning qatoridagi «Yangi parol»ni bosing. Eski parol darhol ishlamay qoladi."],
        ["O'z parolimni qanday o'zgartiraman?", "«Profil» bo'limining pastida «Parolni o'zgartirish» kartasi bor."],
        ["Arizalar qayerdan keladi?", "«Arizalar» sahifasidagi havolani (…/apply) ijtimoiy tarmoqlarda ulashing. Har kim ariza qoldira oladi, kirish shart emas."],
        ["O'quvchini o'chirsam nima bo'ladi?", "Uning davomati, to'lovlari va topshirgan vazifalari ham o'chadi. Buni qaytarib bo'lmaydi."],
        ["Bir brauzerda ham ustoz, ham o'quvchi bo'lib kirsa bo'ladimi?", "Ha. Ikki kabinet alohida saqlanadi, biridan chiqish ikkinchisiga ta'sir qilmaydi."],
      ],
    },
    student: {
      title: "AI O'rganamiz — o'quvchi kabineti",
      intro: "Bu sizning shaxsiy kabinetingiz. Bu yerda keyingi dars qachonligini, davomatingizni, to'lovlaringizni ko'rasiz va uy vazifasini topshirasiz.",
      stepsTitle: "Qanday foydalanish kerak",
      steps: [
        ["Kiring", "Login va parolni ustozingiz beradi. Kirish sahifasida «O'quvchi»ni tanlang."],
        ["Parolni o'zgartiring", "«Profil» bo'limida o'zingiz eslab qoladigan yangi parol qo'ying."],
        ["Darsdan oldin «Umumiy»ga qarang", "Keyingi dars qachonligi, qancha vazifa qolgani va bu oy to'lov holati shu yerda."],
        ["Vazifani muddatida topshiring", "«Uy vazifalari»da javobni yozing va «Topshirish»ni bosing."],
        ["Baho va izohni o'qing", "Ustoz tekshirgach, vazifa yonida baho va ustoz izohi paydo bo'ladi."],
      ],
      featuresTitle: "Bo'limlar",
      features: [
        ["home", "Umumiy", "Salomlashish, keyingi darsgacha kunlar, oxirgi darslar (firuza — keldingiz, qizil — kelmadingiz), davomat, to'lov va o'rtacha baho."],
        ["book", "Uy vazifalari", "«Bajarilishi kerak», «Topshirdi» va «Hammasi» filtrlari. Javobni baho qo'yilguncha o'zgartirish mumkin."],
        ["check", "Davomat", "Oylar bo'yicha: har bir dars kuni va oy foizi, guruh o'rtachasi bilan solishtirish."],
        ["folder", "Materiallar", "Ustoz qo'ygan havolalar va fayllar — ochish yoki yuklab olish."],
        ["quiz", "Testlar", "Testni bir marta topshirasiz. Keyin natija va to'g'ri javoblarni ko'rasiz."],
        ["card", "To'lovlar", "Oylar bo'yicha: to'langan yoki to'lanmagan."],
        ["calendar", "Kalendar", "Dars kunlari va vazifa muddatlari. Yashil — topshirilgan vazifa."],
        ["sliders", "Sozlamalar", "Mavzu, til va shrift — o'zingizga qulay qilib sozlang."],
      ],
      faqTitle: "Ko'p beriladigan savollar",
      faq: [
        ["Face ID bilan qanday kiraman?", "«Profil»da «Face ID qo'shish»ni bosing. Keyin kirish sahifasida «Face ID / barmoq izi bilan kirish» tugmasi orqali parolsiz kirasiz. Boshqa qurilmadan — parol bilan."],
        ["Qanday to'layman?", "«To'lovlar»da oy yonidagi «To'lash»ni bosing. Ustoz kartasiga o'tkazing, xohlasangiz chek rasmini qo'shing va «Men to'ladim»ni bosing. Ustoz tekshirgach «To'ladi» bo'ladi."],
        ["Parolimni unutdim.", "Ustozingizga yozing — u yangi parol beradi."],
        ["Javobni topshirgandan keyin o'zgartirsa bo'ladimi?", "Ha, ustoz baho qo'ygunicha «Qayta topshirish» mumkin. Baho qo'yilgach javob qulflanadi."],
        ["To'lov qildim, lekin «To'lamadi» deb turibdi.", "Ustoz hali belgilamagan bo'lishi mumkin. Unga xabar bering."],
        ["Muddati o'tgan vazifani topshirsa bo'ladimi?", "Ha, topshirish ochiq qoladi, lekin vazifa «Muddati o'tgan» deb belgilanadi."],
      ],
    },
  },
  ru: {
    teacher: {
      title: "AI O'rganamiz — кабинет учителя",
      intro: "Сайт для управления группой в одном месте: посещаемость, оплаты, домашние задания и новые заявки. У учеников есть свой кабинет — они сдают задания здесь, а вы ставите оценки.",
      stepsTitle: "С чего начать",
      steps: [
        ["Добавьте учеников", "В разделе «Ученики» введите имя и телефон или примите нового ученика из «Заявок»."],
        ["Выдайте доступ", "Кнопка «Дать доступ» в строке ученика создаёт логин и пароль. «Скопировать» — и отправьте ученику."],
        ["Отмечайте посещаемость на каждом уроке", "В «Посещаемости» таблица за месяц: нажмите на клетку — был, ещё раз — не был. Сохраняется сразу. ✓ под датой — все пришли."],
        ["Отмечайте оплаты за месяц", "В «Оплатах» выберите месяц и включите тех, кто оплатил. Ученик увидит это в своём кабинете."],
        ["Задавайте и проверяйте ДЗ", "В «Домашних заданиях» добавьте задание. Сданные ответы — по кнопке «Ответы»: оценка от 1 до 5 и комментарий."],
      ],
      featuresTitle: "Разделы",
      features: [
        ["home", "Главная", "Сколько дней до следующего урока, размер группы, оплаты, средняя посещаемость и график."],
        ["check", "Посещаемость", "Таблица по месяцам: каждый урок, каждый ученик, процент за месяц. Кнопка «Excel» скачивает таблицу."],
        ["megaphone", "Объявления", "Сообщение группе: перенос урока, праздник, напоминание. Важное закрепите сверху — ученики увидят на главной."],
        ["folder", "Материалы", "Ссылка к уроку (видео, сайт) или файл (PDF, Word, PowerPoint, фото; до 8 МБ)."],
        ["quiz", "Тесты", "Добавьте вопросы и варианты, отметьте правильный. Ученик сдаёт один раз, оценка ставится сама."],
        ["card", "Оплаты", "Отдельно по каждому месяцу: оплатил или нет. Сверху общий итог."],
        ["users", "Ученики", "Добавить, переименовать, удалить, искать по имени и выдать доступ в кабинет."],
        ["inbox", "Заявки", "Заявки со страницы /apply. Если принять — ученик сам добавится в группу."],
        ["book", "Домашние задания", "Задание и срок. Кто сдал, сколько не проверено, и выставление оценок."],
        ["calendar", "Календарь", "Дни уроков и сроки заданий на одном месяце."],
        ["sliders", "Настройки", "Светлая или тёмная тема, три языка и 15 шрифтов. Пока не нажата «Сохранить», ничего не меняется."],
      ],
      faqTitle: "Частые вопросы",
      faq: [
        ["Если потеряю телефон, Face ID меня не заблокирует?", "Нет. В консоли PythonAnywhere команда `CRM_ENV=production venv/bin/python manage.py reset-passkeys` удаляет ключи Face ID — дальше входите по паролю и добавляете Face ID с нового телефона."],
        ["Как ученики платят?", "В «Оплатах» укажите сумму за месяц и номер карты. Ученик переводит на карту и нажимает «Я оплатил» — у вас появится «Проверить оплату»: убедитесь, что деньги пришли, и нажмите «Подтвердить». С договорами Click, Payme и Uzum онлайн-оплата будет отмечаться сама."],
        ["Ученик забыл пароль. Что делать?", "В «Учениках» нажмите «Новый пароль» в его строке. Старый пароль сразу перестанет работать."],
        ["Как сменить свой пароль?", "Внизу раздела «Профиль» есть карточка «Сменить пароль»."],
        ["Откуда приходят заявки?", "Поделитесь ссылкой со страницы «Заявки» (…/apply) в соцсетях. Оставить заявку может любой, вход не нужен."],
        ["Что будет, если удалить ученика?", "Удалятся и его посещаемость, оплаты и сданные задания. Отменить нельзя."],
        ["Можно ли в одном браузере зайти и учителем, и учеником?", "Да. Кабинеты хранятся отдельно, выход из одного не влияет на другой."],
      ],
    },
    student: {
      title: "AI O'rganamiz — кабинет ученика",
      intro: "Это ваш личный кабинет. Здесь видно, когда следующий урок, ваша посещаемость и оплаты, и здесь же вы сдаёте домашние задания.",
      stepsTitle: "Как пользоваться",
      steps: [
        ["Войдите", "Логин и пароль выдаёт учитель. На странице входа выберите «Ученик»."],
        ["Смените пароль", "В разделе «Профиль» поставьте новый пароль, который легко запомнить."],
        ["Перед уроком загляните в «Обзор»", "Когда следующий урок, сколько заданий осталось и статус оплаты за месяц."],
        ["Сдавайте задания вовремя", "В «Домашних заданиях» напишите ответ и нажмите «Сдать»."],
        ["Читайте оценку и комментарий", "После проверки рядом с заданием появятся оценка и комментарий учителя."],
      ],
      featuresTitle: "Разделы",
      features: [
        ["home", "Обзор", "Приветствие, дни до урока, последние уроки (бирюзовый — были, красный — пропуск), посещаемость, оплата и средняя оценка."],
        ["book", "Домашние задания", "Фильтры «Нужно сделать», «Сдали» и «Все». Ответ можно менять, пока не поставлена оценка."],
        ["check", "Посещаемость", "По месяцам: каждый урок и процент за месяц, сравнение со средней по группе."],
        ["folder", "Материалы", "Ссылки и файлы от учителя — открыть или скачать."],
        ["quiz", "Тесты", "Тест сдаётся один раз. После этого видно результат и правильные ответы."],
        ["card", "Оплаты", "По месяцам: оплачено или нет."],
        ["calendar", "Календарь", "Дни уроков и сроки заданий. Зелёное — задание сдано."],
        ["sliders", "Настройки", "Тема, язык и шрифт — настройте как удобно."],
      ],
      faqTitle: "Частые вопросы",
      faq: [
        ["Как войти по Face ID?", "В «Профиле» нажмите «Добавить Face ID». Потом на странице входа — кнопка «Войти по Face ID / отпечатку», без пароля. С другого устройства — по паролю."],
        ["Как оплатить?", "В «Оплатах» нажмите «Оплатить» у нужного месяца. Переведите на карту учителя, по желанию приложите фото чека и нажмите «Я оплатил». После проверки учителем будет «Оплатил»."],
        ["Я забыл пароль.", "Напишите учителю — он выдаст новый."],
        ["Можно ли изменить ответ после сдачи?", "Да, пока учитель не поставил оценку — кнопка «Сдать заново». После оценки ответ закрывается."],
        ["Я оплатил, а стоит «Не оплатил».", "Возможно, учитель ещё не отметил. Сообщите ему."],
        ["Можно ли сдать просроченное задание?", "Да, сдать можно, но задание будет помечено как «Просрочено»."],
      ],
    },
  },
  en: {
    teacher: {
      title: "AI O'rganamiz — teacher account",
      intro: "One place to run your group: attendance, payments, homework and new applications. Your students have their own account — they submit homework here and you grade it.",
      stepsTitle: "Getting started",
      steps: [
        ["Add students", "In Students, enter a name and phone, or accept a new student from Applications."],
        ["Give access", "“Give access” on a student's row creates a login and password. Press Copy and send them to the student."],
        ["Mark attendance every lesson", "Attendance is a monthly table: tap a cell for present, again for absent. It saves at once. ✓ under a date marks everyone present."],
        ["Mark monthly payments", "In Payments pick the month and switch on everyone who paid. Students see this in their account."],
        ["Set and grade homework", "Add a task in Homework. Submitted answers are under Answers: give a grade from 1 to 5 and a comment."],
      ],
      featuresTitle: "Sections",
      features: [
        ["home", "Dashboard", "Days until the next lesson, group size, payments, average attendance and an attendance chart."],
        ["check", "Attendance", "Monthly table: every lesson, every student and the month's percentage. “Excel” downloads the table."],
        ["megaphone", "Announcements", "A message to the group: lesson moved, holiday, reminder. Pin important ones — students see them on their home page."],
        ["folder", "Materials", "A link for a lesson (video, website) or a file (PDF, Word, PowerPoint, image; up to 8 MB)."],
        ["quiz", "Quizzes", "Add questions and options, mark the right one. Each student takes it once and the grade is automatic."],
        ["card", "Payments", "Paid or unpaid, month by month, with totals on top."],
        ["users", "Students", "Add, rename, delete, search by name and give account access."],
        ["inbox", "Applications", "Applications from the /apply page. Accepting one adds the student to the group."],
        ["book", "Homework", "Tasks with due dates, who submitted, how many are unchecked, and grading."],
        ["calendar", "Calendar", "Lesson days and homework due dates for the month."],
        ["sliders", "Settings", "Light or dark theme, three languages and 15 fonts. Nothing changes until you press Save."],
      ],
      faqTitle: "FAQ",
      faq: [
        ["If I lose my phone, will Face ID lock me out?", "No. In the PythonAnywhere console, `CRM_ENV=production venv/bin/python manage.py reset-passkeys` removes the Face ID keys — then sign in with your password and add Face ID from the new phone."],
        ["How do students pay?", "In Payments, set the monthly fee and your card number. A student transfers to the card and presses “I paid” — you'll see “Payments to check”: make sure the money arrived and press Confirm. With Click, Payme and Uzum contracts, online payments are marked automatically."],
        ["A student forgot their password.", "In Students press “New password” on their row. The old one stops working right away."],
        ["How do I change my own password?", "At the bottom of Profile there's a Change password card."],
        ["Where do applications come from?", "Share the link from the Applications page (…/apply). Anyone can apply without signing in."],
        ["What happens if I delete a student?", "Their attendance, payments and submissions are deleted too. This can't be undone."],
        ["Can I be signed in as teacher and student in one browser?", "Yes. The two accounts are kept separately; logging out of one doesn't affect the other."],
      ],
    },
    student: {
      title: "AI O'rganamiz — student account",
      intro: "This is your personal account. See when the next lesson is, check your attendance and payments, and submit your homework.",
      stepsTitle: "How to use it",
      steps: [
        ["Sign in", "Your teacher gives you a login and password. Choose Student on the sign-in page."],
        ["Change your password", "In Profile, set a new password you'll remember."],
        ["Check Overview before class", "When the next lesson is, how much homework is left and this month's payment status."],
        ["Submit homework on time", "In Homework, write your answer and press Submit."],
        ["Read your grade and comment", "Once checked, the grade and your teacher's comment appear next to the task."],
      ],
      featuresTitle: "Sections",
      features: [
        ["home", "Overview", "Greeting, days until the lesson, recent lessons (teal — present, red — absent), attendance, payment and average grade."],
        ["book", "Homework", "Filters: To do, Submitted, All. You can edit your answer until it's graded."],
        ["check", "Attendance", "By month: every lesson and the month's percentage, compared with the group average."],
        ["folder", "Materials", "Links and files from your teacher — open or download."],
        ["quiz", "Quizzes", "You take each quiz once. Then you see your score and the right answers."],
        ["card", "Payments", "Paid or unpaid, month by month."],
        ["calendar", "Calendar", "Lesson days and due dates. Green means submitted."],
        ["sliders", "Settings", "Theme, language and font — make it comfortable."],
      ],
      faqTitle: "FAQ",
      faq: [
        ["How do I sign in with Face ID?", "In Profile press “Add Face ID”. Then use “Sign in with Face ID / fingerprint” on the sign-in page — no password. From another device, use your password."],
        ["How do I pay?", "In Payments, press Pay next to the month. Transfer to your teacher's card, attach a receipt photo if you like, and press “I paid”. Once your teacher checks it, it shows Paid."],
        ["I forgot my password.", "Message your teacher — they'll give you a new one."],
        ["Can I change my answer after submitting?", "Yes, until it's graded — use Resubmit. After grading the answer is locked."],
        ["I paid, but it says Unpaid.", "Your teacher may not have marked it yet. Let them know."],
        ["Can I submit after the due date?", "Yes, but the task will be marked Overdue."],
      ],
    },
  },
};

function helpPage() {
  const h = (HELP[state.lang] || HELP.uz)[PORTAL];
  view().innerHTML = `
    <section class="card help-hero">
      <img src="/static/logo.svg" alt="" class="help-logo" />
      <div><h2>${esc(h.title)}</h2><p>${esc(h.intro)}</p></div>
    </section>

    <h3 class="help-h">${esc(h.stepsTitle)}</h3>
    <ol class="steps">${h.steps.map(([title, text]) => `<li class="card"><b>${esc(title)}</b><p>${esc(text)}</p></li>`).join("")}</ol>

    <h3 class="help-h">${esc(h.featuresTitle)}</h3>
    <div class="features">${h.features.map(([ic, title, text]) => `
      <div class="card feature"><span class="f-ico">${icon(ic)}</span><div><b>${esc(title)}</b><p>${esc(text)}</p></div></div>`).join("")}</div>

    <h3 class="help-h">${esc(h.faqTitle)}</h3>
    <div class="card faq">${h.faq.map(([q, a]) => `<details><summary>${esc(q)}${icon("chevron")}</summary><p>${esc(a)}</p></details>`).join("")}</div>`;
}
