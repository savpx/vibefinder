
export const vibeThemes = {
  cosmos: {
    title: 'Затерянный в космосе',
    titleGen: 'Затерянного в космосе',
    description: 'Плавное тёмно-фиолетовое пространство, мягкие звёзды и медитативная глубина. Здесь можно замедлиться и собраться с мыслями.',
  },
  solar: {
    title: 'Заряженный',
    titleGen: 'Заряженного',
    description: 'Тёплые жёлтые лучи, бодрящее сияние и очень приятная энергия. Это вайб для подъёма, мотивации и лёгкого драйва.',
  },
  neon: {
    title: 'Неоновый',
    titleGen: 'Неонового',
    description: 'Городские огни, чёрный фон и тикание ритма. Здесь можно включить характер и почувствовать ночную магию.',
  },
  forest: {
    title: 'Уединенный',
    titleGen: 'Уединённого',
    description: 'Тёплый зелёный воздух, мягкий свет и спокойные ритмы природы. Здесь можно переключиться на уют, тишину и восстановление.',
  },
  night: {
    title: 'Ночной',
    titleGen: 'Ночного',
    description: 'Тихий город, свет в окнах и неоновые вывески. Иди в собственном ритме и замечай маленькие огни вокруг.',
  },
  melancholic: {
    title: 'Меланхоличный',
    titleGen: 'Меланхоличного',
    description: 'Спокойные капли на стекле, тихие мысли и простор для чувств без спешки и оценок.',
  },
  zen: {
    title: 'Дзен',
    titleGen: 'Дзен',
    description: 'Чистые линии, водные переливы и медленный ритм, в котором можно просто присутствовать.',
  },
  chaotic: {
    title: 'Хаотичный',
    titleGen: 'Хаотичного',
    description: 'Яркие импульсы, неожиданные повороты и энергия, которой нужен простор для движения.',
  },
  happy: {
    title: 'Позитивный',
    titleGen: 'Позитивного',
    description: 'Лёгкое настроение, яркие цвета и повод замечать хорошее в самых простых моментах.',
  },
  mysterious: {
    title: 'Загадочный',
    titleGen: 'Загадочного',
    description: 'Полутени, загадки и любопытство, которое ведёт к ответам шаг за шагом.',
  },
  creative: {
    title: 'Вдохновленный',
    titleGen: 'Вдохновлённого',
    description: 'Идеи приходят из мелочей — обрывок разговора, цвет на стене, чужая музыка. В этом настроении хочется что-то сделать своими руками.',
  },
  nature: {
    title: 'Природный',
    titleGen: 'Природного',
    description: 'Зелёные тропы, движение листьев и живая тишина, в которой легко восстановиться.',
  },
  retro: {
    title: 'Ностальгический',
    titleGen: 'Ностальгического',
    description: 'Пиксельные огни, старая заставка и чувство, что этот вечер уже был однажды. Тёплая ностальгия без спешки.',
  },
  cozy: {
    title: 'Ламповый',
    titleGen: 'Лампового',
    description: 'Тёплый свет, мягкие вещи и пространство, которое можно обустроить именно под себя.',
  },
};

export const vibeShareSlugs = {
  cosmos: 'quiet-cosmos',
  solar: 'little-sunshine',
  neon: 'neon-after-dark',
  forest: 'forest-pause',
  night: 'night-walk',
  melancholic: 'rainy-reverie',
  zen: 'still-water',
  chaotic: 'bright-little-chaos',
  happy: 'sunny-joy',
  mysterious: 'secret-room',
  creative: 'creative-studio',
  nature: 'forest-wind',
  retro: 'retro-arcade',
  cozy: 'home-comfort',
};

export const vibeKeysByShareSlug = Object.fromEntries(
  Object.entries(vibeShareSlugs).map(([key, slug]) => [slug, key]),
);
