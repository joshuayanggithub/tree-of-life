async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/x-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400);
  out.bar = {};
  for (const w of [1400, 1240, 1100, 940, 880, 800, 720]) {
    await page.setViewportSize({ width: w, height: 700 }); await page.waitForTimeout(120);
    out.bar[w] = await page.evaluate(() => Math.round(document.querySelector('.cp-top').getBoundingClientRect().height));
  }
  await page.setViewportSize({ width: 880, height: 700 }); await press('Fit'); await page.waitForTimeout(250);
  // A selection in a narrow window: does the toolbar fit?
  const b = await page.locator('[data-kind="node"][data-id="career"]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200);
  out.toolbar880 = await page.evaluate(() => { const r = document.querySelector('.cp-toolbar').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; });
  await page.screenshot({ path: S + 'narrow.png' });
  await page.setViewportSize({ width: 720, height: 700 }); await page.waitForTimeout(200);
  out.toolbar720 = await page.evaluate(() => { const r = document.querySelector('.cp-toolbar').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; });
  await page.screenshot({ path: S + 'narrow-720.png' });
  await page.mouse.click(700, 650);
  await page.setViewportSize({ width: 1400, height: 900 }); await press('Fit');
  out.errors = errors; return JSON.stringify(out);
}
