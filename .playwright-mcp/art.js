async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/art-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'Tree', exact: true }).click();
  await page.getByRole('button', { name: 'At bottom', exact: true }).click();
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(500);
  // two actions done, to show fruit
  for (const id of ['exercise', 'foodbank']) { const b = await page.locator('[data-kind="node"][data-id="' + id + '"]').boundingBox(); if (b) { await page.mouse.click(b.x + b.width / 2 + 30, b.y + b.height / 2); await page.keyboard.press('d'); } }
  await page.mouse.click(1385, 880); await page.waitForTimeout(200);
  const out = {};
  for (const art of ['plate', 'herbarium', 'bronze', 'ink', 'classic']) {
    await page.locator('.cp-art-pick select').selectOption(art); await page.waitForTimeout(500);
    await page.keyboard.press('Meta+0'); await page.waitForTimeout(400);
    await page.screenshot({ path: S + art + '.png' });
    // close view
    await page.evaluate(() => { const st = window.tol.state(); const n = st.doc.nodes.impact; window.tol.setView({ k: 1.25, x: 700 - (n.x + n.w / 2) * 1.25, y: 470 - (n.y + n.h / 2) * 1.25 }); }); await page.waitForTimeout(300);
    await page.screenshot({ path: S + art + '-close.png' });
    await page.evaluate(() => { const st = window.tol.state(); window.tol.setView({ ...st.view, k: 0.35, x: 450, y: 520 }); }); await page.waitForTimeout(300);
    await page.screenshot({ path: S + art + '-far.png' });
    out[art] = await page.evaluate(() => document.querySelectorAll('.cp-foliage path, .cp-foliage circle, .cp-foliage ellipse').length);
  }
  await page.locator('.cp-art-pick select').selectOption('classic');
  for (const id of ['exercise', 'foodbank']) { await page.keyboard.press('Meta+z'); }
  out.errors = errors; return JSON.stringify(out);
}
