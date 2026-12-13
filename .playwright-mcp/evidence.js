async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/ev-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(900);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const example = async () => { await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400); };
  const box = (id) => page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox();
  const mid = async (id) => { const b = await box(id); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const emid = (id) => page.evaluate((id) => { const p = document.querySelector(`[data-kind="edge"][data-id="${id}"]`); const pt = p.getPointAtLength(p.getTotalLength() * 0.45); const m = p.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; }, id);
  const blank = () => page.mouse.click(1385, 700);
  const shot = (name, clip) => page.screenshot({ path: S + name + '.png', clip });
  await press('Tree'); await press('At bottom'); await example();
  let p = await mid('career'); await page.mouse.click(p.x, p.y); await page.waitForTimeout(250); await shot('1-tree-leaf-selected');
  await blank(); p = await emid('world-knowledge'); await page.mouse.click(p.x, p.y); await page.waitForTimeout(250); await shot('2-tree-edge-selected');
  await blank(); await page.getByRole('button', { name: 'File' }).click(); await page.waitForTimeout(200); await shot('3-file-menu', { x: 0, y: 0, width: 700, height: 220 }); await page.keyboard.press('Escape');
  await press('Shortcuts'); await page.waitForTimeout(200); await shot('4-shortcuts', { x: 500, y: 0, width: 900, height: 360 }); await page.keyboard.press('Escape');
  // connect drag hint
  p = await mid('give'); await page.mouse.move(p.x, p.y); await page.waitForTimeout(200); const plus = await page.locator('[data-kind="plus"][data-id="give"]').boundingBox(); await page.mouse.move(plus.x + 11, plus.y + 11); await page.mouse.down(); await page.mouse.move(plus.x + 90, plus.y - 60, { steps: 6 }); await page.waitForTimeout(150); await shot('5-connect-hint'); await page.mouse.move(plus.x + 11, plus.y + 11, { steps: 3 }); await page.keyboard.press('Escape'); await page.mouse.up(); await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.keyboard.press('Meta+z');
  // narrow
  await blank(); await page.setViewportSize({ width: 880, height: 700 }); await page.waitForTimeout(300); await press('Fit'); p = await mid('impact'); await page.mouse.click(p.x, p.y); await page.waitForTimeout(300); await shot('8-narrow');
  await blank(); await page.setViewportSize({ width: 1400, height: 900 }); await page.waitForTimeout(200);
  // empty
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'New empty tree' }).click(); await page.waitForTimeout(400); await shot('10-empty');
  await press('Add your first goal'); await page.waitForTimeout(300); await page.keyboard.type('I want to learn all my life'); await shot('11-first-goal'); await page.keyboard.press('Enter');
  out.afterFirst = await page.evaluate(() => Object.keys(window.tol.state().doc.nodes).length);
  // double-click canvas adds root
  await blank(); await page.mouse.dblclick(400, 300); await page.waitForTimeout(200); await page.keyboard.type('Second root'); await page.keyboard.press('Enter'); out.afterDbl = await page.evaluate(() => Object.keys(window.tol.state().doc.nodes).length);
  // Tab moves focus when nothing is selected
  await blank(); await page.locator('.cp-top strong').click(); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); out.focusAfterTab = await page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 20));
  // minimal
  await example(); await press('Minimal'); await page.waitForTimeout(300); await press('Fit'); p = await mid('impact'); await page.mouse.click(p.x, p.y); await page.waitForTimeout(250); await shot('12-min-selected'); await blank();
  await press('Tree'); await press('Fit');
  out.errors = errors; return JSON.stringify(out);
}
