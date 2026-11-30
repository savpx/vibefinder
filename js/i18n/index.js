
const localeCodes = ['ru', 'en'];
const localeMetadata = {
  ru: { htmlLang: 'ru' },
  en: { htmlLang: 'en' },
};

/*
 * Only strings that are actually present in the UI live here. Keys are the
 * exact Russian source text; translation is keyed by the trimmed value so
 * surrounding whitespace is preserved automatically.
 */
const translationCatalog = {
  "Vibe Finder": "Vibe Finder",
  "Найди свою": "Find your own",
  "атмосферу": "atmosphere",
  "14 вайбов. 14 разных миров.": "14 vibes. 14 different worlds.",
  "Каталог": "Catalog",
  "Поиск": "Search",
  "Каталог тем:": "Theme catalog:",

  "Профиль": "Profile",
  "Язык": "Language",
  "English": "English",
  "Russian": "Russian",

  "Вернуться к предыдущему вопросу": "Back to the previous question",
  "Прогресс опроса": "Quiz progress",
  "Как ты себя сейчас чувствуешь?": "How are you feeling right now?",

  "Спокойно": "Calm",
  "Немного тревожно": "A little anxious",
  "Полон сил": "Full of energy",
  "Устал, хочу отдохнуть": "I'm tired and want to rest",
  "Какой атмосферы тебе сейчас хочется?": "What kind of atmosphere do you feel like?",
  "Спокойной и мягкой": "Calm and gentle",
  "Яркой и активной": "Bright and lively",
  "Ночной и динамичной": "Nocturnal and energetic",
  "Тихой и расслабляющей": "Quiet and relaxing",
  "Чем бы тебе хотелось заняться сейчас?": "What would you like to do right now?",
  "Побыть в тишине": "Spend some time in quiet",
  "Заняться чем-нибудь творческим": "Do something creative",
  "Послушать музыку и подвигаться": "Listen to music and move around",
  "Отдохнуть и восстановить силы": "Rest and recharge",
  "С кем тебе сейчас хотелось бы провести время?": "Who would you like to spend time with right now?",
  "Тихо пообщаться с близким человеком": "Have a quiet chat with someone close",
  "Встретиться с друзьями и повеселиться": "Meet friends and have fun",
  "Обсудить идеи и что-нибудь придумать": "Talk ideas and make something",
  "Побыть одному": "Spend some time alone",
  "Какой темп тебе подходит сегодня?": "What pace feels right today?",
  "Медленно и без спешки": "Slowly, with no rush",
  "Бодро, хочется движения": "Lively, with room to move",
  "Быстро и насыщенно": "Fast-paced and full of activity",
  "Спокойно, чтобы отдохнуть": "Calm, so I can rest",
  "Где тебе хотелось бы сейчас оказаться?": "Where would you like to be right now?",
  "На тихой ночной улице": "On a quiet street at night",
  "Дома у окна в дождливый день": "At home by the window on a rainy day",
  "В мастерской или студии": "In a workshop or studio",
  "На солнечной тропе в лесу": "On a sunny forest path",
  "Что тебе сегодня ближе?": "Which of these feels right today?",
  "Тихо и спокойно": "Quiet and calm",
  "Спокойно, но интересно": "Calm, but interesting",
  "Быстро и спонтанно": "Fast and spontaneous",
  "Легко и весело": "Easygoing and fun",
  "Как бы ты провёл свободный вечер?": "How would you spend a free evening?",
  "Остаться одному и отдохнуть": "Rest on my own",
  "Провести время с близким человеком": "Spend time with someone close",
  "Собраться с друзьями и сорваться куда-нибудь": "Meet friends and head somewhere on a whim",
  "Пойти гулять без маршрута": "Go for a walk with no set route",
  "Какая обстановка тебе сейчас нравится?": "What kind of setting do you like right now?",
  "Ночной город с неоновыми огнями": "A city at night with neon lights",
  "Дождливое утро у окна": "A rainy morning by the window",
  "Яркие цвета и пиксельные огни": "Bright colors and pixel lights",
  "Тёплая комната с мягким светом": "A warm room with soft lighting",
  "Чем бы ты занялся в ближайший час?": "What would you do with the next free hour?",
  "Исследовать новое место": "Explore a new place",
  "Порисовать или что-нибудь придумать": "Draw or come up with something",
  "Сыграть в аркадную игру": "Play an arcade game",
  "Устроиться поудобнее и отдохнуть": "Get comfortable and rest",

  "Создание твоего вайба": "Creating your vibe",
  "Находим твой вайб...": "Finding your vibe…",
  "Меню результата": "Result menu",
  "Открыть меню": "Open menu",
  "Вернуться": "Return",
  "Поделиться моим вайбом": "Share my vibe",
  "Эта атмосфера находится в разработке": "This atmosphere is currently under development",

  "МОЙ ВАЙБ СЕГОДНЯ": "MY VIBE TODAY",
  "Узнай, какой вайб у тебя сегодня!": "Discover your vibe today!",
  "Поделиться": "Share",
  "Скопировано!": "Copied!",
  "Не удалось поделиться. Попробуй ещё раз.": "Unable to share right now. Please try again.",
  "Неизвестный вайб": "Unknown vibe",
  "ТВОЙ ВАЙБ": "YOUR VIBE",
  "Тетрис": "Tetris",
  "Три в ряд": "Match three",
  "ОЧКИ": "SCORE",
  "РЕКОРД": "BEST",
  "Меняй местами соседние огни и собирай линии из трёх и больше. С клавиатуры — стрелки и Enter.": "Swap adjacent lights and line up three or more. On a keyboard, use the arrow keys and Enter.",
  "Поле перемешано": "The board has been reshuffled",
  "Комбо!": "Combo!",
  "Заново": "Play again",

  "Затерянный в космосе": "Lost in Space",
  "Плавное тёмно-фиолетовое пространство, мягкие звёзды и медитативная глубина. Здесь можно замедлиться и собраться с мыслями.": "A deep, dusky space with gentle stars and room to slow down and gather your thoughts.",
  "Пространство тишины, мягкого свечения и вдохновляющего покоя.": "A space of quiet, soft glow, and inspiring calm.",
  "Тишина здесь глубже, чем расстояние между звёздами.": "The silence here runs deeper than the distance between stars.",
  "Каждый огонь в темноте — чья-то далёкая история.": "Every light in the dark is someone's distant story.",
  "В космосе нет верха и низа — только направление мысли.": "In space there is no up or down — only the direction of a thought.",
  "Собери созвездие из осколков света.": "Gather a constellation from fragments of light.",
  "Заряженный": "Charged Up",
  "Тёплые жёлтые лучи, бодрящее сияние и очень приятная энергия. Это вайб для подъёма, мотивации и лёгкого драйва.": "Warm rays, uplifting light, and an easy boost of energy for a brighter, more motivated moment.",
  "Неоновый": "Neon",
  "Городские огни, чёрный фон и тикание ритма. Здесь можно включить характер и почувствовать ночную магию.": "City lights, a midnight rhythm, and a little nocturnal magic to bring out your bold side.",
  "Уединенный": "Secluded",
  "Тёплый зелёный воздух, мягкий свет и спокойные ритмы природы. Здесь можно переключиться на уют, тишину и восстановление.": "Soft light, fresh green air, and nature’s quiet rhythm — a gentle place to pause and recharge.",
  "Ночной": "Night",
  "Тихий город, свет в окнах и неоновые вывески. Иди в собственном ритме и замечай маленькие огни вокруг.": "A quiet city, glowing windows, and neon signs. Explore at your own pace and notice the little lights around you.",
  "Тихий город засыпает, оставляя тебя наедине с мыслями.": "The quiet city falls asleep, leaving you alone with your thoughts.",
  "Свет неоновых вывесок отражается в каплях на стекле.": "The light of neon signs reflects in the drops on the glass.",
  "В собственном ритме замечай маленькие огни вокруг.": "In your own rhythm, notice the small lights around you.",
  "Ночь смывает дневной шум, открывая бесконечность звезд.": "Night washes away the day's noise, revealing the infinity of stars.",
  "Меланхоличный": "Melancholic",
  "Спокойные капли на стекле, тихие мысли и простор для чувств без спешки и оценок.": "Raindrops on glass, quiet thoughts, and space to feel without rushing or judging yourself.",
  "Дзен": "Zen",
  "Чистые линии, водные переливы и медленный ритм, в котором можно просто присутствовать.": "Clean lines, flowing water, and a slow rhythm that lets you simply be here.",
  "Хаотичный": "Chaotic",
  "Яркие импульсы, неожиданные повороты и энергия, которой нужен простор для движения.": "Bright sparks, unexpected turns, and energy that needs room to move.",
  "Позитивный": "Positive",
  "Лёгкое настроение, яркие цвета и повод замечать хорошее в самых простых моментах.": "A light mood, bright colors, and a reminder to notice the good in everyday moments.",
  "Загадочный": "Mysterious",
  "Полутени, загадки и любопытство, которое ведёт к ответам шаг за шагом.": "Soft shadows, small mysteries, and curiosity that reveals the way one step at a time.",
  "Вдохновленный": "Inspired",
  "Цвета, формы и идеи встречаются в маленьких деталях — собери пейзаж под своё настроение.": "Colors, shapes, and ideas meet in the details. Paint a landscape that matches your mood.",
  "Природный": "Natural",
  "Зелёные тропы, движение листьев и живая тишина, в которой легко восстановиться.": "Green paths, drifting leaves, and a living quiet that makes it easy to recharge.",
  "Ностальгический": "Nostalgic",
  "Пиксельные огни, аркадные цвета и короткое путешествие в знакомый игровой ритм.": "Pixel lights, arcade colors, and a quick trip into a familiar game rhythm.",
  "Ламповый": "Cozy Vibes",
  "Тёплый свет, мягкие вещи и пространство, которое можно обустроить именно под себя.": "Warm light, soft textures, and a space you can make your own.",
};

