import { locales, messages, type Locale } from './i18n.js'
export type Mode = keyof typeof messages.en.versions
export const defaults = 7
type Form = {
  pic: number
  label: string
  code?: string
  tw?: string
  en?: string
  ja?: string
  types: number[]
  flag: number
  keywords: string[]
}
type Species = {
  id: number
  name: string
  en: string
  tw: string
  ja: string
  parent: number
  keywords: string[]
  dex: Record<number, number>
  forms: Form[]
  regionalPic?: number
}
export type Catalog = Record<number, Species>
export type Core = {
  memory: WebAssembly.Memory
  buffer: () => number
  layout: (size: number, flags: number) => number
}
type Candidate = { species: Species; form: Form; region: number; num: number }
export type Slot = Candidate & {
  pos: number
  box: number
  row: number
  col: number
  chain: Species[]
  variants: Form[]
}
export const pad = (x: number, n = 2) => String(x).padStart(n, '0')
export function translated(value: Species | Form, locale: Locale) {
  const zh = 'name' in value ? value.name : value.label
  if (!zh || locale === 'zh-CN') return zh
  return value[locale === 'zh-TW' ? 'tw' : locale] || value.en || zh
}
export const label = (s: Slot, locale: Locale) =>
  s.variants.length > 1 ? messages[locale].shared(s.variants.length) : translated(s.form, locale)

function candidates(catalog: Catalog, mode: Mode) {
  const out: Candidate[] = []
  for (const species of Object.values(catalog)) {
    const { id, dex, forms } = species
    if (mode === 'kanto') {
      if (id > 151) continue
      const form = { ...forms[0], label: '' }
      if ([35, 36, 39, 40].includes(id)) form.types = [1]
      if ([81, 82].includes(id)) form.types = [13]
      if (id === 122) form.types = [14]
      out.push({ species, form, region: 0, num: id })
      continue
    }
    const first = Number(Object.keys(dex)[0])
    if (mode === 'sv' && !first) continue
    for (const [index, original] of forms.entries()) {
      let key = first,
        form = original
      if (mode === 'sv') {
        // Keep Paldean Tauros in Paldea and Kantonian Tauros in Blueberry.
        if (id === 128 && index === 0) {
          key = 33
          form = { ...form, flag: 2 }
        }
        if (id === 128 && index === 1) form = { ...form, flag: 0 }
        if (index && [28, 38, 51, 76, 80, 89, 199].includes(id)) key = 33
      }
      out.push({
        species,
        form,
        region: mode === 'sv' ? key - 31 : 0,
        num: mode === 'sv' ? dex[key] : id,
      })
    }
  }
  return out
}

export function arrange(core: Core, catalog: Catalog, mode: Mode, flags: number) {
  const input = candidates(catalog, mode)
  const ptr = core.buffer()
  const data = new Uint32Array(core.memory.buffer, ptr, input.length * 7)
  input.forEach(({ species: s, form, region, num }, i) => {
    // Only white-striped Basculin and Hisuian Qwilfish evolve.
    data.set([s.id, s.parent, region, num, form.flag, Number(s.id === 550 || s.id === 211), 0], i * 7)
  })
  const count = core.layout(input.length, flags)
  const output = new Uint32Array(core.memory.buffer, ptr, input.length * 7)
  const cells: (Slot | undefined)[] = Array(Math.ceil(count / 30) * 30).fill(undefined)
  const present = new Set(input.map((x) => x.species.id))
  const slots: Slot[] = []
  // Process preferred forms first when a secondary appearance shares their slot.
  for (const i of input.keys()) {
    const pos = output[i * 7 + 6] - 1
    if (pos < 0) continue
    const item = input[i],
      { species, form } = item
    const prev = cells[pos]
    if (prev) {
      prev.variants.push(form)
      if (prev.region <= item.region) continue
      prev.form = form
      prev.region = item.region
      prev.num = item.num
      continue
    }
    const chain = [species]
    while (present.has(chain[0].parent)) chain.unshift(catalog[chain[0].parent])
    // Bloodmoon Ursaluna is encountered on its own.
    if (species.id === 901 && form.code === 'bloodmoon') chain.splice(0, chain.length - 1)
    cells[pos] = {
      ...item,
      pos,
      box: Math.floor(pos / 30) + 1,
      row: Math.floor((pos % 30) / 6) + 1,
      col: (pos % 6) + 1,
      chain,
      variants: [form],
    }
  }
  const boxes = Array.from({ length: cells.length / 30 }, (_, i) => cells[i * 30]!.region)
  for (const cell of cells) if (cell) slots.push(cell)
  return { cells, slots, boxes }
}

