async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/lg-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(700);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const out = {};
  for (const mode of ['Tree', 'Minimal']) {
    await press(mode); await press('At bottom');
    await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400);
    const b = await page.locator('[data-kind="node"][data-id="research"]').boundingBox();
    await page.mouse.dblclick(b.x + b.width / 2 + 20, b.y + b.height / 2); await page.waitForTimeout(150);
    await page.keyboard.press('Meta+a');
    await page.keyboard.type('Join a research lab this semester and publish one paper about interpretability before the summer, with https://example.org/averyveryverylongunbrokenlinkthatdoesnotwrap');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    const e = await page.evaluate(() => { const el = document.querySelector('[data-kind="edge"][data-id="world-hunger"]'); const pt = el.getPointAtLength(el.getTotalLength() * 0.5); const m = el.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; });
    await page.mouse.click(1385, 860);
    const card = page.locator('.cp-card').first();
    await page.evaluate(() => window.tol.state().selection);
    await page.mouse.click(1385, 860);
    await press('Tidy'); await page.waitForTimeout(400);
    const nb = await page.locator('[data-kind="node"][data-id="research"]').boundingBox();
    out[mode] = await page.evaluate(() => { const el = document.querySelector('[data-kind="node"][data-id="research"]'); return { scrollW: el.scrollWidth, clientW: el.clientWidth, overflowX: el.scrollWidth > el.clientWidth + 1 }; });
    await page.screenshot({ path: S + mode + '.png', clip: { x: Math.max(0, nb.x - 120), y: Math.max(44, nb.y - 80), width: Math.min(700, nb.width + 240), height: nb.height + 160 } });
  }
  await press('Tree');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click();
  out.errors = errors; return JSON.stringify(out);
}
