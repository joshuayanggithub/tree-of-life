async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/lp-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  for (const mode of ['Tree', 'Minimal']) {
    await press(mode); await press('At bottom');
    await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(500);
    await page.mouse.click(1385, 700);
    const g = page.locator('[data-kind="node"][data-id="give"]'); await g.hover(); await page.waitForTimeout(150);
    const plus = await page.locator('[data-kind="node"][data-id="give"] [data-kind="plus"]').boundingBox();
    const w = await page.locator('[data-kind="node"][data-id="world"]').boundingBox();
    await page.mouse.move(plus.x + plus.width / 2, plus.y + plus.height / 2); await page.mouse.down();
    await page.mouse.move(w.x + w.width / 2, w.y + w.height / 2, { steps: 12 }); await page.waitForTimeout(150);
    await page.screenshot({ path: S + mode + '-hover.png' });
    await page.mouse.up(); await page.waitForTimeout(150);
    out[mode] = { toast: await page.locator('.cp-toast').innerText().catch(() => ''), edges: await page.evaluate(() => Object.keys(window.tol.state().doc.edges).length) };
    await page.screenshot({ path: S + mode + '-after.png' });
  }
  await press('Tree');
  out.errors = errors; return JSON.stringify(out);
}
