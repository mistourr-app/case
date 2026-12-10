/**
 * Russian case content banks and composer.
 *
 * Mirrors the English kit in `case-content.js`: ten settings, each with ten
 * objects, ten places, eight times, twelve roles and (for action kits) eight
 * actions. The difference is that every entry also carries the grammatical
 * forms the Russian clue renderer needs:
 *
 *   - object: nominative / accusative / genitive + gender,
 *   - place:  nominative / locative phrase / genitive + gender,
 *   - action: past forms by gender, short passive participle by gender and an
 *             impersonal plural used for place/time statements.
 *
 * Board labels are always the short nominative/infinitive value (`nom`, `inf`,
 * time text). The extra forms are private lexical data, stripped by
 * `publicCategories` just like the English `lex` table.
 *
 * Names are first names only. `RU_NAME_GENDER` maps each name to `m`/`f` so
 * past-tense verbs agree with the suspect, not with the object.
 */

import { createRng, randomInt } from './rng.js';

const forms = (m, f, n = m, pl = f) => ({ m, f, n, pl });

const BE = forms('был', 'была', 'было', 'были');
const SEEN = forms('замечен', 'замечена', 'замечено', 'замечены');
const LAST = forms('последним', 'последней', 'последним', 'последними');
const SHOULD = forms('должен', 'должна', 'должно', 'должны');

const item = (nom, gender, extra = {}) => ({
  nom,
  gender,
  plural: gender === 'pl',
  acc: extra.acc || nom,
  gen: extra.gen || nom,
});

const place = (nom, gender, loc, gen) => ({ nom, gender, loc, gen });

const action = (inf, past, part, imp) => ({ inf, past, part, imp });

const past = (m, f, n, pl) => forms(m, f, n, pl);

/** 88 first names, 44 feminine and 44 masculine. */
export const RU_NAME_BANK = Object.freeze([
  'Анна', 'Алиса', 'Белла', 'Вера', 'Галина', 'Дарья', 'Елена', 'Ева',
  'Жанна', 'Зоя', 'Ирина', 'Инга', 'Ксения', 'Клара', 'Лариса', 'Лидия',
  'Люба', 'Марина', 'Майя', 'Наталья', 'Нина', 'Ольга', 'Полина', 'Раиса',
  'Рита', 'Софья', 'Тамара', 'Татьяна', 'Ульяна', 'Эмма', 'Юлия', 'Яна',
  'Агата', 'Ада', 'Василиса', 'Грета', 'Диана', 'Есения', 'Ия', 'Карина',
  'Лина', 'Мила', 'Нора', 'Роза',
  'Андрей', 'Артём', 'Борис', 'Виктор', 'Глеб', 'Дмитрий', 'Егор', 'Иван',
  'Кирилл', 'Лев', 'Максим', 'Николай', 'Олег', 'Павел', 'Роман', 'Сергей',
  'Тимур', 'Фёдор', 'Юрий', 'Яков', 'Антон', 'Вадим', 'Валерий', 'Василий',
  'Григорий', 'Даниил', 'Евгений', 'Захар', 'Игорь', 'Константин', 'Леонид',
  'Матвей', 'Михаил', 'Никита', 'Пётр', 'Савелий', 'Семён', 'Степан',
  'Трофим', 'Филипп', 'Эдуард', 'Юлиан', 'Ярослав', 'Аркадий',
]);

const FEMININE = new Set(RU_NAME_BANK.slice(0, 44));
export const RU_NAME_GENDER = Object.freeze(
  Object.fromEntries(
    RU_NAME_BANK.map((name) => [name, FEMININE.has(name) ? 'f' : 'm']),
  ),
);

/** Title adjectives; each entry carries all four agreement forms. */
export const RU_TITLE_ADJECTIVES = Object.freeze([
  { m: 'тихий', f: 'тихая', n: 'тихое', pl: 'тихие' },
  { m: 'поздний', f: 'поздняя', n: 'позднее', pl: 'поздние' },
  { m: 'холодный', f: 'холодная', n: 'холодное', pl: 'холодные' },
  { m: 'пустой', f: 'пустая', n: 'пустое', pl: 'пустые' },
  { m: 'запертый', f: 'запертая', n: 'запертое', pl: 'запертые' },
  { m: 'чужой', f: 'чужая', n: 'чужое', pl: 'чужие' },
  { m: 'второй', f: 'вторая', n: 'второе', pl: 'вторые' },
  { m: 'лишний', f: 'лишняя', n: 'лишнее', pl: 'лишние' },
  { m: 'ночной', f: 'ночная', n: 'ночное', pl: 'ночные' },
  { m: 'последний', f: 'последняя', n: 'последнее', pl: 'последние' },
  { m: 'тёмный', f: 'тёмная', n: 'тёмное', pl: 'тёмные' },
  { m: 'маленький', f: 'маленькая', n: 'маленькое', pl: 'маленькие' },
  { m: 'забытый', f: 'забытая', n: 'забытое', pl: 'забытые' },
  { m: 'серебряный', f: 'серебряная', n: 'серебряное', pl: 'серебряные' },
  { m: 'зимний', f: 'зимняя', n: 'зимнее', pl: 'зимние' },
  { m: 'горький', f: 'горькая', n: 'горькое', pl: 'горькие' },
  { m: 'красный', f: 'красная', n: 'красное', pl: 'красные' },
  { m: 'синий', f: 'синяя', n: 'синее', pl: 'синие' },
]);

