# English Course

Личное веб-приложение для изучения английского с нуля до B2: уроки по правилам, упражнения, чтение, аудирование, диалоги с озвучкой двух героев, интервальное повторение слов и ошибок, а также экзамены уровней с таймером.

## Что уже готово

- **Полная программа A1–B2 — 60 уроков в 15 юнитах.** В каждом уроке: 3–5 блоков теории по-русски, 8 примеров с озвучкой и переводом, мини-диалог Анны и Тома (4–6 реплик), 12–14 новых слов, 12–13 упражнений (выбор варианта, пропуски, порядок слов, перевод, аудирование), чтение с озвучкой, словарём и вопросами.
  - **A1 — 12 уроков:** About me (to be, артикли, have got), Every day (Present Simple, Present Continuous, can), Yesterday and around me (Past Simple, there is / there are, предлоги, итоговое повторение).
  - **A2 — 16 уроков:** Experience and stories (Present Perfect, Past Simple, Past Continuous), Plans, rules and comparisons (будущее, сравнения, must / have to / should, conditionals 0–1), People, things and actions (пассив, relative clauses, quantifiers, gerund / infinitive), Habits and details (used to, предлоги, лексика, повторение).
  - **B1 — 16 уроков:** Tenses in depth (Present Perfect vs Past Simple, Present Perfect Continuous, Past Perfect, будущие времена), Hypotheses and reported speech (conditionals 1–2, пассив, косвенная речь, модальные глаголы предположения), People, things and articles (relative clauses, gerund / infinitive, used to / be used to, артикли), Fluent communication (so / such, связки, фразовые глаголы, лексика).
  - **B2 — 16 уроков:** Past and future (Past Perfect / Continuous, Third Conditional, Mixed Conditionals и wish, Future Continuous / Perfect), Advanced structures (пассив и каузатив, косвенная речь, модальные глаголы в прошлом, relative и participle clauses), Precision and style (тонкости gerund / infinitive, артикли и детерминативы, сложные сравнения, связки), Vocabulary and fluency (инверсия, фразовые глаголы, словообразование, коллокации).
- **Прогресс внутри урока сохраняется**: можно выйти или перезагрузить страницу и продолжить с того же шага; на карте курса урок помечается «В процессе», в уроке есть кнопка «Начать урок заново».
- **Диалоги с двумя голосами.** В каждом уроке есть шаг «Диалог» (4–6 реплик), а в отдельном разделе «Диалоги» — 16 бытовых диалогов по 4 на уровень (8–10 реплик). Анну озвучивает женский голос Lessac, Тома — мужской Ryan. Каждую реплику можно послушать отдельно или включить диалог целиком с подсветкой текущей реплики; перевод скрывается одной кнопкой.
- **Карта курса по страницам**: каждый уровень A1–B2 открывается на отдельной странице (`#/course/A1` … `#/course/B2`) со своими юнитами, уроками и экзаменом; приложение запоминает последний выбранный уровень.
- **Экзамены A1, A2, B1 и B2** — банк заданий для каждого уровня:
  - A1 — 25 минут, 33 вопроса (20 грамматика/лексика, 5 чтение, 8 аудирование);
  - A2 — 30 минут, 35 вопросов (22 + 5 + 8);
  - B1 — 40 минут, 40 вопросов (24 + 6 + 10);
  - B2 — 45 минут, 41 вопрос (25 + 6 + 10).
  Зачёт: не меньше 80% за весь экзамен и не меньше 60% за каждый раздел. Есть таймер с автозавершением, сохранение попытки при перезагрузке, разбор ошибок, рекомендации по темам со ссылками на нужные уроки, история попыток и цепочка «сдал A1 → попробуй A2 → B1 → B2». Все экзамены и уроки доступны сразу, независимо от пройденного.
- **Повторение** — карточки слов (SRS) и тетрадь ошибок из уроков.
- **Прогресс** — XP, серия дней, цель на день, статистика по урокам и экзаменам, экспорт/импорт резервной копии.
- Всё хранится локально в `localStorage` (`english-course-v1`), без бэкенда и аккаунтов.

## Запуск

```bash
npm install
npm run dev        # http://localhost:5173, доступно и по LAN для планшета
```

Другие команды:

```bash
npm run build      # typecheck + production-сборка в dist/
npm run preview    # предпросмотр сборки
npm run typecheck  # проверка типов
npm run validate   # проверка контента, структуры курса, диалогов и ссылок на аудио
npm run audit      # проверка полноты и формата каждого урока и диалога
npm run audio      # догенерировать недостающие аудио (Piper: Lessac и Ryan)
npm run audio -- --force   # перегенерировать все аудио
npm run tts:setup  # один раз: окружение и голоса Lessac + Ryan в .cache-tts
npm run tts:samples # демо-сэмплы голосов в .cache-tts/samples
```

Для генерации аудио нужен Python 3.13 (или 3.12/3.11) и macOS-утилита `afconvert`. На саму сборку и сайт это не влияет: готовые `public/audio/*.m4a` лежат в репозитории.

