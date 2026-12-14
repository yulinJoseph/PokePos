export type Mode = 'sv' | 'national' | 'kanto'
export const versions = { sv: '宝可梦 朱／紫', national: '全国图鉴', kanto: '关都图鉴 · 初代' }
export const sections = ['帕底亚', '北上乡', '蓝莓']
export const options = [
  ['显著性别差异', '飘香豚、火炎狮、河马兽、超能妙喵、爱管侍、幽尾玄鱼、高傲雉鸡、胖嘟嘟'],
  ['地区形态', '例如雷丘与阿罗拉雷丘'],
  ['不同形态', '例如洛托姆的电器形态、鬃岩狼人的不同样子'],
  ['颜色与装饰', '例如花洁夫人的花色、霜奶仙的口味与装饰'],
  ['花纹与图案', '例如彩粉蝶的不同花纹、未知图腾的字形'],
]
export const defaults = 7
export const typeNames = [
  '',
  '一般',
  '格斗',
  '飞行',
  '毒',
  '地面',
  '岩石',
  '虫',
  '幽灵',
  '钢',
  '火',
  '水',
  '草',
  '电',
  '超能力',
  '冰',
  '龙',
  '恶',
  '妖精',
]
const englishTypes =
  ' normal fighting flying poison ground rock bug ghost steel fire water grass electric psychic ice dragon dark fairy'.split(
    ' ',
  )
type Form = { pic: number; label: string; types: number[]; flag: number; keywords: string[] }
type Species = {
  id: number
  name: string
  en: string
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
export const locationText = (s: Slot) =>
  '第 ' + s.box + ' 盒 · 第 ' + s.row + ' 行 · 第 ' + s.col + ' 列'
export const label = (s: Slot) =>
  s.variants.length > 1 ? s.variants.length + ' 种形态共用' : s.form.label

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
    if (species.id === 901 && form.label === '赫月') chain.splice(0, chain.length - 1)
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
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\s.·’'：:#（）()\-]/g, '')
function score(raw: string, query: string) {
  const v = clean(raw)
  return v === query ? 0 : v.startsWith(query) ? 2 : v.includes(query) ? 4 : 100
}
function parseTypes(raw: string) {
  const q = raw
    .trim()
    .toLowerCase()
    .replace(/属性|系/g, '')
  const tokens = q.split(/[\s,/，、+]+/).filter(Boolean)
  const ids = tokens.map((t) => Math.max(typeNames.indexOf(t), englishTypes.indexOf(t)))
  if (ids.every((n) => n > 0)) return ids
  for (let a = 1; a < typeNames.length; a++) {
    if (!q.startsWith(typeNames[a])) continue
    const b = typeNames.indexOf(q.slice(typeNames[a].length))
    if (b > 0) return [a, b]
  }
  return []
}
const regional: Record<number, string> = {
  980: '帕底亚乌波',
  195: '普通乌波',
  902: '白条纹野蛮鲈鱼',
  904: '洗翠千针鱼',
}
export function search(slots: Slot[], raw: string, mode: Mode) {
  const q = clean(raw)
  if (!q) return []
  const numeric = /^\d+$/.test(q)
  const typeQuery = parseTypes(raw)
  const matches: { slot: Slot; rank: number; via: string }[] = []
  for (const slot of slots) {
    if (typeQuery.length) {
      const form = slot.variants.find((v) => typeQuery.every((id) => v.types.includes(id)))
      if (form) matches.push({ slot, rank: 0, via: form !== slot.form ? form.label : '' })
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
      const alias = final ? '' : member.name
      if (numeric) {
        if (mode === 'sv' && Object.values(member.dex).includes(+q)) consider(final ? 0 : 1, alias)
        if (member.id === +q) consider(mode === 'sv' ? 3 : 0, alias)
      } else {
        const r = Math.min(...[member.name, member.en, ...member.keywords].map((v) => score(v, q)))
        consider(r + (final ? 0 : 1), alias)
      }
    }
    if (!numeric) {
      for (const f of slot.variants) {
        if (!f.label) continue
        const tag = f.label.replace(/的样子|形态|[（）]/g, '')
        const n = slot.species.name
        const r = Math.min(
          ...[tag, tag + n, n + tag, tag.slice(0, 3) + n, f.label, ...f.keywords].map((x) =>
            score(x, q),
          ),
        )
        consider(r + 1, slot.variants.length > 1 ? f.label : '')
      }
      const key = regional[slot.species.id]
      if (key) consider(score(key, q), key)
    }
    if (rank < 100) matches.push({ slot, rank, via })
  }
  return matches.sort((a, b) => a.rank - b.rank || a.slot.pos - b.slot.pos)
}
