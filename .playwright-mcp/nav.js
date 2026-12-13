async (page) => {
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400);
  await page.mouse.click(1385, 700);
  const sel = () => page.evaluate(() => window.tol.state().selection.join(','));
  const say = () => page.locator('.cp-sr').innerText();
  const steps = [];
  const go = async (k) => { await page.keyboard.press('Alt+' + k); await page.waitForTimeout(60); steps.push(k + '=' + (await sel())); };
  await go('ArrowUp'); out.firstSay = await say();
  await go('ArrowRight'); await go('ArrowUp'); await go('ArrowRight'); await go('ArrowRight'); await go('ArrowLeft'); await go('ArrowUp'); out.leafSay = await say(); await go('ArrowDown'); await go('ArrowDown');
  out.steps = steps;
  // At top: Up goes toward the root.
  await press('At top'); await page.waitForTimeout(200);
  const before = await sel(); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(60); out.atTopDown = before + ' -> ' + (await sel());
  // A selected node does not move with Option+Arrow.
  const pos = await page.evaluate(() => JSON.stringify(Object.values(window.tol.state().doc.nodes).map((n) => [n.x, n.y])));
  await page.keyboard.press('Alt+ArrowLeft'); await page.waitForTimeout(60);
  out.noMove = pos === (await page.evaluate(() => JSON.stringify(Object.values(window.tol.state().doc.nodes).map((n) => [n.x, n.y]))));
  await press('At bottom'); await page.mouse.click(1385, 700); await page.waitForTimeout(80);
  out.emptySay = await say();
  out.errors = errors; return JSON.stringify(out);
}
