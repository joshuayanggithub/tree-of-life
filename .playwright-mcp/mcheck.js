async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/mc-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Minimal'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(500);
  await page.mouse.click(1385, 860);
  const out = {};
  for (const id of ['exercise', 'research']) {
    const n = page.locator(`[data-kind="node"][data-id="${id}"]`); await n.hover(); await page.waitForTimeout(200);
    const b = await n.boundingBox(); const c = await page.locator(`[data-kind="node"][data-id="${id}"] [data-kind="check"]`).boundingBox();
    out[id] = { boxLeft: Math.round(b.x), checkLeft: Math.round(c.x), checkRight: Math.round(c.x + c.width) };
    await page.screenshot({ path: S + id + '.png', clip: { x: Math.max(0, b.x - 80), y: b.y - 40, width: b.width + 160, height: b.height + 80 } });
  }
  // Selected: width handle and check do not overlap
  const n = page.locator('[data-kind="node"][data-id="exercise"]'); const b = await n.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150);
  const h = await page.locator('[data-kind="node"][data-id="exercise"] .cp-width-l').boundingBox(); const c = await page.locator('[data-kind="node"][data-id="exercise"] [data-kind="check"]').boundingBox();
  out.overlap = !(c.x + c.width <= h.x || h.x + h.width <= c.x);
  await page.screenshot({ path: S + 'selected.png', clip: { x: Math.max(0, b.x - 80), y: b.y - 40, width: b.width + 160, height: b.height + 80 } });
  // Click the check: marks done
  await page.locator('[data-kind="node"][data-id="exercise"] [data-kind="check"]').click(); await page.waitForTimeout(100);
  out.done = await page.evaluate(() => window.tol.state().doc.nodes.exercise.done);
  await page.keyboard.press('Meta+z'); await press('Tree'); await page.mouse.click(1385, 860);
  out.errors = errors; return JSON.stringify(out);
}
