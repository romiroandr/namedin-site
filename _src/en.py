"""Английская главная (/en/) собирается из русской, чтобы версии не расходились.

Запускать после любой правки index.html, до stamp.py:
    python3 _src/en.py && python3 _src/stamp.py
Если на русской странице появилась фраза без перевода, скрипт остановится и покажет её.
Цены в долларах фиксированные: рублёвые по курсу ЦБ на 23.12.2026 (82,76 ₽), округлены до $10.
"""
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
SITE = "https://getnamedin.com"

LINKS = {
    "/": "/en/",
    "/skolko-stoit-prodvizhenie-v-otvetah-ii/": "/en/pricing/",
    "/mozhno-li-garantirovat-mesto-v-otvetah-ii/": "/en/pricing/#guarantee",
    "/kak-proverit-upominaniya/": "/en/check-ai-mentions/",
    "/privacy/": "/en/privacy/",
    "/cookies/": "/en/cookies/",
}

T = dict(line.split(" ⇒ ", 1) for line in """
Продвижение в ответах нейросетей — Namedin ⇒ AI visibility: get recommended in AI answers — Namedin
Приложение для продвижения в ответах нейросетей: видно, кого ИИ советует покупателям, откуда берёт названия и что исправить на сайте. Первый замер бесплатно. ⇒ See which companies AI recommends to your buyers, where it gets the names and what to fix on your site. Your first AI visibility report is free.
Нейросети советуют конкурентов. Сделайте, чтобы называли вас: приложение для продвижения в ответах ИИ с бесплатным первым замером. ⇒ AI assistants recommend your competitors. Get them to name you too: an app for growing your visibility in AI answers, with a free first report.
Namedin — продвижение в нейросетях, которое вы видите целиком ⇒ Namedin — get found in AI answers and see every step
Перейти к заявке ⇒ Skip to the request form
Разделы ⇒ Sections
Отличия ⇒ Why Namedin
Как работает ⇒ How it works
Пример отчёта ⇒ Sample report
Прозрачность ⇒ Transparency
Цены ⇒ Pricing
Вопросы ⇒ FAQ
Войти ⇒ Log in
Проверить ⇒ Check
бесплатно ⇒ for free
Открыть меню ⇒ Open menu
Меню ⇒ Menu
Войти в приложение ⇒ Log in to the app
Получить бесплатный замер ⇒ Get my free report
Продвижение в нейросетях, которое вы видите целиком ⇒ Get found in AI answers and see every step
Namedin показывает, что ChatGPT, Алиса и ещё девять нейросетей отвечают вашим покупателям, предлагает правки и отчитывается о каждом изменении. Это приложение, а не агентство: что публиковать, решаете вы. ⇒ Namedin shows what ChatGPT, Gemini and nine other AI assistants tell your buyers, suggests fixes and reports on every change. It’s an app, not an agency: you decide what gets published.
ваш-сайт.ru ⇒ your-site.com
Ваш сайт ⇒ Your website
Проверить бесплатно ⇒ Check for free
Первый замер бесплатно, отчёт за 2–3 рабочих дня. Без карты и обязательного звонка. ⇒ Free first report within 2–3 business days. No card, no mandatory call.
Демо приложения ⇒ App demo
Демо приложения Namedin: семь шагов от понимания бизнеса до проверки результата ⇒ Namedin app demo: seven steps from understanding the business to checking the result
Namedin · приложение ⇒ Namedin · app
демо ⇒ demo
Шаги работы в приложении ⇒ Steps in the app
Понимание бизнеса ⇒ Your business
Вопросы покупателей ⇒ Buyer questions
Замеры ⇒ AI answers
Разбор ⇒ Sources
План ⇒ Plan
Изменения на сайте ⇒ Site changes
Проверка ⇒ Results
Приложение читает ваш сайт и собирает факты о компании ⇒ The app reads your site and collects facts about your company
страниц найдено ⇒ pages found
прочитано ⇒ pages read
факта о вас ⇒ facts about you
Цена — от 2 900 ₽ в месяц ⇒ Pricing — from $29 a month
подтверждён ⇒ confirmed
Работаем с 2019 года ⇒ In business since 2019
Интеграция с 1С ⇒ QuickBooks integration
ждёт вашего решения ⇒ awaiting your decision
Вопросы, которыми покупатели выбирают в вашей категории ⇒ The questions buyers ask when choosing in your category
Какую CRM выбрать для отдела продаж из пяти человек? ⇒ Which CRM should a five-person sales team choose?
CRM с интеграцией с 1С — что недорого? ⇒ What’s an affordable CRM that works with QuickBooks?
Лучшая CRM для малого бизнеса в 2026 году ⇒ Best CRM for small business in 2026
Чем заменить текущую CRM, если она дорожает? ⇒ What can I switch to if my CRM raises its prices?
+ ещё 11 вопросов · вы можете добавить свои ⇒ + 11 more questions · you can add your own
Задаём эти вопросы нейросетям и записываем ответы ⇒ We ask AI assistants these questions and record the answers
назвал 3 конкурентов ⇒ named 3 competitors
вас нет ⇒ not you
Алиса AI ⇒ Alice AI
назвала 2 конкурентов ⇒ named 2 competitors
назвал 4 конкурентов ⇒ named 4 competitors
назвал вас третьим ⇒ named you third
есть ⇒ named
Ваша доля голоса ⇒ Your share of voice
Откуда нейросети берут названия в вашей категории ⇒ Where AI gets the names in your category
Обзоры и подборки ⇒ Reviews and roundups
Сайты конкурентов ⇒ Competitor sites
Каталоги и рейтинги ⇒ Directories and rankings
Вывод: имя берётся из обзоров, где вас нет, и с сайтов конкурентов. ⇒ Takeaway: names come from reviews you’re missing from and from competitor sites.
Что сделать в первую очередь — по эффекту и цене ⇒ What to do first, ranked by impact and cost
Страница сравнения с ценами и составом тарифов ⇒ A comparison page with prices and plan details
эффект высокий ⇒ high impact
Одинаковые факты в каталогах, где вас уже цитируют ⇒ Matching facts in directories that already cite you
Разбор категории на площадке, которую читает ИИ ⇒ A category review on a site AI reads
эффект средний ⇒ medium impact
Каждую правку вы видите заранее и утверждаете сами ⇒ You see and approve every change before it goes live
Страница «Сравнение тарифов» ⇒ “Compare plans” page
Предложено ⇒ Suggested
Ждёт вашего решения ⇒ Awaiting your decision
Опубликовано ✓ ⇒ Published ✓
− Тарифы — по запросу ⇒ − Pricing on request
+ «Старт» — 2 900 ₽/мес: 3 пользователя, интеграция с 1С ⇒ + Starter — $29/mo: 3 users, QuickBooks integration
+ «Команда» — 6 900 ₽/мес: до 15 пользователей, API ⇒ + Team — $69/mo: up to 15 users, API
Изменить ⇒ Edit
Одобрить ⇒ Approve
Повторный замер по той же формуле показывает сдвиг ⇒ A repeat check with the same formula shows what moved
Ответы с вашим названием ⇒ Answers that name you
Ответы со ссылкой на ваш сайт ⇒ Answers that link to your site
1 из 15 ⇒ 1 of 15
из 15 ⇒ of 15
Цифры в демо условные. Ваши — после бесплатного первого замера. ⇒ Demo figures are illustrative. You’ll see your own after the free first report.
Шаг 1 из 7 ⇒ Step 1 of 7
нажмите на шаг, чтобы посмотреть ⇒ select a step to see it
Проверяем ответы одиннадцати нейросетей ⇒ We check answers from eleven AI assistants
Яндекс Нейро ⇒ Yandex Neuro
Не агентство и не просто мониторинг ⇒ Not an agency, and more than monitoring
Агентство работает за вас, но что именно оно поменяло, видно только в отчёте раз в месяц. Мониторинг показывает графики, но не говорит, что с ними делать. Namedin объединяет оба подхода в одном приложении и ничего не скрывает. ⇒ An agency does the work for you, but you only see what it changed in a monthly report. Monitoring tools show charts but don’t tell you what to do about them. Namedin brings both together in one app and hides nothing.
Что вы получаете ⇒ What you get
Агентство ⇒ Agency
Сервис мониторинга ⇒ Monitoring tool
Что нейросети отвечают на вопросы ваших покупателей ⇒ What AI answers when your buyers ask
в отчёте ⇒ in a report
С каких сайтов нейросеть берёт названия и кому они принадлежат ⇒ Which sites AI takes the names from, and who owns them
частично ⇒ partly
План правок: что сделать первым и почему ⇒ An action plan: what to do first, and why
Каждое изменение видно до публикации, без вашего «да» ничего не выходит ⇒ Every change is visible before it’s published, and nothing goes live without your yes
Повторный замер по той же формуле ⇒ Repeat checks with the same formula
не всегда ⇒ not always
Можно делать самим или поручить нам ⇒ Do it yourself or hand it to us
только они ⇒ them only
только сами ⇒ you only
✓ оба ⇒ ✓ both
Сравнение с типичными форматами работы на рынке, а не с конкретными компаниями. ⇒ This compares typical ways of working, not specific companies.
Три шага, и вы видите всю картину ⇒ Three steps to the full picture
Укажите сайт ⇒ Enter your website
Приложение прочитает его, соберёт факты о компании и подберёт 15 вопросов, по которым покупатели выбирают в вашей категории. ⇒ The app reads it, collects facts about your company and picks 15 questions buyers ask when choosing in your category.
Получите замер ⇒ Get your report
Вы увидите, кого нейросети называют вместо вас и с каких сайтов берут ответ. Первый замер бесплатный, готов за 2–3 рабочих дня. ⇒ See who AI names instead of you and which sites its answers come from. The first report is free and takes 2–3 business days.
Утверждайте правки ⇒ Approve the fixes
Приложение подскажет, что поменять в первую очередь. Делаете сами или поручаете нам, а повторный замер показывает, что сработало. ⇒ The app tells you what to change first. Do it yourself or hand it to us, then a repeat check shows what worked.
Начать с бесплатного замера ⇒ Start with a free report
Вот что придёт вам после замера ⇒ Here’s the report you’ll get
Короткий отчёт, который понятен без специалиста: кого называет ИИ, откуда он это взял и что поправить первым. Он остаётся у вас, даже если вы решите не продолжать. ⇒ A short report you can read without a specialist: who AI names, where it got that from and what to fix first. It’s yours to keep, even if you stop there.
Пример отчёта Namedin ⇒ Sample Namedin report
Отчёт · ваш-сайт.ru ⇒ Report · your-site.com
CRM для малого бизнеса · 15 вопросов ⇒ CRM for small business · 15 questions
пример, цифры условные ⇒ sample, illustrative figures
Кого называет ИИ ⇒ Who AI names
Вас назвали в одном ответе из пятнадцати. Чаще всего покупателю советуют компанию А. ⇒ You were named in one answer out of fifteen. Buyers are most often pointed to Company A.
Компания А ⇒ Company A
9 из 15 ⇒ 9 of 15
Компания Б ⇒ Company B
6 из 15 ⇒ 6 of 15
Компания В ⇒ Company C
4 из 15 ⇒ 4 of 15
Вы ⇒ You
Откуда он это берёт ⇒ Where it gets that
Из обзоров, где вас нет, и с сайтов конкурентов. Ваш сайт нейросети почти не читают. ⇒ From reviews you’re missing from and from competitor sites. AI hardly reads your own site.
Что исправить первым ⇒ What to fix first
Правки идут по порядку: сначала те, от которых больше пользы. ⇒ Fixes are listed in order, the most useful first.
Сделать страницу сравнения с ценами и составом тарифов ⇒ Build a comparison page with prices and plan details
Выровнять факты о компании в трёх каталогах ⇒ Align your company facts across three directories
Попасть в обзор, который цитируют четыре нейросети ⇒ Get into a review that four AI assistants cite
Как это проверить ⇒ How to verify it
К каждой цифре приложены вопрос, дата и полный ответ нейросети. ⇒ Every figure comes with the question, the date and the full AI answer.
Вопрос покупателя ⇒ Buyer question
«CRM с интеграцией с 1С — что недорого?» ⇒ “What’s an affordable CRM that works with QuickBooks?”
Дата, нейросеть и ответ целиком — в отчёте ⇒ The date, the AI assistant and the full answer are in the report
Хотите увидеть настоящие данные? Откройте наш ⇒ Want to see real data? Open our
разбор категории «CRM» ⇒ analysis of the CRM category in Russia
: все вопросы, ответы и источники. ⇒ : every question, answer and source (in Russian).
Всё, что меняется, видно в приложении ⇒ Every change is visible in the app
Каждая правка — на вашем сайте, в каталоге или на внешней площадке — попадает в журнал: что сделано, когда, кто одобрил и что это дало в следующем замере. ⇒ Every edit, whether on your site, in a directory or on a third-party site, goes into a log: what was done, when, who approved it and what the next check showed.
Гарантия результата ⇒ Results guarantee
Если за три оплаченных месяца не вырастет ни один из трёх показателей, четвёртый месяц работаем бесплатно. ⇒ If none of the three metrics grows over three paid months, we work the fourth month for free.
Условия ⇒ Terms
Только честные методы ⇒ Honest methods only
Не покупаем отзывы, не создаём фальшивые аккаунты и не генерируем страницы пачками. Только проверяемые факты о вас там, где их читают нейросети. ⇒ We don’t buy reviews, create fake accounts or mass-produce pages. Just verifiable facts about you in the places AI reads.
Любую цифру можно перепроверить ⇒ You can double-check any figure
Методика открыта, веса индекса опубликованы. Любой ответ из отчёта можно повторить вручную. ⇒ Our method is open and the index weights are published. You can ask any question from the report again yourself.
Как проверить самому ⇒ How to check it yourself
Пример журнала изменений в приложении Namedin ⇒ Sample change log in the Namedin app
Журнал изменений ⇒ Change log
пример ⇒ sample
12 дек ⇒ Dec 12
опубликована · одобрил владелец ⇒ published · approved by the owner
+3 ответа с вашим названием ⇒ +3 answers naming you
9 дек ⇒ Dec 9
Каталог: цены и состав тарифов ⇒ Directory: prices and plan details
обновлено · одобрил владелец ⇒ updated · approved by the owner
источник цитируют 2 нейросети ⇒ source cited by 2 AI assistants
5 дек ⇒ Dec 5
Разбор категории на отраслевой площадке ⇒ Category review on an industry site
черновик готов ⇒ draft ready
2 дек ⇒ Dec 2
Замер №2: 15 вопросов, 4 нейросети ⇒ Check #2: 15 questions, 4 AI assistants
готов · сравнение с замером №1 ⇒ ready · compared with check #1
доля голоса 7% → 19% ⇒ share of voice 7% → 19%
Начните бесплатно. Дальше — сами или с нами ⇒ Start free. Then do it yourself or with us
Первый замер бесплатный. Потом выбирайте: работать в приложении своей командой или поручить материалы нам — вы только одобряете их. Приложение входит во все тарифы. ⇒ The first report is free. After that, run the app with your own team or have us prepare the content while you just approve it. Every paid plan includes the app.
Тарифы Namedin ⇒ Namedin plans
Первый шаг ⇒ First step
0 ₽ ⇒ $0
Однократный замер: 15 вопросов в одной категории ⇒ One-time check: 15 questions in one category
Реальные ответы ИИ и список источников ⇒ Real AI answers and a list of sources
Отчёт за 2–3 рабочих дня, без карты ⇒ Report in 2–3 business days, no card
Получить бесплатно ⇒ Get it free
Сами, своей командой ⇒ With your own team
Контроль ⇒ Monitor
29 500 ₽ ⇒ $360
/ мес. ⇒ / mo
Одна категория, 15 вопросов, два среза ⇒ One category, 15 questions, two checks a month
Конкуренты, источники и план правок в приложении ⇒ Competitors, sources and an action plan in the app
Материалы готовит и публикует ваша команда ⇒ Your team writes and publishes the content
Обсудить ⇒ Let’s talk
Вместе с нами ⇒ Together with us
Продвижение ⇒ Growth
89 000 ₽ ⇒ $1,080
Одна категория, 15 вопросов ⇒ One category, 15 questions
Два новых материала и обновление страницы, внедрение согласованных изменений ⇒ Two new pieces of content, one page update and rollout of the changes you approve
Работа по двум внешним площадкам и два среза ⇒ Outreach to two third-party sites and two checks
Начать с замера ⇒ Start with a report
Две категории, вместе с нами ⇒ Two categories, together with us
Расширение ⇒ Expansion
149 000 ₽ ⇒ $1,800
Один бренд, 30 вопросов ⇒ One brand, 30 questions
Три новых материала и обновление страницы ⇒ Three new pieces of content and one page update
Работа по четырём внешним площадкам и два среза ⇒ Outreach to four third-party sites and two checks
Продвижение и Расширение — план на три месяца с ежемесячной оплатой. Платные размещения — отдельный согласованный бюджет. Перечень ИИ и доступы проверяем до начала оплачиваемого цикла. ⇒ Growth and Expansion are three-month plans billed monthly. Paid placements have a separate budget agreed with you. We confirm the list of AI assistants and the access we need before any paid work starts.
Полный состав и границы тарифов → ⇒ Full plan details and limits →
Коротко о главном ⇒ Quick answers
Чем Namedin отличается от SEO? ⇒ How is Namedin different from SEO?
SEO поднимает сайт в списке ссылок. Namedin работает с ответом нейросети — с тем, назовёт ли она вашу компанию. Можно быть первым в поиске и не попадать в ответы ИИ вообще. ⇒ SEO moves your site up a list of links. Namedin works on the AI answer itself: whether it names your company. You can rank first in search and still never appear in AI answers.
Нужно ли разбираться в нейросетях, чтобы пользоваться приложением? ⇒ Do I need to understand AI to use the app?
Нет. Приложение само подбирает вопросы, делает замеры и объясняет простыми словами, что поправить. От вас нужно решение: публиковать правку или нет. ⇒ No. The app picks the questions, runs the checks and explains in plain words what to fix. You decide whether to publish each change.
Какие нейросети вы проверяете? ⇒ Which AI assistants do you check?
ChatGPT, Алиса AI, Яндекс Нейро, Gemini, Perplexity, Claude, GigaChat, DeepSeek, Copilot, Grok и Google AI Overviews. Ответы из поиска и из памяти модели считаем отдельно и не складываем в одну цифру. ⇒ ChatGPT, Gemini, Perplexity, Claude, Copilot, Grok, Google AI Overviews, DeepSeek, Alice AI, Yandex Neuro and GigaChat. We count answers based on web search and answers from the model’s memory separately and never blend them into one figure.
Когда будет результат? ⇒ When will I see results?
Там, где нейросеть ищет ответ в интернете, изменения видны через несколько недель — когда новые страницы попадут в поиск. В памяти моделей счёт идёт на месяцы: она обновляется при переобучении. ⇒ Where AI searches the web, changes show within a few weeks, once new pages get into search. Model memory takes months, because it updates only when the model is retrained.
Что вы гарантируете? ⇒ What do you guarantee?
Мы фиксируем три показателя: долю ответов с вашим названием, долю ответов со ссылкой на ваш сайт и индекс видимости в ИИ. Если за три оплаченных месяца ни один не вырастет, четвёртый месяц работаем бесплатно — при условии, что согласованные материалы опубликованы вовремя. Конкретное место в каждом ответе не обещаем: нейросеть собирает ответ заново при каждом запросе. ⇒ We record three metrics: the share of answers that name you, the share that link to your site and your AI visibility index. If none of them grows over three paid months, we work the fourth month for free, provided the agreed content was published on time. We don’t promise a specific position in every answer, because AI builds each answer from scratch.
Условия гарантии ⇒ Guarantee terms
Можно ли поручить всю работу вам? ⇒ Can you do all the work for us?
Да. На тарифах «Продвижение» и «Расширение» материалы готовим и публикуем мы, а вы только одобряете их в приложении. Двух прямых конкурентов в одной категории одновременно не ведём. ⇒ Yes. On Growth and Expansion we prepare and publish the content, and you simply approve it in the app. We don’t work with two direct competitors in the same category at the same time.
Нужен ли вам доступ к моему сайту? ⇒ Do you need access to my site?
Для замера — нет: мы читаем только открытые страницы, как обычный посетитель. Если правки вносите сами, доступ не нужен вообще. Если поручаете их нам, договоримся о доступе до начала платной работы. ⇒ Not for the report: we only read public pages, like any visitor. If you make the changes yourself, we never need access. If you hand them to us, we’ll agree on access before paid work starts.
Как проходит оплата? ⇒ How does payment work?
Сначала бесплатный замер. Если решите продолжать, мы выставим счёт на выбранный тариф. После оплаты на вашу почту придёт ссылка для создания пароля, и вы войдёте в приложение. Карту на сайте мы не просим. ⇒ The free report comes first. If you decide to continue, we send an invoice for the plan you chose. Once it’s paid, you get an email with a link to set your password and log in to the app. We don’t ask for a card on this site.
Что будет после бесплатного замера? ⇒ What happens after the free report?
Вы получите отчёт: кого называют нейросети, откуда они берут ответ и что поправить первым. Дальше решаете сами — продолжать или нет. Звонить и уговаривать не будем. ⇒ You get the report: who AI names, where its answers come from and what to fix first. Then it’s up to you whether to continue. We won’t call to talk you into it.
Проверьте, называет ли ИИ вашу компанию ⇒ Check whether AI names your company
Ваши покупатели уже задают нейросетям вопросы о вашей категории. Проверьте, появляетесь ли вы в этих ответах — и кто появляется вместо вас. ⇒ Your buyers already ask AI about your category. Find out whether you show up in the answers, and who shows up instead.
Без карты и без обязательного звонка. ⇒ No card, no mandatory call.
Что будет после заявки ⇒ What happens after you send the form
Сейчас ⇒ Now
Вы оставляете сайт и контакт. Это занимает минуту. ⇒ You leave your site and contact details. It takes a minute.
До 48 часов ⇒ Within 48 hours
Отвечаем и, если нужно, уточняем категорию. ⇒ We reply and, if needed, clarify your category.
2–3 рабочих дня ⇒ 2–3 business days
Присылаем отчёт с ответами нейросетей и планом правок. ⇒ We send the report with the AI answers and an action plan.
Дальше решаете вы ⇒ Then you decide
Если продолжаем, выставляем счёт и после оплаты открываем доступ в приложение. ⇒ If you continue, we send an invoice and open your access to the app once it’s paid.
Вас интересует тариф ⇒ You’re interested in the plan
Убрать ⇒ Remove
Как вас зовут ⇒ Your name
— необязательно ⇒ — optional
Имя ⇒ Name
Категория или продукт ⇒ Category or product
Например: CRM для малого бизнеса ⇒ For example: CRM for small business
Как с вами связаться ⇒ How can we reach you?
телефон или почта ⇒ phone or email
Два конкурента ⇒ Two competitors
Например: Компания А, Компания Б ⇒ For example: Company A, Company B
Согласен, что мои контакты используют, чтобы прислать аудит и ответить, — и ни для чего больше. Даю ⇒ I agree that my contact details will be used to send the report and reply to me, and for nothing else. I give my
согласие на обработку персональных данных ⇒ consent to personal data processing
Заявка принята. ⇒ Request received.
Ответим в течение 48 часов на контакт, который вы оставили. Отчёт пришлём за 2–3 рабочих дня. ⇒ We’ll reply within 48 hours using the contact you left. The report will follow in 2–3 business days.
А пока посмотрите ⇒ In the meantime, see
настоящий разбор категории «CRM» ⇒ a real analysis of the CRM category (in Russian)
© 2026 Namedin · Видимость в ответах ИИ ⇒ © 2026 Namedin · Visibility in AI answers
Политика конфиденциальности ⇒ Privacy policy
Приложение, в котором компании сами продвигают себя в ответах нейросетей: замер, разбор источников, план правок и проверка результата. ⇒ An app companies use to grow their own visibility in AI answers: checks, source analysis, an action plan and proof of results.
Продукт ⇒ Product
Бесплатный замер ⇒ Free report
Уведомление о cookies ⇒ Cookie notice
Сайт не использует cookies для аналитики и рекламы. ⇒ This site doesn’t use cookies for analytics or advertising.
Подробнее ⇒ Learn more
Понятно ⇒ Got it
""".strip().splitlines())

