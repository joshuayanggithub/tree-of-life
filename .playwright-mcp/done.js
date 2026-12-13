async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/dn-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(700);
  // Mark all five actions as done with the check control.
  for (const id of ['foodbank', 'give', 'career', 'research', 'exercise']) {
    const n = page.locator(`[data-kind="node"][data-id="${id}"]`); await n.hover(); await page.waitForTimeout(120);
    await page.locator(`[data-kind="node"][data-id="${id}"] [data-kind="check"]`).click(); await page.waitForTimeout(80);
  }
  await page.waitForTimeout(100);
  await page.screenshot({ path: S + 'mid.png' });
  await page.waitForTimeout(600);
  out.progress = await page.locator('.cp-progress').innerText();
  out.fruit = await page.locator('.cp-fruit-dot').count();
  await page.mouse.click(1385, 700); await page.waitForTimeout(200);
  await page.screenshot({ path: S + 'all.png' });
  // Control-click on a node (Mac): menu opens, node does not move.
  const b = await page.locator('[data-kind="node"][data-id="impact"]').boundingBox();
  const before = await page.evaluate(() => { const n = window.tol.state().doc.nodes.impact; return [n.x, n.y]; });
  await page.keyboard.down('Control'); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2 + 30, { steps: 4 }); await page.mouse.up(); await page.keyboard.up('Control');
  await page.waitForTimeout(150);
  out.ctrlMenu = await page.locator('.cp-menu').count();
  out.ctrlMoved = JSON.stringify(before) !== JSON.stringify(await page.evaluate(() => { const n = window.tol.state().doc.nodes.impact; return [n.x, n.y]; }));
  await page.keyboard.press('Escape');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Meta+z');
  out.progressAfterUndo = await page.locator('.cp-progress').innerText();
  out.errors = errors; return JSON.stringify(out);
}