export function chainImage(s: Slot, member: Species) {
  if (member.id === s.species.id) return s.form.pic
  if ([980, 902, 904].includes(s.species.id) && member.regionalPic !== undefined)
    return member.regionalPic
  return member.forms[0].pic
}
const clean = (s: string) =>
  s
    .normalize('NFKC')
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\s.·’'：:#（）()\-]/g, '')
function score(raw: string, query: string) {
  const v = clean(raw)
  return v === query ? 0 : v.startsWith(query) ? 2 : v.includes(query) ? 4 : 100
}
const typeIds = new Map<string, number>()
for (const language of locales)
  messages[language].types.forEach((name, id) => {
    if (id) typeIds.set(clean(name), id)
  })
function parseTypes(raw: string) {
  const q = clean(raw.replace(/属性|屬性|系|タイプ|[\/,，、+]/g, ''))
  const one = typeIds.get(q)
  if (one) return [one]
  for (const [name, id] of typeIds) {
    if (!q.startsWith(name)) continue
    const other = typeIds.get(q.slice(name.length))
    if (other) return [id, other]
  }
  return []
}
export function search(slots: Slot[], raw: string, mode: Mode, locale: Locale = 'zh-CN') {
  const q = clean(raw)
  if (!q) return []
  const numeric = /^\d+$/.test(q)
  const typeQuery = parseTypes(raw)
  const matches: { slot: Slot; rank: number; via: string }[] = []
  for (const slot of slots) {
    if (typeQuery.length) {
      const form = slot.variants.find((v) => typeQuery.every((id) => v.types.includes(id)))
      if (form) matches.push({ slot, rank: 0, via: form !== slot.form ? translated(form, locale) : '' })
      continue
    }
    let rank = 100,
      via = ''
    const consider = (r: number, v = '') => {
      if (r < rank) {
        rank = r
        via = v
      }
    }
    for (const member of slot.chain) {
      const final = member.id === slot.species.id
      const alias = final ? '' : translated(member, locale)
      if (numeric) {
        if (mode === 'sv' && Object.values(member.dex).includes(+q)) consider(final ? 0 : 1, alias)
        if (member.id === +q) consider(mode === 'sv' ? 3 : 0, alias)
      } else {
        const r = Math.min(
          ...[member.name, member.tw, member.en, member.ja, ...member.keywords].map((v) => score(v, q)),
        )
        consider(r + (final ? 0 : 1), alias)
      }
    }
    if (!numeric) {
      for (const f of slot.variants) {
        if (!f.label) continue
        const viaForm = slot.variants.length > 1 ? translated(f, locale) : ''
        for (const keyword of f.keywords) consider(score(keyword, q) + 1, viaForm)
        for (const language of locales) {
          const full = translated(f, language)
          const tag = full.replace(/的样子|的樣子|形态|形態|のすがた| Forme?|[（）]/g, '')
          const n = translated(slot.species, language)
          const r = Math.min(
            ...[full, tag, tag + n, n + tag, tag.split(/[（(]/)[0] + n].map((x) => score(x, q)),
          )
          consider(r + 1, viaForm)
        }
      }
      const id = slot.species.id
      for (const language of locales) {
        const key = messages[language].regional[id]
        if (key) consider(score(key, q), messages[locale].regional[id])
      }
    }
    if (rank < 100) matches.push({ slot, rank, via })
  }
  return matches.sort((a, b) => a.rank - b.rank || a.slot.pos - b.slot.pos)
}