## Структура

```
src/
  content/
    course.json            программа курса: уровни, юниты, уроки, экзамены
    lessons/*.json         уроки: теория, примеры, диалог, слова, упражнения, чтение
    dialogues/*.json       16 отдельных диалогов A1–B2
    exams/*.json           банки экзаменационных заданий
  screens/                 экраны: Сегодня, Курс, Урок, Диалоги, Повторение, Экзамены, Результат, Прогресс
  components/              Shell, DialoguePlayer, ExerciseCard, AudioButton, TheoryBlocks
  store/useAppStore.ts     Zustand-стор с persist в localStorage
  lib/                     проверка ответов, SRS-формулы, генерация и оценка экзамена
  styles/globals.scss      глобальные стили
scripts/
  validate-content.mjs     валидатор контента, диалогов и ссылок
  audit-lesson.mjs         аудит уроков: состав, диалог, ответы, аудио
  generate-audio.mjs       озвучка через Piper (Lessac — основной голос и Анна, Ryan — Том)
  tts/                     setup.sh, worker.py, piper.mjs, voices.json, sample.mjs
public/audio/*.m4a         сгенерированные аудиофайлы (1997 файлов)
```

## Озвучка

Голоса — [Piper](https://github.com/OHF-Voice/piper1-gpl) (локальный нейросетевой TTS), модели из [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices):

- **Lessac** (`en_US-lessac-high`, 22,05 кГц) — основной голос курса: примеры, слова, аудирование, чтение, экзамены; в диалогах это Анна.
- **Ryan** (`en_US-ryan-high`, 22,05 кГц) — Том в диалогах.
- **Cori** (`en_GB-cori-high`) — дополнительный голос для демо-сэмплов.

Голос в диалогах выбирается по полю `speaker`: `anna` → Lessac, `tom` → Ryan; весь остальной контент озвучивается голосом `--voice` (по умолчанию Lessac). Темп: фразы и диалоги `length_scale ≈ 1.05`, отдельные слова из словаря — 1.15.

```bash
./scripts/tts/setup.sh              # venv + модели Lessac и Ryan в .cache-tts (~230 МБ)
npm run tts:samples                 # короткие сэмплы голосов
npm run audio -- --force            # перегенерировать все аудио
npm run audio -- a1-u1-l1-dialogue- # только реплики конкретного диалога
```

`.cache-tts` не попадает в git. Голоса синтетические: при публикации нужна пометка об ИИ-озвучке и атрибуция моделей. Lessac обучен на [Blizzard 2013 Lessac](https://www.cstr.ed.ac.uk/projects/blizzard/2013/lessac_blizzard2013/), Ryan — на [RyanSpeech](https://www.kaggle.com/datasets/roholazandie/ryanspeech) (CC BY-NC-SA 4.0); подробности — в `MODEL_CARD` моделей.

## Как добавить или изменить контент

1. Создайте JSON урока в `src/content/lessons/`, диалога в `src/content/dialogues/` или экзамена в `src/content/exams/` (удобный образец — существующий файл).
2. Добавьте урок в нужный юнит `src/content/course.json`. Файлы уроков, диалогов и экзаменов подхватываются автоматически.
3. Для аудио укажите поле `audio` (имя файла без расширения) и текст (`en`, `audioText` или `paragraphs`) — `npm run audio` синтезирует недостающие файлы и пропустит уже готовые. В диалогах голос выбирается по `speaker` (`anna` — Lessac, `tom` — Ryan).
4. Запустите `npm run audit`, `npm run validate`, `npm run typecheck` и `npm run build`.

Типы упражнений урока: `choice`, `gap`, `order`, `translate`. Ответы проверяются с нормализацией регистра, пунктуации и сокращений (`don't` = `do not`, `she's` = `she is` / `she has`, `I'd` = `I would` / `I had`). Небольшие опечатки допускаются только внутри длинных слов в развёрнутых ответах; короткие грамматические формы, артикли и окончания должны быть написаны точно, чтобы приложение не засчитывало `he watch` вместо `he watches` или `she is doctor` вместо `she is a doctor`.

## Публикация на Netlify

Репозиторий: https://github.com/Stanislav-Lihod/en-courses

Сборка настраивается через `netlify.toml`: команда `npm run build`, папка `dist`, Node 22. Озвучка уже лежит в `public/audio` и попадает в сборку, поэтому на Netlify не нужны macOS-утилиты.

1. В Netlify выберите **Add new site → Import an existing project → GitHub** и репозиторий `en-courses`, ветка `main`.
2. Оставьте настройки из `netlify.toml` и нажмите **Deploy**.
3. Каждый push в `main` будет автоматически обновлять сайт.

## Что дальше по плану

- Диагностический адаптивный тест и расширенная аналитика слабых тем.
- Письмо и говорение с проверкой (в том числе ИИ-проверка) — отдельным этапом.
- PWA/офлайн-режим.
