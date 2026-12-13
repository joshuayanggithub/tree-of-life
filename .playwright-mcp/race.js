async (page) => {
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(700);
  // 1. A look change during a layout animation stays.
  await press('Tidy'); await page.waitForTimeout(60); await press('Minimal'); await page.waitForTimeout(600);
  out.lookStays = await page.evaluate(() => window.tol.state().doc.settings.look);
  await press('Tidy'); await page.waitForTimeout(60); await press('Reasons'); await page.waitForTimeout(600);
  out.reasonsStay = await page.evaluate(() => window.tol.state().doc.settings.showReasons);
  await press('Reasons'); await press('Tree'); await page.waitForTimeout(300);
  // 2. 100% during a zoom motion.
  await page.getByRole('button', { name: 'Zoom in' }).click(); await page.waitForTimeout(80);
  await page.locator('.cp-zoom').click(); await page.waitForTimeout(500);
  out.zoomAfter100 = await page.evaluate(() => Math.round(window.tol.state().view.k * 100));
  // 3. Tab during a layout animation: new node does not overlap.
  const b = await page.locator('[data-kind="node"][data-id="hunger"]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await press('Tidy'); await page.waitForTimeout(60); await page.keyboard.press('Tab'); await page.waitForTimeout(500);
  await page.keyboard.type('New'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  out.overlaps = await page.evaluate(() => { const n = Object.values(window.tol.state().doc.nodes); const o = []; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) { const a = n[i], c = n[j]; if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) o.push(a.title + ' / ' + c.title); } return o; });
  // 4. Double-click on the check.
  await page.mouse.click(1385, 860);
  const past0 = await page.evaluate(() => window.tol.state().past.length);
  await page.locator('[data-kind="node"][data-id="exercise"]').hover(); await page.waitForTimeout(150);
  await page.locator('[data-kind="node"][data-id="exercise"] [data-kind="check"]').dblclick(); await page.waitForTimeout(200);
  out.dbl = { done: await page.evaluate(() => window.tol.state().doc.nodes.exercise.done), steps: (await page.evaluate(() => window.tol.state().past.length)) - past0 };
  out.errors = errors; return JSON.stringify(out);
}
