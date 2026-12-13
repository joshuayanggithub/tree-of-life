async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/tb-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400);
  const b = await page.locator('[data-kind="node"][data-id="career"]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200);
  const tb = await page.locator('.cp-toolbar').boundingBox();
  await page.screenshot({ path: S + 'node.png', clip: { x: tb.x - 6, y: tb.y - 6, width: tb.width + 12, height: tb.height + 12 }, scale: 'device' });
  await page.locator('.cp-toolbar button[aria-label="Bring to front"], .cp-toolbar button[title^="Bring"]').first().hover(); await page.waitForTimeout(300);
  // Edge toolbar, with Dash on
  const e = await page.evaluate(() => { const el = document.querySelector('[data-kind="edge"][data-id="world-knowledge"]'); const pt = el.getPointAtLength(el.getTotalLength() * 0.45); const m = el.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; });
  await page.mouse.click(e.x, e.y); await page.waitForTimeout(200);
  const tb2 = await page.locator('.cp-toolbar').boundingBox();
  await page.screenshot({ path: S + 'edge.png', clip: { x: tb2.x - 6, y: tb2.y - 6, width: tb2.width + 12, height: tb2.height + 12 } });
  await page.mouse.click(1385, 700);
  return JSON.stringify({ errors });
}