/** Title recipes. Slots are filled by `generateRuTheme`; no slot is optional. */
export const RU_TITLE_PATTERNS = Object.freeze([
  '{AdjPlace} {Place}',
  '{Place}, {Time}',
  'После {Time}',
  '{Name} и {Object}',
  '{AdjObject} {Object}',
  '{Time} {PlaceLoc}',
  'Что осталось {PlaceLoc}',
  '{Object} {PlaceLoc}',
  '{Name}: {Object}',
  '{AdjFem} ночь {PlaceLoc}',
  'Никого {PlaceLoc}',
  '{PlaceEmpty}',
  '{Name} {PlaceLoc}',
  '{Place} и {Name}',
  '{Role} и {Object}',
  'Пятеро {PlaceLoc}',
  'Ночь {PlaceLoc}',
  '{Place} без {ObjectGen}',
  '{Name}, {Role}',
  '{ObjectLost}',
  '{ObjectLostAdj}',
  '{Object} из {PlaceGen}',
  '{Hour}',
  '{Place}: {Hour}',
  '{AdjPlace} {Place} в {Time}',
  '{Object} в {Time}',
  'В {Time} {PlaceLoc}',
  '{Place} после {Time}',
  '{Name} без {ObjectGen}',
  '{Name} в {Time}',
  '{Hour} {PlaceLoc}',
  '{Role} {PlaceLoc}',
  '{Place}, {Hour}',
  'Пятеро и {Object}',
  '{AdjObject} {Object} {PlaceLoc}',
  '{Name} и {Place}',
]);

export const RU_DESCRIPTION_OPENERS = Object.freeze([
  '{placeLoc} к вечеру должно было быть тихо.',
  'К {timeRaw} {placeLoc} уже никого не ждали.',
  '{placeNom} в этот вечер закрыли раньше обычного.',
  'После {timeRaw} {placeLoc} должно было оставаться пустым.',
  'Всё ещё горел свет {placeLoc}, хотя было уже {timeRaw}.',
  '{leftLast}, так говорят.',
  'В {settingLoc} гасили свет поздно.',
  '{objectAcc} в тот вечер искали дольше всего.',
]);

export const RU_DESCRIPTION_MIDDLES = Object.freeze([
  'Кто-то побывал {placeLoc}: {objectMoved} с места.',
  '{objectTurned}, и это заметили все.',
  'На полу остался след, а {objectLay} не на своём месте.',
  '{objectAcc} переставили, а {placeLoc} потом было слишком чисто.',
  'Дверь стояла открытой, {objectMoved}, и {placeLoc} пахло дождём.',
  '{objectDrew} все взгляды, а {placeStayed} на втором плане.',
  '{placeLoc} всё переставили, а {objectAcc} потом долго искали.',
  '{objectLay} не {placeLoc}, хотя {objectShould}.',
]);

export const RU_DESCRIPTION_CLOSERS = Object.freeze([
  '{names} помнят этот вечер по-разному.',
  'Пятеро были рядом, и {name} тоже что-то скрывает.',
  'Пять версий, одно место, и {nameA} не сходится с {nameB}.',
  '{names} рассказывают всё по-разному.',
  '{nameA} и {nameB} помнят остальное совсем не так.',
  '{placeLoc} в тот вечер было пятеро, и {nameA} рассказывает это иначе.',
  'Пять человек — пять историй, и {nameB} путается в деталях.',
  '{names} были там, и каждый рассказывает это по-своему.',
]);

function setting({
  id,
  label,
  settingNoun,
  settingLoc,
  thirdRole,
  keys,
  labels,
  itemVerb,
  roles,
  objects,
  places,
  times,
  actions = [],
  titleHours,
}) {
  return {
    id,
    label,
    settingNoun,
    settingLoc,
    thirdRole,
    keys,
    labels,
    itemVerb,
    roles,
    objects,
    places,
    times,
    actions,
    titleHours,
  };
}

