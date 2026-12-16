// Build a compact, offline catalogue from PokéAPI CSVs and the sprite collection.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
import { pinyin } from 'pinyin-pro'
import sharp from 'sharp'

const read = (name) =>
  parse(readFileSync('.cache/' + name + '.csv'), { columns: true, skip_empty_lines: true })
const names = new Map(),
  types = {},
  dex = {},
  forms = {},
  images = new Map()
for (const row of read('pokemon_species_names')) {
  const key = +row.pokemon_species_id
  if (!names.has(key)) names.set(key, {})
  names.get(key)[row.local_language_id] = row.name
}
for (const row of read('pokemon_types')) (types[row.pokemon_id] ??= [])[row.slot - 1] = +row.type_id
for (const row of read('pokemon_dex_numbers')) {
  if ([31, 32, 33].includes(+row.pokedex_id))
    (dex[row.species_id] ??= {})[row.pokedex_id] = +row.pokedex_number
}
const formNames = {}
for (const row of read('pokemon_form_names')) {
  ;(formNames[row.pokemon_form_id] ??= {})[row.local_language_id] = row.form_name
}
const pokemon = new Map(read('pokemon').map((r) => [r.id, +r.species_id]))
const GENDER = 1,
  REGION = 2,
  FORM = 4,
  COLOR = 8,
  PATTERN = 16
const dimorphic = [450, 521, 593, 668, 678, 876, 902, 916]
const regionForms = [
  10092, 10100, 10102, 10104, 10106, 10108, 10111, 10113, 10114, 10115, 10163, 10165, 10167, 10169,
  10170, 10171, 10172, 10177, 10180, 10230, 10232, 10233, 10236, 10237, 10239, 10240, 10242, 10243,
  10244, 10250, 10251, 10252,
]
const otherForms = [
  10001, 10002, 10003, 10004, 10005, 10007, 10008, 10009, 10010, 10011, 10012, 10019, 10020, 10021,
  10025, 10086, 10123, 10124, 10125, 10126, 10152, 10184, 10186, 10191, 10245, 10246, 10248, 10249,
  10254, 10255, 10257, 10258, 10259, 10272, 10273, 10274, 10275,
]
const standard = ['通常形态', '通常形態', 'Standard Form', '通常のすがた']
const special = {
  128: ['关都的样子', '關都的樣子', 'Kantonian Form', 'カントーのすがた'],
  901: standard,
  550: ['红条纹', '紅條紋', 'Red-Striped Form', 'あかすじのすがた'],
  211: ['城都的样子', '城都的樣子', 'Johtonian Form', 'ジョウトのすがた'],
  479: standard,
}
const sweets = {
  strawberry: ['草莓', '草莓', 'いちご'],
  berry: ['野莓', '野莓', 'ベリー'],
  love: ['爱心', '愛心', 'ハート'],
  star: ['星星', '星星', 'スター'],
  clover: ['幸运草', '幸運草', 'よつば'],
  flower: ['花朵', '花朵', 'おはな'],
  ribbon: ['缎带', '緞帶', 'リボン'],
}
const female = ['雌性', '雌性', 'Female', 'メス']
function labels(id, row, base) {
  if (dimorphic.includes(id)) return base ? ['雄性', '雄性', 'Male', 'オス'] : female
  if (base && special[id]) return special[id]
  if (id === 201) {
    const glyph = row.form_identifier.toUpperCase().replace('EXCLAMATION', '!').replace('QUESTION', '?')
    return [glyph, glyph, glyph, glyph]
  }
  // Minior is stored by core color, regardless of its meteor shell.
  const names = formNames[id === 774 && base ? 10255 : row.id]
  // Keep the existing Simplified Chinese search labels for Blue and Indigo Core.
  if (id === 774 && ['blue', 'indigo'].includes(row.form_identifier)) {
    return [row.form_identifier === 'blue' ? '蓝色核心' : '靛蓝色核心', names[4], names[9], names[11]]
  }
  if (id === 869) {
    const sweet = sweets[row.form_identifier.split('-').at(-2)]
    const flavor = (row.form_order - 1) % 9
    const cream = formNames[flavor ? 10345 + flavor : 869]
    return [
      cream[12] + ' · ' + sweet[0],
      cream[4] + ' · ' + sweet[1],
      names[9],
      cream[11] + ' · ' + sweet[2],
    ]
  }
  if (!names?.[12]) return base ? standard : []
  const breed = { 10250: 'コンバット種', 10251: 'ブレイズ種', 10252: 'ウォーター種' }[row.pokemon_id]
  return [names[12], names[4], names[9], breed ? names[11] + '（' + breed + '）' : names[11]]
}
const formRows = read('pokemon_forms')
function aliases(name) {
  const py = pinyin(name, { toneType: 'none', type: 'array' }).map((s) => s.replaceAll('ü', 'v'))
  return [py.join(''), py.map((x) => x[0]).join('')]
}
function image(value, fallback) {
  if (!existsSync('.cache/img/' + value + '.png')) {
    console.warn('Missing sprite', value, 'using', fallback)
    value = fallback
  }
  if (!images.has(String(value))) images.set(String(value), images.size)
  return images.get(String(value))
}
function add(id, [label, tw, en, ja], flag, sprite, tid = id, code) {
  ;(forms[id] ??= []).push({
    label,
    tw,
    en,
    ja,
    code,
    flag,
    pic: image(sprite, id),
    types: types[tid],
    keywords: label ? aliases(label) : [],
  })
}
for (const row of formRows) {
  const pid = +row.pokemon_id,
    id = pokemon.get(row.pokemon_id)
  if (
    !id ||
    id > 1025 ||
    +row.is_battle_only ||
    +row.is_mega ||
    (+row.is_default === 0 && ![423, 586, 666, 671, 855, 869, 1013, 201, 676].includes(id))
  )
    continue
  const base = +row.id === id
  let flag = 0,
    sprite = pid
  if (!base) {
    if (regionForms.includes(pid)) flag = REGION
    else if (dimorphic.includes(id) && row.form_identifier === 'female') flag = GENDER
    else if ([666, 201, 676].includes(id)) flag = PATTERN
    else if ([671, 869, 931, 550, 774].includes(id) && pid !== 10247) flag = COLOR
    else if ([423, 586, 855, 1013].includes(id) || otherForms.includes(pid)) flag = FORM
    else continue
    if (id === 774 && pid < 10137) continue
    if (pid === id && ![855, 1013].includes(id)) sprite = id + '-' + row.form_identifier
    if (pid === 10251 || pid === 10252) flag = FORM
  }
  if (id === 774 && base) sprite = 10136
  const code = dimorphic.includes(id) ? (base ? 'male' : 'female') : row.form_identifier
  add(id, labels(id, row, base), flag, sprite, pid, code || undefined)
}
for (const id of [450, 521, 593, 668])
  if (forms[id].length === 1) add(id, female, GENDER, 'female-' + id, id, 'female')
