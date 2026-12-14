import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const ctx = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(5000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(process.argv[2] || 'http://127.0.0.1:4174/')
  await p.waitForSelector('.cell')
  const input = p.getByRole('combobox', { name: '查找宝可梦' })
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [820, 1100],
    [1024, 768],
    [1340, 900],
  ]) {
    await p.setViewportSize({ width, height })
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width)
    assert.equal(await p.locator('.cell').count(), 30)
    const sizes = await p
      .locator('.cell')
      .evaluateAll((c) => c.map((el) => [el.offsetLeft, el.offsetTop]))
    assert.equal(new Set(sizes.map((i) => i[0])).size, 6)
    assert.equal(new Set(sizes.map((i) => i[1])).size, 5)
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await input.fill('伊布')
  assert.equal(await p.locator('.results button').count(), 8)
  await p.locator('.results button').last().tap()
  assert.equal(await p.locator('.bio h2').innerText(), '仙子伊布')
  await input.fill('pkq')
  await input.press('Enter')
  assert.equal(await p.locator('.bio h2').innerText(), '雷丘')
  await p.locator('.regions button').nth(1).tap()
  assert.equal(await p.locator('.jump b').innerText(), '盒子 10')
  await p.locator('.regions button').last().tap()
  assert.equal(await p.locator('.jump b').innerText(), '盒子 12')
  await p.locator('.jump>button').tap()
  await p.locator('.picker button').first().tap()
  await p.locator('.cell').nth(4).tap()
  assert.match(await p.locator('.bio p').innerText(), /雌性/)
  await p.locator('.settings').tap()
  await p.getByRole('switch').first().tap()
  await p.locator('dialog .primary').tap()
  assert.match(await p.locator('.bio p').innerText(), /共用/)
  await p.locator('select').selectOption('national')
  await p.locator('.jump>button').tap()
  await p.locator('.picker button').first().tap()
  assert.equal(await p.locator('.bio h2').innerText(), '妙蛙花')
  await p.waitForFunction(() => !!navigator.serviceWorker.controller)
  await ctx.setOffline(true)
  await p.reload()
  await input.fill('小火龙')
  await input.press('Enter')
  assert.equal(await p.locator('.bio h2').innerText(), '喷火龙')
  assert.equal(await p.locator('select').inputValue(), 'national')
  await p.locator('.settings').tap()
  assert.equal(await p.getByRole('switch').first().isChecked(), false)
  await p.goto(pathToFileURL('PokePos.html').href)
  await input.fill('新叶喵')
  await input.press('Enter')
  assert.equal(await p.locator('.bio h2').innerText(), '魔幻假面喵')
  assert.ok(
    await p
      .locator('.hero .sprite')
      .evaluate((el) => getComputedStyle(el).backgroundImage.includes('data:image/webp')),
  )
  assert.deepEqual(errors, [])
  console.log('Passed responsive, touch, search, version, settings, offline reload')
} finally {
  await browser.close()
}