export const RU_SETTINGS = Object.freeze([
  setting({
    id: 'red-room',
    label: 'Загородный дом',
    settingNoun: 'загородный дом',
    settingLoc: 'в загородном доме',
    thirdRole: 'time',
    keys: { object: 'object', place: 'room', third: 'time' },
    labels: { object: 'Предмет', place: 'Комната', third: 'Время' },
    itemVerb: { m: 'держал', f: 'держала', base: 'держать' },
    roles: [
      'дворецкий', 'горничная', 'повар', 'садовник', 'шофёр', 'гувернантка',
      'экономка', 'секретарь', 'камердинер', 'сторож', 'кухарка', 'посыльный',
    ],
    objects: [
      item('ключ', 'm', { gen: 'ключа' }),
      item('письмо', 'n', { gen: 'письма' }),
      item('бокал', 'm', { gen: 'бокала' }),
      item('перчатка', 'f', { acc: 'перчатку', gen: 'перчатки' }),
      item('трубка', 'f', { acc: 'трубку', gen: 'трубки' }),
      item('свеча', 'f', { acc: 'свечу', gen: 'свечи' }),
      item('журнал', 'm', { gen: 'журнала' }),
      item('платок', 'm', { gen: 'платка' }),
      item('брошь', 'f', { gen: 'броши' }),
      item('графин', 'm', { gen: 'графина' }),
    ],
    places: [
      place('кабинет', 'm', 'в кабинете', 'кабинета'),
      place('библиотека', 'f', 'в библиотеке', 'библиотеки'),
      place('кухня', 'f', 'на кухне', 'кухни'),
      place('холл', 'm', 'в холле', 'холла'),
      place('сад', 'm', 'в саду', 'сада'),
      place('подвал', 'm', 'в подвале', 'подвала'),
      place('чердак', 'm', 'на чердаке', 'чердака'),
      place('столовая', 'f', 'в столовой', 'столовой'),
      place('детская', 'f', 'в детской', 'детской'),
      place('терраса', 'f', 'на террасе', 'террасы'),
    ],
    times: ['21:15', '21:30', '21:45', '22:00', '22:15', '22:30', '22:45', '23:00'],
    titleHours: ['полночь', 'одиннадцатый час', 'поздний вечер', 'после ужина'],
  }),
  setting({
    id: 'blue-garden',
    label: 'Усадьба с садом',
    settingNoun: 'сад при усадьбе',
    settingLoc: 'в усадьбе с садом',
    thirdRole: 'time',
    keys: { object: 'tool', place: 'place', third: 'hour' },
    labels: { object: 'Инструмент', place: 'Место', third: 'Час' },
    itemVerb: { m: 'носил', f: 'носила', base: 'носить' },
    roles: [
      'садовник', 'шофёр', 'повар', 'врач', 'горничная', 'дворецкий',
      'смотритель', 'экономка', 'ботаник', 'конюх', 'носильщик', 'сиделка',
    ],
    objects: [
      item('секатор', 'm', { gen: 'секатора' }),
      item('лопатка', 'f', { acc: 'лопатку', gen: 'лопатки' }),
      item('верёвка', 'f', { acc: 'верёвку', gen: 'верёвки' }),
      item('нож', 'm', { gen: 'ножа' }),
      item('фонарь', 'm', { gen: 'фонаря' }),
      item('семена', 'pl', { gen: 'семян' }),
      item('лейка', 'f', { acc: 'лейку', gen: 'лейки' }),
      item('корзина', 'f', { acc: 'корзину', gen: 'корзины' }),
      item('лопата', 'f', { acc: 'лопату', gen: 'лопаты' }),
      item('шпагат', 'm', { gen: 'шпагата' }),
    ],
    places: [
      place('теплица', 'f', 'в теплице', 'теплицы'),
      place('фонтан', 'm', 'у фонтана', 'фонтана'),
      place('калитка', 'f', 'у калитки', 'калитки'),
      place('сарай', 'm', 'в сарае', 'сарая'),
      place('дорожка', 'f', 'на дорожке', 'дорожки'),
      place('изгородь', 'f', 'у изгороди', 'изгороди'),
      place('сад', 'm', 'в саду', 'сада'),
      place('пруд', 'm', 'у пруда', 'пруда'),
      place('парник', 'm', 'в парнике', 'парника'),
      place('лужайка', 'f', 'на лужайке', 'лужайки'),
    ],
    times: ['06:10', '06:25', '06:40', '06:55', '07:10', '07:25', '07:40', '07:55'],
    titleHours: ['первый свет', 'шесть тридцать', 'раннее утро', 'синий час'],
  }),
  setting({
    id: 'green-hour',
    label: 'Дом с часами',
    settingNoun: 'дом с часами',
    settingLoc: 'в доме с часами',
    thirdRole: 'action',
    keys: { object: 'object', place: 'location', third: 'action' },
    labels: { object: 'Предмет', place: 'Место', third: 'Действие' },
    itemVerb: { m: 'держал', f: 'держала', base: 'держать' },
    roles: [
      'повар', 'врач', 'садовник', 'шофёр', 'горничная', 'дворецкий',
      'часовщик', 'экономка', 'гувернантка', 'носильщик', 'сиделка', 'секретарь',
    ],
    objects: [
      item('чайник', 'm', { gen: 'чайника' }),
      item('шарф', 'm', { gen: 'шарфа' }),
      item('часы', 'pl', { gen: 'часов' }),
      item('журнал', 'm', { gen: 'журнала' }),
      item('свеча', 'f', { acc: 'свечу', gen: 'свечи' }),
      item('чашка', 'f', { acc: 'чашку', gen: 'чашки' }),
      item('ложка', 'f', { acc: 'ложку', gen: 'ложки' }),
      item('книга', 'f', { acc: 'книгу', gen: 'книги' }),
      item('пальто', 'n', { gen: 'пальто' }),
      item('письмо', 'n', { gen: 'письма' }),
    ],
    places: [
      place('кухня', 'f', 'на кухне', 'кухни'),
      place('холл', 'm', 'в холле', 'холла'),
      place('кабинет', 'm', 'в кабинете', 'кабинета'),
      place('сад', 'm', 'в саду', 'сада'),
      place('теплица', 'f', 'в теплице', 'теплицы'),
      place('кладовая', 'f', 'в кладовой', 'кладовой'),
      place('лестница', 'f', 'на лестнице', 'лестницы'),
      place('гостиная', 'f', 'в гостиной', 'гостиной'),
      place('подвал', 'm', 'в подвале', 'подвала'),
      place('крыльцо', 'n', 'на крыльце', 'крыльца'),
    ],
    actions: [
      action('протирать', past('протирал', 'протирала', 'протирало', 'протирали'),
        forms('протёрт', 'протёрта', 'протёрто', 'протёрты'), 'протирали'),
      action('переставлять', past('переставлял', 'переставляла', 'переставляло', 'переставляли'),
        forms('переставлен', 'переставлена', 'переставлено', 'переставлены'), 'переставляли'),
      action('заворачивать', past('заворачивал', 'заворачивала', 'заворачивало', 'заворачивали'),
        forms('завёрнут', 'завёрнута', 'завёрнуто', 'завёрнуты'), 'заворачивали'),
      action('прятать', past('прятал', 'прятала', 'прятало', 'прятали'),
        forms('спрятан', 'спрятана', 'спрятано', 'спрятаны'), 'прятали'),
      action('мыть', past('мыл', 'мыла', 'мыло', 'мыли'),
        forms('вымыт', 'вымыта', 'вымыто', 'вымыты'), 'мыли'),
      action('нести', past('нёс', 'несла', 'несло', 'несли'),
        forms('отнесён', 'отнесена', 'отнесено', 'отнесены'), 'несли'),
      action('ронять', past('ронял', 'роняла', 'роняло', 'роняли'),
        forms('уронен', 'уронена', 'уронено', 'уронены'), 'роняли'),
      action('складывать', past('складывал', 'складывала', 'складывало', 'складывали'),
        forms('сложен', 'сложена', 'сложено', 'сложены'), 'складывали'),
    ],
    times: ['21:15', '21:30', '21:45', '22:00', '22:15', '22:30', '22:45', '23:00'],
    titleHours: ['полночь', 'одиннадцатый час', 'поздний вечер', 'после чая'],
  }),
  setting({
    id: 'night-theatre',
    label: 'Ночной театр',
    settingNoun: 'театр',
    settingLoc: 'в театре',
    thirdRole: 'time',
    keys: { object: 'prop', place: 'area', third: 'time' },
    labels: { object: 'Реквизит', place: 'Зона', third: 'Время' },
    itemVerb: { m: 'носил', f: 'носила', base: 'носить' },
    roles: [
      'актёр', 'монтировщик', 'драматург', 'суфлёр', 'костюмер', 'дирижёр',
      'билетёр', 'критик', 'дублёр', 'администратор', 'сторож', 'пианист',
    ],
    objects: [
      item('афиша', 'f', { acc: 'афишу', gen: 'афиши' }),
      item('маска', 'f', { acc: 'маску', gen: 'маски' }),
      item('перчатка', 'f', { acc: 'перчатку', gen: 'перчатки' }),
      item('фонарь', 'm', { gen: 'фонаря' }),
      item('сценарий', 'm', { gen: 'сценария' }),
      item('брошь', 'f', { gen: 'броши' }),
      item('ключ', 'm', { gen: 'ключа' }),
      item('бокал', 'm', { gen: 'бокала' }),
      item('плащ', 'm', { gen: 'плаща' }),
      item('блокнот', 'm', { gen: 'блокнота' }),
    ],
    places: [
      place('сцена', 'f', 'на сцене', 'сцены'),
      place('гримёрная', 'f', 'в гримёрной', 'гримёрной'),
      place('кулисы', 'pl', 'в кулисах', 'кулис'),
      place('фойе', 'n', 'в фойе', 'фойе'),
      place('балкон', 'm', 'на балконе', 'балкона'),
      place('партер', 'm', 'в партере', 'партера'),
      place('касса', 'f', 'у кассы', 'кассы'),
      place('зал', 'm', 'в зале', 'зала'),
      place('костюмерная', 'f', 'в костюмерной', 'костюмерной'),
      place('буфет', 'm', 'в буфете', 'буфета'),
    ],
    times: ['22:40', '22:55', '23:10', '23:25', '23:40', '23:55', '00:10', '00:25'],
    titleHours: ['последний звонок', 'одиннадцать пятнадцать', 'после спектакля', 'занавес'],
  }),
  setting({
    id: 'harbour-hotel',
    label: 'Портовая гостиница',
    settingNoun: 'портовая гостиница',
    settingLoc: 'в портовой гостинице',
    thirdRole: 'action',
    keys: { object: 'object', place: 'area', third: 'action' },
    labels: { object: 'Предмет', place: 'Зона', third: 'Действие' },
    itemVerb: { m: 'оставил', f: 'оставила', base: 'оставить' },
    roles: [
      'носильщик', 'портье', 'повар', 'постоялец', 'матрос', 'инспектор',
      'горничная', 'управляющий', 'пианист', 'официант', 'механик', 'стюард',
    ],
    objects: [
      item('чемодан', 'm', { gen: 'чемодана' }),
      item('ключ', 'm', { gen: 'ключа' }),
      item('телеграмма', 'f', { acc: 'телеграмму', gen: 'телеграммы' }),
      item('пальто', 'n', { gen: 'пальто' }),
      item('зонт', 'm', { gen: 'зонта' }),
      item('журнал', 'm', { gen: 'журнала' }),
      item('бокал', 'm', { gen: 'бокала' }),
      item('фотоаппарат', 'm', { gen: 'фотоаппарата' }),
      item('письмо', 'n', { gen: 'письма' }),
      item('шарф', 'm', { gen: 'шарфа' }),
    ],
    places: [
      place('вестибюль', 'm', 'в вестибюле', 'вестибюля'),
      place('пирс', 'm', 'на пирсе', 'пирса'),
      place('столовая', 'f', 'в столовой', 'столовой'),
      place('лифт', 'm', 'в лифте', 'лифта'),
      place('коридор', 'm', 'в коридоре', 'коридора'),
      place('кухня', 'f', 'на кухне', 'кухни'),
      place('терраса', 'f', 'на террасе', 'террасы'),
      place('сарай', 'm', 'в сарае', 'сарая'),
      place('номер', 'm', 'в номере', 'номера'),
      place('бар', 'm', 'в баре', 'бара'),
    ],
    actions: [
      action('проверять', past('проверял', 'проверяла', 'проверяло', 'проверяли'),
        forms('проверен', 'проверена', 'проверено', 'проверены'), 'проверяли'),
      action('укладывать', past('укладывал', 'укладывала', 'укладывало', 'укладывали'),
        forms('уложен', 'уложена', 'уложено', 'уложены'), 'укладывали'),
      action('вытирать', past('вытирал', 'вытирала', 'вытирало', 'вытирали'),
        forms('вытерт', 'вытерта', 'вытерто', 'вытерты'), 'вытирали'),
      action('поднимать', past('поднимал', 'поднимала', 'поднимало', 'поднимали'),
        forms('поднят', 'поднята', 'поднято', 'подняты'), 'поднимали'),
      action('опускать', past('опускал', 'опускала', 'опускало', 'опускали'),
        forms('опущен', 'опущена', 'опущено', 'опущены'), 'опускали'),
      action('заворачивать', past('заворачивал', 'заворачивала', 'заворачивало', 'заворачивали'),
        forms('завёрнут', 'завёрнута', 'завёрнуто', 'завёрнуты'), 'заворачивали'),
      action('мыть', past('мыл', 'мыла', 'мыло', 'мыли'),
        forms('вымыт', 'вымыта', 'вымыто', 'вымыты'), 'мыли'),
      action('переставлять', past('переставлял', 'переставляла', 'переставляло', 'переставляли'),
        forms('переставлен', 'переставлена', 'переставлено', 'переставлены'), 'переставляли'),
    ],
    times: ['22:15', '22:30', '22:45', '23:00', '23:15', '23:30', '23:45', '00:00'],
    titleHours: ['последний паром', 'после одиннадцати', 'последняя лодка', 'отлив'],
  }),
  setting({
    id: 'winter-observatory',
    label: 'Горная обсерватория',
    settingNoun: 'обсерватория',
    settingLoc: 'в горной обсерватории',
    thirdRole: 'time',
    keys: { object: 'object', place: 'room', third: 'hour' },
    labels: { object: 'Предмет', place: 'Комната', third: 'Час' },
    itemVerb: { m: 'держал', f: 'держала', base: 'держать' },
    roles: [
      'астроном', 'повар', 'инженер', 'проводник', 'фотограф', 'смотритель',
      'пилот', 'сиделка', 'шофёр', 'студент', 'механик', 'ассистент',
    ],
    objects: [
      item('журнал', 'm', { gen: 'журнала' }),
      item('термос', 'm', { gen: 'термоса' }),
      item('фонарь', 'm', { gen: 'фонаря' }),
      item('пальто', 'n', { gen: 'пальто' }),
      item('письмо', 'n', { gen: 'письма' }),
      item('ключ', 'm', { gen: 'ключа' }),
      item('фотоаппарат', 'm', { gen: 'фотоаппарата' }),
      item('компас', 'm', { gen: 'компаса' }),
      item('одеяло', 'n', { gen: 'одеяла' }),
      item('телескоп', 'm', { gen: 'телескопа' }),
    ],
    places: [
      place('купол', 'm', 'в куполе', 'купола'),
      place('лаборатория', 'f', 'в лаборатории', 'лаборатории'),
      place('кухня', 'f', 'на кухне', 'кухни'),
      place('спальня', 'f', 'в спальне', 'спальни'),
      place('лестница', 'f', 'на лестнице', 'лестницы'),
      place('крыша', 'f', 'на крыше', 'крыши'),
      place('кладовая', 'f', 'в кладовой', 'кладовой'),
      place('радиорубка', 'f', 'в радиорубке', 'радиорубки'),
      place('вход', 'm', 'у входа', 'входа'),
      place('галерея', 'f', 'в галерее', 'галереи'),
    ],
    times: ['19:05', '19:20', '19:35', '19:50', '20:05', '20:20', '20:35', '20:50'],
    titleHours: ['первый снег', 'семь тридцать', 'холодный час', 'перед рассветом'],
  }),
  setting({
    id: 'vineyard',
    label: 'Винодельня',
    settingNoun: 'винодельня',
    settingLoc: 'на винодельне',
    thirdRole: 'action',
    keys: { object: 'object', place: 'place', third: 'action' },
    labels: { object: 'Предмет', place: 'Место', third: 'Действие' },
    itemVerb: { m: 'носил', f: 'носила', base: 'носить' },
    roles: [
      'винодел', 'сборщик', 'повар', 'бондарь', 'шофёр', 'горничная',
      'бригадир', 'погребщик', 'садовник', 'гость', 'торговец', 'стюард',
    ],
    objects: [
      item('корзина', 'f', { acc: 'корзину', gen: 'корзины' }),
      item('секатор', 'm', { gen: 'секатора' }),
      item('бутылка', 'f', { acc: 'бутылку', gen: 'бутылки' }),
      item('журнал', 'm', { gen: 'журнала' }),
      item('ключ', 'm', { gen: 'ключа' }),
      item('перчатка', 'f', { acc: 'перчатку', gen: 'перчатки' }),
      item('лампа', 'f', { acc: 'лампу', gen: 'лампы' }),
      item('ящик', 'm', { gen: 'ящика' }),
      item('штопор', 'm', { gen: 'штопора' }),
      item('блокнот', 'm', { gen: 'блокнота' }),
    ],
    places: [
      place('погреб', 'm', 'в погребе', 'погреба'),
      place('давильня', 'f', 'в давильне', 'давильни'),
      place('виноградник', 'm', 'в винограднике', 'виноградника'),
      place('терраса', 'f', 'на террасе', 'террасы'),
      place('калитка', 'f', 'у калитки', 'калитки'),
      place('амбар', 'm', 'в амбаре', 'амбара'),
      place('кухня', 'f', 'на кухне', 'кухни'),
      place('столовая', 'f', 'в столовой', 'столовой'),
      place('дорожка', 'f', 'на дорожке', 'дорожки'),
      place('колодец', 'm', 'у колодца', 'колодца'),
    ],
    actions: [
      action('разбирать', past('разбирал', 'разбирала', 'разбирало', 'разбирали'),
        forms('разобран', 'разобрана', 'разобрано', 'разобраны'), 'разбирали'),
      action('нести', past('нёс', 'несла', 'несло', 'несли'),
        forms('отнесён', 'отнесена', 'отнесено', 'отнесены'), 'несли'),
      action('мыть', past('мыл', 'мыла', 'мыло', 'мыли'),
        forms('вымыт', 'вымыта', 'вымыто', 'вымыты'), 'мыли'),
      action('загружать', past('загружал', 'загружала', 'загружало', 'загружали'),
        forms('загружен', 'загружена', 'загружено', 'загружены'), 'загружали'),
      action('запечатывать', past('запечатывал', 'запечатывала', 'запечатывало', 'запечатывали'),
        forms('запечатан', 'запечатана', 'запечатано', 'запечатаны'), 'запечатывали'),
      action('переставлять', past('переставлял', 'переставляла', 'переставляло', 'переставляли'),
        forms('переставлен', 'переставлена', 'переставлено', 'переставлены'), 'переставляли'),
      action('подписывать', past('подписывал', 'подписывала', 'подписывало', 'подписывали'),
        forms('подписан', 'подписана', 'подписано', 'подписаны'), 'подписывали'),
      action('пересчитывать', past('пересчитывал', 'пересчитывала', 'пересчитывало', 'пересчитывали'),
        forms('пересчитан', 'пересчитана', 'пересчитано', 'пересчитаны'), 'пересчитывали'),
    ],
    times: ['17:20', '17:35', '17:50', '18:05', '18:20', '18:35', '18:50', '19:05'],
    titleHours: ['последний свет', 'шесть двадцать', 'час сбора', 'сумерки'],
  }),
  setting({
    id: 'museum',
    label: 'Музей',
    settingNoun: 'музей',
    settingLoc: 'в музее',
    thirdRole: 'time',
    keys: { object: 'object', place: 'room', third: 'time' },
    labels: { object: 'Предмет', place: 'Комната', third: 'Время' },
    itemVerb: { m: 'носил', f: 'носила', base: 'носить' },
    roles: [
      'хранитель', 'охранник', 'реставратор', 'архивист', 'экскурсовод', 'уборщик',
      'учёный', 'фотограф', 'клерк', 'инженер', 'меценат', 'служитель',
    ],
    objects: [
      item('статуэтка', 'f', { acc: 'статуэтку', gen: 'статуэтки' }),
      item('ключ', 'm', { gen: 'ключа' }),
      item('факел', 'm', { gen: 'факела' }),
      item('перчатка', 'f', { acc: 'перчатку', gen: 'перчатки' }),
      item('каталог', 'm', { gen: 'каталога' }),
      item('рама', 'f', { acc: 'раму', gen: 'рамы' }),
      item('письмо', 'n', { gen: 'письма' }),
      item('линза', 'f', { acc: 'линзу', gen: 'линзы' }),
      item('значок', 'm', { gen: 'значка' }),
      item('зонт', 'm', { gen: 'зонта' }),
    ],
    places: [
      place('галерея', 'f', 'в галерее', 'галереи'),
      place('архив', 'm', 'в архиве', 'архива'),
      place('мастерская', 'f', 'в мастерской', 'мастерской'),
      place('гардероб', 'm', 'в гардеробе', 'гардероба'),
      place('двор', 'm', 'во дворе', 'двора'),
      place('кладовая', 'f', 'в кладовой', 'кладовой'),
      place('библиотека', 'f', 'в библиотеке', 'библиотеки'),
      place('вход', 'm', 'у входа', 'входа'),
      place('кабинет', 'm', 'в кабинете', 'кабинета'),
      place('подвал', 'm', 'в подвале', 'подвала'),
    ],
    times: ['18:00', '18:15', '18:30', '18:45', '19:00', '19:15', '19:30', '19:45'],
    titleHours: ['закрытие', 'после шести', 'пустая галерея', 'последний обход'],
  }),
  setting({
    id: 'riverboat',
    label: 'Речной пароход',
    settingNoun: 'речной пароход',
    settingLoc: 'на речном пароходе',
    thirdRole: 'time',
    keys: { object: 'object', place: 'area', third: 'time' },
    labels: { object: 'Предмет', place: 'Зона', third: 'Время' },
    itemVerb: { m: 'оставил', f: 'оставила', base: 'оставить' },
    roles: [
      'капитан', 'стюард', 'повар', 'матрос', 'пассажир', 'механик',
      'проводник', 'артист', 'лоцман', 'врач', 'клерк', 'охранник',
    ],
    objects: [
      item('билет', 'm', { gen: 'билета' }),
      item('ключ', 'm', { gen: 'ключа' }),
      item('журнал', 'm', { gen: 'журнала' }),
      item('бокал', 'm', { gen: 'бокала' }),
      item('пальто', 'n', { gen: 'пальто' }),
      item('письмо', 'n', { gen: 'письма' }),
      item('фонарь', 'm', { gen: 'фонаря' }),
      item('фотоаппарат', 'm', { gen: 'фотоаппарата' }),
      item('чемодан', 'm', { gen: 'чемодана' }),
      item('шарф', 'm', { gen: 'шарфа' }),
    ],
    places: [
      place('палуба', 'f', 'на палубе', 'палубы'),
      place('каюта', 'f', 'в каюте', 'каюты'),
      place('салон', 'm', 'в салоне', 'салона'),
      place('камбуз', 'm', 'на камбузе', 'камбуза'),
      place('мостик', 'm', 'на мостике', 'мостика'),
      place('трюм', 'm', 'в трюме', 'трюма'),
      place('корма', 'f', 'на корме', 'кормы'),
      place('нос', 'm', 'на носу', 'носа'),
      place('столовая', 'f', 'в столовой', 'столовой'),
      place('кубрик', 'm', 'в кубрике', 'кубрика'),
    ],
    times: ['20:10', '20:25', '20:40', '20:55', '21:10', '21:25', '21:40', '21:55'],
    titleHours: ['последний рейс', 'девять пятнадцать', 'полночный звонок', 'вниз по реке'],
  }),
  setting({
    id: 'radio-station',
    label: 'Радиостанция',
    settingNoun: 'радиостанция',
    settingLoc: 'на радиостанции',
    thirdRole: 'action',
    keys: { object: 'object', place: 'room', third: 'action' },
    labels: { object: 'Предмет', place: 'Комната', third: 'Действие' },
    itemVerb: { m: 'оставил', f: 'оставила', base: 'оставить' },
    roles: [
      'диктор', 'инженер', 'продюсер', 'автор', 'охранник', 'уборщик',
      'техник', 'редактор', 'гость', 'управляющий', 'клерк', 'шофёр',
    ],
    objects: [
      item('плёнка', 'f', { acc: 'плёнку', gen: 'плёнки' }),
      item('ключ', 'm', { gen: 'ключа' }),
      item('журнал', 'm', { gen: 'журнала' }),
      item('кружка', 'f', { acc: 'кружку', gen: 'кружки' }),
      item('пальто', 'n', { gen: 'пальто' }),
      item('письмо', 'n', { gen: 'письма' }),
      item('наушники', 'pl', { gen: 'наушников' }),
      item('сценарий', 'm', { gen: 'сценария' }),
      item('лампа', 'f', { acc: 'лампу', gen: 'лампы' }),
      item('блокнот', 'm', { gen: 'блокнота' }),
    ],
    places: [
      place('студия', 'f', 'в студии', 'студии'),
      place('аппаратная', 'f', 'в аппаратной', 'аппаратной'),
      place('кабинет', 'm', 'в кабинете', 'кабинета'),
      place('коридор', 'm', 'в коридоре', 'коридора'),
      place('крыша', 'f', 'на крыше', 'крыши'),
      place('кухня', 'f', 'на кухне', 'кухни'),
      place('архив', 'm', 'в архиве', 'архива'),
      place('вход', 'm', 'у входа', 'входа'),
      place('передатчик', 'm', 'у передатчика', 'передатчика'),
      place('лестница', 'f', 'на лестнице', 'лестницы'),
    ],
    actions: [
      action('записывать', past('записывал', 'записывала', 'записывало', 'записывали'),
        forms('записан', 'записана', 'записано', 'записаны'), 'записывали'),
      action('редактировать', past('редактировал', 'редактировала', 'редактировало', 'редактировали'),
        forms('отредактирован', 'отредактирована', 'отредактировано', 'отредактированы'), 'редактировали'),
      action('печатать', past('печатал', 'печатала', 'печатало', 'печатали'),
        forms('напечатан', 'напечатана', 'напечатано', 'напечатаны'), 'печатали'),
      action('нести', past('нёс', 'несла', 'несло', 'несли'),
        forms('отнесён', 'отнесена', 'отнесено', 'отнесены'), 'несли'),
      action('мыть', past('мыл', 'мыла', 'мыло', 'мыли'),
        forms('вымыт', 'вымыта', 'вымыто', 'вымыты'), 'мыли'),
      action('переставлять', past('переставлял', 'переставляла', 'переставляло', 'переставляли'),
        forms('переставлен', 'переставлена', 'переставлено', 'переставлены'), 'переставляли'),
      action('проверять', past('проверял', 'проверяла', 'проверяло', 'проверяли'),
        forms('проверен', 'проверена', 'проверено', 'проверены'), 'проверяли'),
      action('запирать', past('запирал', 'запирала', 'запирало', 'запирали'),
        forms('заперт', 'заперта', 'заперто', 'заперты'), 'запирали'),
    ],
    times: ['22:00', '22:15', '22:30', '22:45', '23:00', '23:15', '23:30', '23:45'],
    titleHours: ['мёртвый эфир', 'после десяти', 'ночной эфир', 'отбой'],
  }),
]);