missing = []


def tr(text):
    core = re.sub(r"\s+", " ", text.replace("&nbsp;", " ")).strip()
    if not re.search("[А-Яа-яЁё₽]", core):
        return text
    if core not in T:
        missing.append(core)
        return text
    lead, tail = re.match(r"\s*", text)[0], re.search(r"\s*$", text)[0]
    return lead + T[core] + tail


def swap(html, old, new):
    if html.count(old) != 1:
        sys.exit(f"Ожидал один фрагмент, нашёл {html.count(old)}: {old[:80]}")
    return html.replace(old, new)


src = (root / "index.html").read_text()
page = re.sub(r"<!--.*?-->", "", src, flags=re.S)

# Подвал: статьи есть только на русском, поэтому колонки свои.
page = re.sub(r'<div class="fcol"><p class="fh">Разобраться</p>.*?</div>\s*<div class="fcol"><p class="fh">Ответы</p>.*?</div>', """<div class="fcol"><p class="fh">Learn</p>
      <a href="/en/check-ai-mentions/">How to check AI mentions yourself</a>
      <a href="/en/pricing/">What each plan includes</a>
      <a href="/en/pricing/#guarantee">Guarantee terms</a>
    </div>
    <div class="fcol"><p class="fh">Legal</p>
      <a href="/en/privacy/">Privacy policy</a>
      <a href="/en/cookies/">Cookies</a>
      <a href="/" hreflang="ru" lang="ru">Русская версия</a>
    </div>""", page, flags=re.S)