let currentLanguage = 'ru';
/*
 * The page is authored in Russian and <html lang> starts as "ru", so the very
 * first setLanguage('ru') does not have to translate anything: skipping that
 * walk avoids a full-tree pass on every cold load. A stored "en" (or any other
 * locale) still differs here and gets translated as usual.
 */
let appliedLanguage = 'ru';
const textSources = new WeakMap();
const attributeSources = new WeakMap();
let languageToggle = null;
let languageOptions = null;

const LANGUAGE_STORAGE_KEY = 'vibefinder:lang';

function readStoredLanguage() {
  try {
    const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return localeCodes.includes(value) ? value : null;
  } catch (error) {
    return null;
  }
}

function storeLanguage(language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch (error) { }
}

export function translateText(source) {
  const text = String(source);
  if (currentLanguage === 'ru') return text;
  const key = text.trim();
  const exact = translationCatalog[key];
  if (exact === undefined) return text;
  return preserveWhitespace(text, exact);
}

function preserveWhitespace(source, translated) {
  const leading = source.match(/^\s*/)?.[0] || '';
  const trailing = source.match(/\s*$/)?.[0] || '';
  return `${leading}${translated}${trailing}`;
}

function isExcluded(node) {
  const element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  return !!(element && typeof element.closest === 'function' && element.closest('[data-no-i18n]'));
}

