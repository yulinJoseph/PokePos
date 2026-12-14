import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { arrange, search, defaults } from '../.cache/model.js'

const core = (await WebAssembly.instantiate(readFileSync('public/boxes.wasm'))).instance.exports
const { catalog } = JSON.parse(readFileSync('public/catalog.json'))
const layout = (flags = defaults, mode = 'sv') => arrange(core, catalog, mode, flags)
const normal = layout()
const find = (q, view = normal, mode = 'sv') => search(view.slots, q, mode).map((x) => x.slot)
const ids = (q) => find(q).map((s) => s.species.id)
test('regional data coverage and version-specific final evolutions', () => {
  assert.equal(Object.keys(catalog).length, 1025)
  assert.deepEqual(
    [31, 32, 33].map((n) => Object.values(catalog).filter((s) => s.dex[n]).length),
    [400, 200, 243],
  )
  const covered = new Set(normal.slots.flatMap((s) => s.chain.map((m) => m.id)))
  assert.equal(covered.size, 664)
  assert.deepEqual(
    normal.slots.slice(0, 3).map((s) => s.num),
    [3, 6, 9],
  )
  assert.deepEqual(
    normal.slots.filter((s) => s.pos % 30 === 0 && s.row === 1 && s.col === 1).map((s) => s.box),
    Array.from({ length: 14 }, (_, i) => i + 1),
  )
  assert.deepEqual(
    [0, 1, 2].map((i) => normal.boxes.indexOf(i) + 1),
    [1, 10, 12],
  )
  assert.equal(normal.slots.length, 395)
  assert.deepEqual(ids('裹蜜虫'), [1019])
  assert.deepEqual(ids('惊角鹿'), [234])
  assert.deepEqual(ids('伊布'), [134, 135, 136, 196, 197, 470, 471, 700])
  assert.deepEqual(ids('乌波'), [980, 195])
  assert.deepEqual(ids('帕底亚乌波'), [980])
  assert.deepEqual(ids('洗翠千针鱼'), [904])
  assert.deepEqual(ids('野蛮鲈鱼'), [550, 902, 902])
})
test('positions, order, capacity and DLC breaks across every option combination', () => {
  for (let flags = 0; flags < 32; flags++) {
    const { cells, slots, boxes } = layout(flags)
    let last
    for (const s of slots) {
      assert.ok(s.num > 0)
      assert.equal(cells[(s.box - 1) * 30 + (s.row - 1) * 6 + s.col - 1], s)
      assert.equal(boxes[s.box - 1], s.region)
      if (!last || s.region !== last.region) {
        assert.equal(s.pos % 30, 0)
        assert.equal(s.box, (last?.box || 0) + 1)
      } else {
        assert.ok(s.num >= last.num)
        assert.equal(s.pos, last.pos + 1)
      }
      last = s
    }
  }
})
test('distinguish conspicuous sex differences; retain search aliases when merged', () => {
  for (const id of [450, 668, 678, 876, 902, 916]) {
    assert.deepEqual(
      normal.slots.filter((s) => s.species.id === id).map((s) => s.form.label),
      ['雄性', '雌性'],
    )
  }
  const merged = layout(0)
  assert.equal(find('飘香豚', merged).length, 1)
  assert.equal(find('飘香豚雌性', merged)[0].pos, find('飘香豚', merged)[0].pos)
  assert.equal(find('阿罗拉雷丘', merged)[0].pos, find('雷丘', merged)[0].pos)
  assert.equal(find('霜奶仙', layout(31)).length, 63)
  assert.equal(find('彩粉蝶', layout(31)).length, 20)
  assert.equal(find('洛托姆').length, 6)
  assert.equal(find('肯泰罗', merged)[0].region, 0)
})
test('name, pinyin, initials, numbers, two types and independent dex modes', () => {
  for (const q of ['新叶喵', 'xinyemiao', 'xym', 'sprigatito', 'meowsca', 'mhjmm', '#003'])
    assert.equal(find(q)[0].pos, 0, q)
  assert.equal(find('PIKACHU')[0].species.id, 26)
  assert.deepEqual(ids('pkq'), [26, 26])
  assert.ok(ids('水 飞行').includes(130))
  assert.deepEqual(ids('水飞行'), ids('water flying'))
  assert.ok(find('草').every((s) => s.variants.some((v) => v.types.includes(12))))
  assert.deepEqual(ids('xyzunknown'), [])
  const national = layout(defaults, 'national')
  assert.equal(national.cells[0].species.id, 3)
  assert.equal(find('惊角鹿', national, 'national')[0].species.id, 899)
  const kanto = layout(defaults, 'kanto')
  assert.equal(find('伊布', kanto, 'kanto').length, 3)
  assert.equal(find('大嘴蝠', kanto, 'kanto')[0].species.id, 42)
})
