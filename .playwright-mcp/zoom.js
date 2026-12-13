async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/zm-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  for (const mode of ['Tree', 'Minimal']) {
    await press(mode); await press('At bottom');
    await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400);
    await page.mouse.click(1385, 700);
    const b = await page.locator('[data-kind="node"][data-id="impact"]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    for (const k of [2, 0.4]) {
      await page.evaluate((k) => { const s = window.tol.state(); const n = s.doc.nodes.impact; window.tol.setView({ k, x: 700 - (n.x + n.w / 2) * k, y: 450 - (n.y + n.h / 2) * k }); }, k); await page.waitForTimeout(250);
      await page.screenshot({ path: S + mode + '-' + k + '.png', clip: { x: 400, y: 250, width: 600, height: 400 } });
    }
    await page.mouse.click(1385, 700);
  }
  await press('Tree'); await press('Fit');
  return JSON.stringify({ errors });
}