function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomInt(rng, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function pickOne(items, rng) {
  return items[randomInt(rng, items.length)];
}

function pickMany(items, count, rng) {
  return shuffle(items, rng).slice(0, count);
}

function fill(template, slots) {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    const value = slots[key];
    return value === undefined ? match : value;
  });
}

function capFirst(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean ? `${clean.charAt(0).toUpperCase()}${clean.slice(1)}` : clean;
}

function lexFor(entries, key) {
  return Object.fromEntries(entries.map((entry) => [entry[key], entry]));
}

function actionLexFor(entries) {
  return Object.fromEntries(entries.map((entry) => [entry.inf, entry]));
}

function joinNames(names) {
  if (names.length <= 1) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} и ${names[names.length - 1]}`;
}

const MISSING = forms('пропал', 'пропала', 'пропало', 'пропали');
const MOVED = forms('сдвинулся', 'сдвинулась', 'сдвинулось', 'сдвинулись');
const TURNED = forms('оказался', 'оказалась', 'оказалось', 'оказались');
const LAY = forms('лежал', 'лежала', 'лежало', 'лежали');
const DREW = forms('привлекал', 'привлекала', 'привлекало', 'привлекали');
const STAYED = forms('оставался', 'оставалась', 'оставалось', 'оставались');
const LEFT = forms('ушёл', 'ушла', 'ушло', 'ушли');
const EMPTY = forms('пуст', 'пуста', 'пусто', 'пусты');
const LOST = forms('пропавший', 'пропавшая', 'пропавшее', 'пропавшие');

function titleSlots({ placeEntry, objectEntry, timeValue, titleHours, names, roles, rng }) {
  const adjective = () => pickOne(RU_TITLE_ADJECTIVES, rng);
  return {
    AdjPlace: adjective()[placeEntry.gender],
    AdjObject: adjective()[objectEntry.gender],
    AdjFem: adjective().f,
    Place: placeEntry.nom,
    PlaceLoc: placeEntry.loc,
    PlaceGen: placeEntry.gen,
    PlaceEmpty: `${placeEntry.nom} ${BE[placeEntry.gender]} ${EMPTY[placeEntry.gender]}`,
    Object: objectEntry.nom,
    ObjectGen: objectEntry.gen,
    ObjectLost: `${objectEntry.nom} ${MISSING[objectEntry.gender]}`,
    ObjectLostAdj: `${LOST[objectEntry.gender]} ${objectEntry.nom}`,
    Time: timeValue,
    Hour: pickOne(titleHours, rng),
    Name: pickOne(names, rng),
    Role: pickOne(roles, rng),
  };
}

/**
 * Compose one Russian theme for a seed. Deterministic for the same seed, salt
 * and optional setting index, exactly like the English composer.
 */
export function generateRuTheme({ seed = 1, salt = 0, settingIndex = null } = {}) {
  const mix =
    ((seed >>> 0) ^
      Math.imul((salt | 0) + 1, 0x9e3779b1) ^
      0x7f4a7c15) >>>
    0;
  const rng = createRng(mix);

  const selectedSetting =
    settingIndex === null || settingIndex === undefined
      ? RU_SETTINGS[randomInt(rng, RU_SETTINGS.length)]
      : RU_SETTINGS[
          ((settingIndex % RU_SETTINGS.length) + RU_SETTINGS.length) %
            RU_SETTINGS.length
        ];

  const thirdIsAction = selectedSetting.thirdRole === 'action';
  for (const [pool, label] of [
    [selectedSetting.objects, 'objects'],
    [selectedSetting.places, 'places'],
    [selectedSetting.roles, 'roles'],
    [thirdIsAction ? selectedSetting.actions : selectedSetting.times, thirdIsAction ? 'actions' : 'times'],
  ]) {
    if (!Array.isArray(pool) || pool.length < 5) {
      throw new Error(
        `Russian content setting "${selectedSetting.id}" needs at least 5 ${label} ` +
          `(found ${Array.isArray(pool) ? pool.length : 0}).`,
      );
    }
  }
  if (RU_NAME_BANK.length < 5) {
    throw new Error('Russian name bank needs at least 5 unique names.');
  }

  const objects = pickMany(selectedSetting.objects, 5, rng);
  const places = pickMany(selectedSetting.places, 5, rng);
  const thirdValues = thirdIsAction
    ? pickMany(selectedSetting.actions, 5, rng)
    : pickMany(selectedSetting.times, 5, rng).sort(
        (left, right) =>
          selectedSetting.times.indexOf(left) -
          selectedSetting.times.indexOf(right),
      );

  const categories = [
    {
      key: selectedSetting.keys.object,
      label: selectedSetting.labels.object,
      role: 'item',
      values: objects.map((entry) => entry.nom),
      lex: lexFor(objects, 'nom'),
    },
    {
      key: selectedSetting.keys.place,
      label: selectedSetting.labels.place,
      role: 'place',
      values: places.map((entry) => entry.nom),
      lex: lexFor(places, 'nom'),
    },
    thirdIsAction
      ? {
          key: selectedSetting.keys.third,
          label: selectedSetting.labels.third,
          role: 'action',
          values: thirdValues.map((entry) => entry.inf),
          lex: actionLexFor(thirdValues),
        }
      : {
          key: selectedSetting.keys.third,
          label: selectedSetting.labels.third,
          role: 'time',
          values: thirdValues.map((text) => text),
          lex: Object.fromEntries(thirdValues.map((text) => [text, { text }])),
        },
  ];

  const blocked = new Set(
    categories.flatMap((category) =>
      category.values.map((value) => value.toLowerCase()),
    ),
  );
  const names = pickMany(
    RU_NAME_BANK.filter((name) => !blocked.has(name.toLowerCase())),
    5,
    rng,
  );
  const roles = pickMany(selectedSetting.roles, 5, rng);
  const suspects = names.map((name, index) => ({
    name,
    role: roles[index],
  }));
  const genderOf = Object.fromEntries(
    names.map((name) => [name, RU_NAME_GENDER[name] || 'm']),
  );

  const objectEntry = objects[0];
  const placeEntry = places[0];
  const timeEntry = thirdIsAction ? null : thirdValues[0];
  const timeValue = timeEntry || pickOne(selectedSetting.times, rng);
  const timeRaw = timeValue;
  const randomName = pickOne(names, rng);
  const randomRole = pickOne(roles, rng);
  const suspectGender = genderOf[randomName] || 'm';

  const titleBase = { placeEntry, objectEntry, timeValue, titleHours: selectedSetting.titleHours, names, roles, rng };
  const titles = [];
  const seenTitles = new Set();
  for (const pattern of RU_TITLE_PATTERNS) {
    const title = capFirst(fill(pattern, titleSlots(titleBase)));
    if (title && !seenTitles.has(title)) {
      seenTitles.add(title);
      titles.push(title);
    }
  }

  const descriptionSlots = {
    placeLoc: placeEntry.loc,
    placeNom: placeEntry.nom,
    placeGen: placeEntry.gen,
    placeEmpty: `${placeEntry.nom} ${BE[placeEntry.gender]} ${EMPTY[placeEntry.gender]}`,
    objectNom: objectEntry.nom,
    objectAcc: objectEntry.acc,
    objectGen: objectEntry.gen,
    objectMoved: `${objectEntry.nom} ${MOVED[objectEntry.gender]}`,
    objectTurned: `${objectEntry.nom} ${TURNED[objectEntry.gender]} не там, где следовало`,
    objectLay: `${objectEntry.nom} ${LAY[objectEntry.gender]}`,
    objectDrew: `${objectEntry.nom} ${DREW[objectEntry.gender]}`,
    objectShould: `${SHOULD[objectEntry.gender]} ${BE[objectEntry.gender]}`,
    placeStayed: `${placeEntry.nom} ${STAYED[placeEntry.gender]}`,
    timeRaw,
    timePhrase: `в ${timeRaw}`,
    settingLoc: selectedSetting.settingLoc,
    leftLast: `${randomName} ${LEFT[suspectGender]} ${LAST[suspectGender]}`,
    name: randomName,
    role: randomRole,
    nameA: names[0],
    nameB: names[1] || names[0],
    names: joinNames(names),
  };

  const description = [
    fill(pickOne(RU_DESCRIPTION_OPENERS, rng), descriptionSlots),
    fill(pickOne(RU_DESCRIPTION_MIDDLES, rng), descriptionSlots),
    fill(pickOne(RU_DESCRIPTION_CLOSERS, rng), descriptionSlots),
  ]
    .map((sentence) => capFirst(sentence))
    .join(' ');

  return {
    id: selectedSetting.id,
    setting: selectedSetting.id,
    label: selectedSetting.label,
    locale: 'ru',
    titles,
    description,
    suspects,
    itemVerb: { ...selectedSetting.itemVerb },
    categories,
    genderOf,
  };
}

export function ruSettingById(id) {
  return RU_SETTINGS.find((entry) => entry.id === id) || null;
}

export function ruSettingByIndex(index) {
  if (!Number.isInteger(index)) return null;
  return RU_SETTINGS[
    ((index % RU_SETTINGS.length) + RU_SETTINGS.length) % RU_SETTINGS.length
  ];
}
