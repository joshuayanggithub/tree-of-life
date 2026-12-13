async (page) => {
  const SHOT = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/';
  const out = {}; const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const st = () => page.evaluate(() => { const s = window.tol.state(); return JSON.parse(JSON.stringify({ doc: s.doc, past: s.past.length })); });
  const nodeC = async (id) => { const b = await page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const blank = async () => { await page.mouse.click(1350, 120); };

  // 1. Undo keeps the style. Start in Plain with roots at the top.
  await press('Minimal'); await press('At top'); await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(300);
  let s = await st(); const pastAfterReset = s.past;
  let c = await nodeC('exercise'); const y0 = s.doc.nodes.exercise.y;
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 20, c.y + 30, { steps: 3 }); await page.mouse.move(c.x + 40, c.y + 60, { steps: 3 }); await page.mouse.up();
  s = await st(); out.moved = s.doc.nodes.exercise.y !== y0;
  await press('Tree'); await blank(); await page.keyboard.press('Meta+z'); s = await st();
  out.undo_keeps_tree = { look: s.doc.settings.look, nodeBack: s.doc.nodes.exercise.y === y0, branches: await page.locator('path.cp-branch').count() };
  await page.keyboard.press('Meta+Shift+z'); s = await st(); out.redo_keeps_tree = { look: s.doc.settings.look, nodeMovedAgain: s.doc.nodes.exercise.y !== y0 };

  // 2. Reset with roots at the bottom is one undo step.
  await press('At bottom'); await page.waitForTimeout(200); s = await st(); const p1 = s.past;
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(300); s = await st();
  out.reset_one_step = { steps: s.past - p1, direction: s.doc.settings.direction, look: s.doc.settings.look, rootBelow: s.doc.nodes.world.y > s.doc.nodes.hunger.y };

  // 3. Direction turn with a bent edge and a moved card: top -> bottom -> top gives the same document.
  await press('At top'); await page.waitForTimeout(300);
  await page.evaluate(() => {
    const st = window.tol.state();
    const d = st.doc;
    const edges = { ...d.edges,
      'world-knowledge': { ...d.edges['world-knowledge'], bend: { along: 0.4, perp: 0.25 }, card: { text: 'Knowledge compounds', dx: 60, dy: -45, w: 170 } },
      'world-hunger': { ...d.edges['world-hunger'], card: { ...d.edges['world-hunger'].card, dx: -30, dy: 25 } } };
    window.__setDoc = { ...d, edges };
  });
  // Apply through the store by a real gesture is not needed here; use the exposed state setter of zustand.
  out.hasSetter = await page.evaluate(() => typeof window.tol.setDoc === 'function');
  if (out.hasSetter) await page.evaluate(() => window.tol.setDoc(window.__setDoc));
  await page.waitForTimeout(200);
  const strip = (d) => JSON.stringify({ n: Object.values(d.nodes).map(n => [n.id, Math.round(n.x), Math.round(n.y)]).sort(), e: Object.values(d.edges).map(e => [e.id, e.bend, e.card && [e.card.dx, e.card.dy]]).sort() });
  s = await st(); const before = strip(s.doc); out.bend_set = s.doc.edges['world-knowledge'].bend;
  await page.screenshot({ path: SHOT + 'turn-top.png' });
  await press('At bottom'); await page.waitForTimeout(300); s = await st();
  out.turned = { bend: s.doc.edges['world-knowledge'].bend, card: [s.doc.edges['world-knowledge'].card.dx, s.doc.edges['world-knowledge'].card.dy] };
  await page.screenshot({ path: SHOT + 'turn-bottom.png' });
  await press('At top'); await page.waitForTimeout(300); s = await st(); out.round_trip_same = strip(s.doc) === before;
  await press('At bottom'); await page.waitForTimeout(300);

  // 4. Long text in a leaf, and a leaf at the minimum width.
  c = await nodeC('give'); await page.mouse.dblclick(c.x, c.y); await page.waitForTimeout(150);
  await page.keyboard.type('Give ten percent of my income each month to the charities that the evidence shows do the most good for each dollar');
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  if (out.hasSetter) await page.evaluate(() => {
    const d = window.tol.state().doc;
    window.tol.setDoc({ ...d, nodes: { ...d.nodes,
      give: { ...d.nodes.give, notes: 'Set up an automatic transfer on the first day of each month. Review the list of charities one time each year, in January. Keep the receipts for the tax return.' },
      exercise: { ...d.nodes.exercise, w: 120 } } });
  });
  await page.waitForTimeout(300); await blank(); await press('Fit'); await page.waitForTimeout(300);
  // Text overflow: compare each text element with the node box.
  out.overflow = await page.evaluate(() => [...document.querySelectorAll('[data-kind="node"]')].map(n => { const r = n.getBoundingClientRect(); return { id: n.dataset.id, scrollW: n.scrollWidth - n.clientWidth, scrollH: n.scrollHeight - n.clientHeight, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(x => x.scrollW > 1 || x.scrollH > 1));
  await page.screenshot({ path: SHOT + 'leaf-long.png' });
  const g = await page.locator('[data-kind="node"][data-id="give"]').boundingBox();
  await page.screenshot({ path: SHOT + 'leaf-long-zoom.png', clip: { x: Math.max(0, g.x - 260), y: Math.max(0, g.y - 30), width: 760, height: Math.min(420, g.height + 160) } });
  out.errors = errors; return JSON.stringify(out, null, 1);
}
