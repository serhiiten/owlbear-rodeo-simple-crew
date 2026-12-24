# Simple Crew

Розширення Owlbear Rodeo: спільний лист ватаги для ігор Forged in the Dark. Стоїть поруч із Simple Clocks.

- Лічильники (ранг, вплив, реп, шухер, рівень розшуку, золотий, ПД ватаги і власні: шкалою чи годинником на 4–12 поділок) та когорти: клацає кожен за столом, усі бачать те саме.
- Аркуш 840 px: мапа володінь (поле від 3×3 до 5×5, зв'язки протягуванням), когорти, особливі здібності, удосконалення, контакти, фракції, основа (назва й тип ватаги, лігво тощо) й вільні нотатки.
- Два режими, «Класика» і «’68»: режим міняє разом дизайн, поля й назви. Можна почати й з порожнього листа. У «Класиці» є готовий список удосконалень ватаги; решту текстів гри стіл вписує сам.
- ГМ обирає режим і вирішує, чи можуть гравці редагувати (типово — так). Тема й мова (українська чи англійська) — особисті.
- Лист зберігається у файл і відкривається з файлу в іншій кімнаті.

## Встановити

В Owlbear Rodeo: Profile → Extensions → Manage → «+» → вставити адресу й увімкнути розширення в кімнаті:

`https://serhiiten.github.io/owlbear-rodeo-simple-crew/manifest.json`

## Запуск

Потрібен Node.js 22 або новіший.

| Команда | Навіщо |
|---|---|
| `npm install` | Завантажує бібліотеки й складає `ext/sdk.js` та `ext/lib/fflate.mjs`. |
| `npm run hooks` | Раз на клон: `git push` не піде, якщо тести червоні. |
| `npm test` | Швидкі тести. |
| `npm run dev` | Локальний сервер, порт 5192. Проба без Owlbear: `http://localhost:5192/fake/room.html?as=gm`, у другій вкладці — `?as=Гість`. |
| `node tests/browser/e2e.cjs` | Компактне вікно двома вкладками (сервер має працювати; потрібні Google Chrome і Playwright). Незалежні частини пускати разом: `PART=1`…`3`. |
| `node tests/browser/sheet.cjs` | Аркуш двома вкладками. Частини: `PART=1`…`11`. |
| `node tests/browser/names.cjs` | Довгі назви в усіх вікнах: ніщо не обрізано. Частини — розміри екрана, `PART=1366x650`. |
| `npm run bump` | Нова версія. Потрібна перед кожною наступною публікацією. |
| `npm run build -- <тека>` | Складає теку для сайту. |

Опублікувати нову версію: `npm run bump`, коміт, пуш, потім `gh workflow run pages.yaml`. Звичайний пуш нічого не публікує.

Код — `ext/`. Дані: `ext/lib/store.mjs` (формат і дії), `room.mjs` (запис), `templates.mjs` (режими), `file.mjs` (файл листа). Вікно: `page.mjs` (стан і кліки), `view.mjs` (компактне), `sheet.mjs` (аркуш), `drag.mjs` (зв'язки на мапі), `../shelf.html` (порожня рамка, куди аркуш переїжджає на вузькому екрані). Рішення: `docs/decisions/main.md`, що перевірено: `docs/done.md`, жива проба: `docs/live-test.md`.

## Ліцензії

This work is based on Blades in the Dark (found at http://www.bladesinthedark.com/), product of One Seven Design, developed and authored by John Harper, and licensed for our use under the Creative Commons Attribution 3.0 Unported license (http://creativecommons.org/licenses/by/3.0/).

Шрифти Alegreya, Alegreya SC, Rubik, Shrikhand — SIL OFL 1.1, тексти ліцензій у `ext/fonts/`. fflate — MIT.
Із SRD узято лише назви удосконалень ватаги для «Класики»; текстів правил, назв світу й графіки з листів у розширенні немає (`tests/content.test.mjs`).