const catalog = {}
for (const row of read('pokemon_species')) {
  const id = +row.id
  if (id > 1025) continue
  if (!forms[id]?.length) add(id, [], 0, id)
  const { 12: name, 4: tw, 9: en, 11: ja } = names.get(id)
  if (!name || !tw || !en || !ja) throw Error('Missing species translation ' + id)
  if (forms[id].length === 1) {
    const { flag, pic, types } = forms[id][0]
    forms[id][0] = { label: '', flag, pic, types, keywords: [] }
  } else
    for (const f of forms[id]) {
      if (!f.label || !f.tw || !f.en || !f.ja)
        throw Error('Missing form translation ' + id + ' ' + JSON.stringify(f))
    }
  catalog[id] = {
    id,
    name,
    tw,
    en,
    ja,
    keywords: aliases(name),
    parent: +row.evolves_from_species_id,
    dex: dex[id] || {},
    forms: forms[id],
  }
}
for (const [i, pic] of [
  [194, 10253],
  [550, 10247],
  [211, 10234],
])
  catalog[i].regionalPic = image(pic, i)
const tile = 96,
  columns = 40,
  layers = []
for (const [name, index] of images) {
  const input = readFileSync('.cache/img/' + name + '.png')
  const { width, height } = await sharp(input).metadata()
  if (width !== tile || height !== tile) throw Error('Unexpected sprite size ' + name)
  layers.push({ input, left: (index % columns) * tile, top: Math.floor(index / columns) * tile })
}
await sharp({
  create: {
    width: columns * tile,
    height: Math.ceil(layers.length / columns) * tile,
    channels: 4,
    background: '#0000',
  },
})
  .composite(layers)
  .webp({ lossless: true })
  .toFile('public/sprites.webp')
writeFileSync(
  'public/catalog.json',
  JSON.stringify({ catalog, rows: Math.ceil(layers.length / columns) }),
)
console.log(Object.keys(catalog).length, 'species,', images.size, 'images')