page = re.sub(r'\s*<a href="/(?:indeks-ai-vidimosti|kakie-istochniki-citiruet-ii)/">[^<]*</a>', "", page)
page = page.replace(' · <a href="/data/">О данных</a>', "")
# Ссылки на русские статьи внутри ответов.
page = re.sub(r' <a href="/(?:chem-otlichaetsya-ot-seo|poverhnosti-otveta)/">[^<]*</a>\.', "", page)
# В демо показываем нейросети, которые знают везде.
page = swap(page, "<td>Алиса AI</td>", "<td>Gemini</td>")
page = swap(page, "<td>GigaChat</td>", "<td>Claude</td>")
page = re.sub(r'(<ul class="ais-l">).*?(</ul>)', lambda m: m[1] + "".join(f"<li>{n}</li>" for n in (
    "ChatGPT", "Gemini", "Perplexity", "Claude", "Copilot", "Grok", "AI Overviews", "DeepSeek", "Alice AI", "Yandex Neuro", "GigaChat")) + m[2], page, flags=re.S)
# Кабинет пока на русском: говорим об этом до оплаты.
faq_end = '<details><summary>Что будет после бесплатного замера?</summary>'
page = swap(page, faq_end, '<details><summary>Is the app available in English?</summary>\n      <p class="body">Not yet: the app interface is currently in Russian. You don’t need the app to get the free report.</p></details>\n    ' + faq_end)

