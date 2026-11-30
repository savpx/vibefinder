
export const questions = [
  {
    id: 'mood',
    text: 'Как ты себя сейчас чувствуешь?',
    options: [
      { label: 'Спокойно', vibeWeights: { cosmos: 3, zen: 2, forest: 2, nature: 1, melancholic: 1, cozy: 1 } },
      { label: 'Немного тревожно', vibeWeights: { melancholic: 2, mysterious: 2, cosmos: 1, night: 1 } },
      { label: 'Полон сил', vibeWeights: { solar: 3, chaotic: 2, neon: 2, happy: 1 } },
      { label: 'Устал, хочу отдохнуть', vibeWeights: { forest: 3, cozy: 3, nature: 2, zen: 2, cosmos: 2 } },
    ],
  },
  {
    id: 'energy',
    text: 'Какой атмосферы тебе сейчас хочется?',
    options: [
      { label: 'Спокойной и мягкой', vibeWeights: { zen: 3, cosmos: 2, forest: 2, cozy: 2, nature: 1 } },
      { label: 'Яркой и активной', vibeWeights: { solar: 3, chaotic: 2, happy: 1, neon: 1 } },
      { label: 'Ночной и динамичной', vibeWeights: { neon: 3, night: 3, chaotic: 1, mysterious: 1, retro: 1 } },
      { label: 'Тихой и расслабляющей', vibeWeights: { forest: 3, nature: 2, zen: 2, cosmos: 2, cozy: 1 } },
    ],
  },
  {
    id: 'action',
    text: 'Чем бы тебе хотелось заняться сейчас?',
    options: [
      { label: 'Побыть в тишине', vibeWeights: { cosmos: 3, zen: 3, forest: 2, nature: 1, melancholic: 1 } },
      { label: 'Заняться чем-нибудь творческим', vibeWeights: { creative: 3, neon: 2, chaotic: 2, happy: 1 } },
      { label: 'Послушать музыку и подвигаться', vibeWeights: { neon: 3, night: 2, retro: 1, chaotic: 1 } },
      { label: 'Отдохнуть и восстановить силы', vibeWeights: { forest: 3, cozy: 3, nature: 2, zen: 2 } },
    ],
  },
  {
    id: 'social',
    text: 'С кем тебе сейчас хотелось бы провести время?',
    options: [
      { label: 'Тихо пообщаться с близким человеком', vibeWeights: { cozy: 3, forest: 2, zen: 1, melancholic: 1, cosmos: 1 } },
      { label: 'Встретиться с друзьями и повеселиться', vibeWeights: { happy: 3, solar: 3, chaotic: 1 } },
      { label: 'Обсудить идеи и что-нибудь придумать', vibeWeights: { creative: 3, retro: 1, neon: 1, happy: 1 } },
      { label: 'Побыть одному', vibeWeights: { cosmos: 2, melancholic: 2, night: 2, mysterious: 1, forest: 1 } },
    ],
  },
  {
    id: 'rhythm',
    text: 'Какой темп тебе подходит сегодня?',
    options: [
      { label: 'Медленно и без спешки', vibeWeights: { cosmos: 3, zen: 2, melancholic: 2, forest: 1 } },
      { label: 'Бодро, хочется движения', vibeWeights: { solar: 3, happy: 2, chaotic: 1, neon: 1 } },
      { label: 'Быстро и насыщенно', vibeWeights: { neon: 3, night: 2, retro: 2, chaotic: 1 } },
      { label: 'Спокойно, чтобы отдохнуть', vibeWeights: { forest: 3, cozy: 2, nature: 2, zen: 1 } },
    ],
  },
  {
    id: 'place',
    text: 'Где тебе хотелось бы сейчас оказаться?',
    options: [
      { label: 'На тихой ночной улице', vibeWeights: { night: 3, neon: 2, melancholic: 1, mysterious: 1, cosmos: 1 } },
      { label: 'Дома у окна в дождливый день', vibeWeights: { melancholic: 3, cozy: 2, night: 1, zen: 1 } },
      { label: 'В мастерской или студии', vibeWeights: { creative: 3, retro: 1, happy: 1, chaotic: 1 } },
      { label: 'На солнечной тропе в лесу', vibeWeights: { nature: 3, forest: 3, solar: 2 } },
    ],
  },
  {
    id: 'tempo',
    text: 'Что тебе сегодня ближе?',
    options: [
      { label: 'Тихо и спокойно', vibeWeights: { zen: 3, cosmos: 2, melancholic: 1, forest: 1 } },
      { label: 'Спокойно, но интересно', vibeWeights: { mysterious: 2, creative: 2, cosmos: 1, zen: 1, happy: 1 } },
      { label: 'Быстро и спонтанно', vibeWeights: { chaotic: 3, neon: 2, solar: 2 } },
      { label: 'Легко и весело', vibeWeights: { happy: 3, retro: 2, solar: 1 } },
    ],
  },
  {
    id: 'company',
    text: 'Как бы ты провёл свободный вечер?',
    options: [
      { label: 'Остаться одному и отдохнуть', vibeWeights: { cosmos: 3, night: 2, forest: 2, melancholic: 1, zen: 1 } },
      { label: 'Провести время с близким человеком', vibeWeights: { cozy: 3, forest: 2, melancholic: 1 } },
      { label: 'Собраться с друзьями и сорваться куда-нибудь', vibeWeights: { chaotic: 3, happy: 3, solar: 2, neon: 1 } },
      { label: 'Пойти гулять без маршрута', vibeWeights: { nature: 3, mysterious: 2, night: 2, zen: 1 } },
    ],
  },
  {
    id: 'scene',
    text: 'Какая обстановка тебе сейчас нравится?',
    options: [
      { label: 'Ночной город с неоновыми огнями', vibeWeights: { neon: 3, night: 3, melancholic: 2, retro: 1 } },
      { label: 'Дождливое утро у окна', vibeWeights: { melancholic: 2, zen: 2, nature: 2, forest: 1, mysterious: 1 } },
      { label: 'Яркие цвета и пиксельные огни', vibeWeights: { retro: 3, solar: 2, neon: 1, happy: 1 } },
      { label: 'Тёплая комната с мягким светом', vibeWeights: { cozy: 3, forest: 2, melancholic: 1 } },
    ],
  },
  {
    id: 'activity',
    text: 'Чем бы ты занялся в ближайший час?',
    options: [
      { label: 'Исследовать новое место', vibeWeights: { mysterious: 3, night: 2, neon: 1, creative: 1 } },
      { label: 'Порисовать или что-нибудь придумать', vibeWeights: { creative: 3, happy: 1, zen: 1, mysterious: 1 } },
      { label: 'Сыграть в аркадную игру', vibeWeights: { retro: 3, neon: 2, chaotic: 2, happy: 1 } },
      { label: 'Устроиться поудобнее и отдохнуть', vibeWeights: { cozy: 3, zen: 3, forest: 1, cosmos: 1 } },
    ],
  },
];
