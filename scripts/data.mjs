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
const formNames = new Map(
  read('pokemon_form_names')
    .filter((r) => r.local_language_id === '12')
    .map((r) => [r.pokemon_form_id, r.form_name]),
)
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
const special = {
  128: '关都的样子',
  901: '通常形态',
  1017: '碧草面具',
  550: '红条纹',
  211: '城都的样子',
  666: '花园花纹',
  479: '通常形态',
}
const sweets = {
  strawberry: '草莓',
  berry: '野莓',
  love: '爱心',
  star: '星星',
  clover: '幸运草',
  flower: '花朵',
  ribbon: '缎带',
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
function add(id, label, flag, sprite, tid = id) {
  ;(forms[id] ??= []).push({
    label,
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
    label = formNames.get(row.id) || '',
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
  if (base) label = special[id] ?? label
  if (id === 201)
    label = row.form_identifier.toUpperCase().replace('EXCLAMATION', '!').replace('QUESTION', '?')
  if (id === 774) {
    sprite = base ? 10136 : pid
    label = ['红色核心', '橙色核心', '黄色核心', '绿色核心', '蓝色核心', '靛蓝色核心', '紫色核心'][
      sprite - 10136
    ]
  }
  if (id === 869) {
    const sweet = row.form_identifier.split('-').at(-2)
    label =
      formNames.get(String((row.form_order - 1) % 9 === 0 ? 869 : 10345 + ((row.form_order - 1) % 9))) +
      ' · ' +
      sweets[sweet]
  }
  if (dimorphic.includes(id)) label = base ? '雄性' : '雌性'
  add(id, label, flag, sprite, pid)
}
for (const id of [450, 521, 593, 668])
  if (forms[id].length === 1) add(id, '雌性', GENDER, 'female-' + id)
const catalog = {}
for (const row of read('pokemon_species')) {
  const id = +row.id
  if (id > 1025) continue
  if (!forms[id]?.length) add(id, '', 0, id)
  const name = names.get(id)[12],
    en = names.get(id)[9]
  if (forms[id].length === 1) {
    forms[id][0].label = ''
    forms[id][0].keywords = []
  } else if (!forms[id][0].label) forms[id][0].label = '通常形态'
  catalog[id] = {
    id,
    name,
    en,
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