ld = re.search(r'<script type="application/ld\+json">.*?</script>', page, re.S)[0]
page = swap(page, ld, "@@LD@@")
page = swap(page, '<a class="lang" href="/en/" hreflang="en" lang="en" aria-label="EN: English version">EN</a>',
            '<a class="lang" href="/" hreflang="ru" lang="ru" aria-label="RU: русская версия">RU</a>')
page = page.replace('<a href="/en/" hreflang="en" lang="en">English version</a>', '<a href="/" hreflang="ru" lang="ru">Русская версия</a>')

keep = re.compile(r'<a [^>]*hreflang="ru".*?</a>')
kept = keep.findall(page)
page = keep.sub("@@RU@@", page)
page = re.sub(r">([^<]+)<", lambda m: ">" + tr(m[1]) + "<", page)
page = re.sub(r'((?:content|aria-label|placeholder|alt|title|data-plan|data-suf)=")([^"]*)"', lambda m: m[1] + tr(m[2]) + '"', page)
page = re.sub(r'(<a [^>]*href=")(/[^"#?]*)"', lambda m: m[1] + LINKS.get(m[2], m[2]) + '"', page)
for link in kept:
    page = page.replace("@@RU@@", link, 1)

page = swap(page, '<html lang="ru">', '<html lang="en">')
page = swap(page, f'<link rel="canonical" href="{SITE}/">', f'<link rel="canonical" href="{SITE}/en/">')
page = swap(page, f'<meta property="og:url" content="{SITE}/">', f'<meta property="og:url" content="{SITE}/en/">')
page = swap(page, f'content="{SITE}/og.jpg"', f'content="{SITE}/og-en.jpg"')