function localizeTextNode(node) {
  if (isExcluded(node)) return;
  if (!textSources.has(node)) textSources.set(node, node.nodeValue || '');
  const source = textSources.get(node);
  const translated = translateText(source);
  if (node.nodeValue !== translated) node.nodeValue = translated;
}

function localizeAttribute(element, name) {
  if (!attributeSources.has(element)) attributeSources.set(element, new Map());
  const sources = attributeSources.get(element);
  if (!sources.has(name)) sources.set(name, element.getAttribute(name) || '');
  const translated = translateText(sources.get(name));
  if (element.getAttribute(name) !== translated) element.setAttribute(name, translated);
}

const TRANSLATED_ATTRIBUTES = ['aria-label', 'aria-description', 'placeholder', 'title', 'alt'];

function translateAttributes(element) {
  TRANSLATED_ATTRIBUTES.forEach((name) => {
    if (element.hasAttribute(name)) localizeAttribute(element, name);
  });
}

function translateTree(root) {
  if (root.nodeType === Node.TEXT_NODE) {
    localizeTextNode(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root !== document.body) return;

  if (root instanceof Element) translateAttributes(root);

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      localizeTextNode(node);
    } else {
      translateAttributes(node);
    }
    node = walker.nextNode();
  }
}

export function setLanguage(language) {
  if (!localeCodes.includes(language)) return;
  const changed = appliedLanguage !== language;
  currentLanguage = language;
  appliedLanguage = language;
  document.documentElement.lang = localeMetadata[language].htmlLang;
  document.querySelectorAll('[data-language]').forEach((option) => {
    option.setAttribute('aria-pressed', String(option.dataset.language === language));
  });
  if (changed) translateTree(document.body);
  document.title = translateText('Vibe Finder');
  storeLanguage(language);
  window.dispatchEvent(new CustomEvent('vibe-language-change', { detail: { language } }));
}

export function closeLanguageOptions(returnFocus = false) {
  if (!languageOptions || !languageToggle) return;
  languageOptions.hidden = true;
  languageToggle.setAttribute('aria-expanded', 'false');
  if (returnFocus) languageToggle.focus();
}

export function initI18n(defaultLanguage = 'ru') {
  languageToggle = document.getElementById('language-toggle');
  languageOptions = document.getElementById('language-options');

  if (!languageToggle || !languageOptions) {
    // setLanguage() already walks the whole document, so translating it here
    // as well would double the work on every page load.
    setLanguage(readStoredLanguage() || defaultLanguage);
    return;
  }

  languageToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = languageOptions.hidden;
    languageOptions.hidden = !open;
    languageToggle.setAttribute('aria-expanded', String(open));
    if (open) languageOptions.querySelector('button[aria-pressed="true"]')?.focus();
  });

  languageOptions.addEventListener('click', (event) => {
    const option = event.target.closest('[data-language]');
    if (!option) return;
    event.stopPropagation();
    setLanguage(option.dataset.language);
    closeLanguageOptions(true);
  });

  document.addEventListener('click', (event) => {
    if (languageOptions.hidden) return;
    if (event.target.closest('#language-options') || event.target.closest('#language-toggle')) return;
    closeLanguageOptions();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || languageOptions.hidden) return;
    event.preventDefault();
    closeLanguageOptions(true);
  });

  languageOptions.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    closeLanguageOptions();
  });

  setLanguage(readStoredLanguage() || defaultLanguage);

  const translationObserver = new MutationObserver((records) => {
    records.forEach((record) => {
      if (record.type === 'characterData') {
        localizeTextNode(record.target);
        return;
      }
      if (record.type === 'attributes') {
        localizeAttribute(record.target, record.attributeName);
        return;
      }
      record.addedNodes.forEach((node) => translateTree(node));
    });
  });

  translationObserver.observe(document.body, {
    attributes: true,
    attributeFilter: TRANSLATED_ATTRIBUTES,
    characterData: true,
    childList: true,
    subtree: true,
  });
}
