// Prepare a bounded batch of static sprite downloads for curl.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
const rows = (name) =>
  readFileSync('.cache/' + name + '.csv', 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((s) => s.split(','))
const species = rows('pokemon_species')
const ids = species.map((s) => +s[0]).filter((id) => id <= 1025)
const extras = rows('pokemon')
  .filter(
    ([id, n, s]) =>
      +id > 10000 &&
      +id <= 10275 &&
      ids.includes(+s) &&
      /alola|galar|hisui|paldea|female|rotom|lycanroc|oricorio|toxtricity|maushold|tatsugiri|squawkabilly|dudunsparce|ursaluna|ogerpon|deoxys|wormadam|therian|urshifu|giratina|dialga|palkia|hoopa/.test(
        n,
      ) &&
      !/totem|zen/.test(n),
  )
  .map((s) => s[0])
const forms = rows('pokemon_forms')
  .filter(
    ([id, n]) =>
      +id >= 10000 &&
      /^(sawsbuck|gastrodon|vivillon|florges|alcremie|unown|furfrou)-/.test(n) &&
      !n.includes('gmax'),
  )
  .map((s) => s[3] + '-' + s[2])
const images = new Set([
  ...ids,
  ...extras,
  ...forms,
  10016,
  10247,
  10136,
  10137,
  10138,
  10139,
  10140,
  10141,
  10142,
  'female/668',
  'female/450',
  'female/521',
  'female/593',
])
mkdirSync('.cache/img', { recursive: true })
let out = ''
for (const id of images) {
  const path = '.cache/img/' + String(id).replaceAll('/', '-') + '.png'
  if (existsSync(path)) continue
  out +=
    'url = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/' +
    id +
    '.png"\noutput = "' +
    path +
    '"\n'
}
writeFileSync('.cache/sprites.conf', out)
console.log(images.size, 'sprites total')