plain = lambda h: re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", h)).strip()
faq = re.findall(r"<details><summary>(.*?)</summary>\s*<p[^>]*>(.*?)</p></details>", page, re.S)
cards = re.findall(r'<div data-port class="plan[^"]*">.*?<h3>(.*?)</h3><p class="price">\$([\d,]+).*?<ul>(.*?)</ul>', page, re.S)
assert len(cards) == 4 and len(faq) >= 9
org = {"@id": f"{SITE}/#org"}
data = {"@context": "https://schema.org", "@graph": [
    {"@type": "Organization", **org, "name": "Namedin", "url": f"{SITE}/", "description": T["Приложение, в котором компании сами продвигают себя в ответах нейросетей: замер, разбор источников, план правок и проверка результата."], "areaServed": "Worldwide"},
    {"@type": "WebSite", "@id": f"{SITE}/en/#site", "url": f"{SITE}/en/", "name": "Namedin", "inLanguage": "en", "publisher": org},
    {"@type": "Service", "@id": f"{SITE}/en/#service", "name": "AI visibility (GEO)", "serviceType": "Generative engine optimization: growing brand visibility in AI answers", "provider": org, "areaServed": "Worldwide",
     "offers": [{"@type": "Offer", "name": n, "price": p.replace(",", ""), "priceCurrency": "USD", "description": ". ".join(plain(x) for x in re.findall(r"<li>(.*?)</li>", li)) + "."} for n, p, li in cards]},
    {"@type": "FAQPage", "@id": f"{SITE}/en/#faq", "inLanguage": "en", "mainEntity": [
        {"@type": "Question", "name": plain(q), "acceptedAnswer": {"@type": "Answer", "text": re.sub(r" (Guarantee terms)\.$", "", plain(a))}} for q, a in faq]},
]}
page = swap(page, "@@LD@@", '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False, indent=2) + "</script>")

left = re.findall("[А-Яа-яЁё₽][^<\"]*", re.sub(r'<a [^>]*hreflang="ru".*?</a>', "", page))
if missing or left:
    sys.exit("Нет перевода:\n" + "\n".join(dict.fromkeys(missing + left)))
(root / "en").mkdir(exist_ok=True)
(root / "en/index.html").write_text(page)
print("en/index.html")
