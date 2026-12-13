async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/m-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const example = async () => { await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(600); };
  const st = () => page.evaluate(() => { const s = window.tol.state(); return { pos: Object.values(s.doc.nodes).map(n => [n.id, Math.round(n.x), Math.round(n.y)]), view: s.view, past: s.past.length }; });
  const mid = async (id) => { const b = await page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const blank = () => page.mouse.click(1385, 700);
  await press('Tree'); await press('At bottom'); await page.waitForTimeout(500); await example();
  // Move a node away, then Tidy: the node glides back.
  let p = await mid('career'); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 200, p.y + 150, { steps: 6 }); await page.mouse.up(); await blank();
  const before = await st();
  await press('Tidy'); await page.waitForTimeout(110); const during = await st(); await page.screenshot({ path: S + 'tidy-mid.png' });
  await page.waitForTimeout(500); const after = await st();
  const find = (s, id) => s.pos.find(x => x[0] === id);
  out.tidy = { before: find(before, 'career'), during: find(during, 'career'), after: find(after, 'career'), steps: after.past - before.past };
  out.tidyBetween = (find(during, 'career')[1] - find(before, 'career')[1]) * (find(during, 'career')[1] - find(after, 'career')[1]) < 0;
  // Undo during the next glide gives the exact old document.
  await page.keyboard.press('Meta+z'); await page.waitForTimeout(60); await page.keyboard.press('Meta+Shift+z'); await page.waitForTimeout(40); await page.keyboard.press('Meta+z'); await page.waitForTimeout(600);
  const back = await st(); out.undoExact = JSON.stringify(back.pos) === JSON.stringify(before.pos) && back.past === before.past;
  // Direction change glides, and ends in the mirror.
  await press('At top'); await page.waitForTimeout(600); await press('At bottom'); await page.waitForTimeout(600); const round = await st(); out.directionRound = JSON.stringify(round.pos) === JSON.stringify(before.pos);
  // Zoom buttons: two fast clicks give the full zoom.
  const v0 = (await st()).view.k; await press('Zoom in'); await press('Zoom in'); await page.waitForTimeout(500); const v1 = (await st()).view.k; out.zoomTwice = +(v1 / v0).toFixed(3);
  await press('Fit'); await page.waitForTimeout(500); out.fitBack = +((await st()).view.k / v0).toFixed(3);
  // A scroll during a view motion stops the motion.
  await press('Zoom in'); await page.waitForTimeout(30); await page.mouse.move(700, 450); await page.mouse.wheel(0, 50); await page.waitForTimeout(400); const v2 = (await st()).view.k; out.wheelTakesControl = v2 < v0 * 1.3 - 0.001;
  await press('Fit'); await page.waitForTimeout(500);
  // Quick done control and the D key.
  p = await mid('foodbank'); await page.mouse.move(p.x, p.y); await page.waitForTimeout(250); const ck = await page.locator('[data-kind="check"][data-id="foodbank"]').boundingBox(); await page.screenshot({ path: S + 'check-hover.png', clip: { x: Math.max(0, p.x - 260), y: Math.max(44, p.y - 150), width: 520, height: 300 } });
  await page.mouse.click(ck.x + ck.width / 2, ck.y + ck.height / 2); await page.waitForTimeout(200); out.doneByClick = await page.evaluate(() => window.tol.state().doc.nodes.foodbank.done === true);
  await page.keyboard.press('d'); await page.waitForTimeout(100); out.notDoneByKey = await page.evaluate(() => !window.tol.state().doc.nodes.foodbank.done);
  p = await mid('hunger'); await page.mouse.click(p.x, p.y); await page.keyboard.press('d'); out.goalNotMarked = await page.evaluate(() => !window.tol.state().doc.nodes.hunger.done);
  await blank(); p = await mid('impact'); await page.mouse.move(p.x, p.y); await page.waitForTimeout(200); await page.screenshot({ path: S + 'hover-node.png', clip: { x: p.x - 260, y: p.y - 150, width: 520, height: 300 } });
  out.errors = errors; return JSON.stringify(out);
}
