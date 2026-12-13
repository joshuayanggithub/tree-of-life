async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/fn-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const load = async () => { await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400); };
  const center = async (id) => { const b = await page.locator('[data-kind="node"][data-id="' + id + '"]').boundingBox(); return [b.x + b.width / 2 + (b.width < 80 ? 0 : 20), b.y + b.height / 2]; };
  // 1. Edge toolbar in narrow windows, with a bend and a reason.
  for (const w of [720, 880]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('http://localhost:5173/'); await page.waitForTimeout(500);
    await press('Minimal'); await load();
    await page.evaluate(() => { const st = window.tol.state(); const d = st.doc; window.tol.setDoc({ ...d, edges: { ...d.edges, 'world-impact': { ...d.edges['world-impact'], bend: { along: 0.5, perp: 0.2 } } } }); });
    await page.waitForTimeout(200);
    const card = await page.locator('[data-kind="card"][data-id="world-impact"]').boundingBox();
    const pt = { x: card.x + card.width / 2, y: card.y + card.height / 2 };
    await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(150);
    const tb = await page.locator('.cp-toolbar').boundingBox();
    const sw = await page.evaluate(() => { const t = document.querySelector('.cp-toolbar'); return { scroll: t.scrollWidth, client: t.clientWidth, text: t.innerText.replace(/\n/g, '|') }; });
    out['edge' + w] = { left: Math.round(tb.x), right: Math.round(tb.x + tb.width), fits: tb.x >= 0 && tb.x + tb.width <= w, ...sw };
    await page.screenshot({ path: S + 'edge-' + w + '.png', clip: { x: 0, y: 40, width: w, height: 90 } });
  }
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(500);
  // 2. A turned node in Minimal: the box turns with its text.
  await press('Minimal'); await load();
  for (const deg of [90, 30]) {
    const [x, y] = await center('impact'); await page.mouse.click(x, y);
    await page.evaluate((deg) => { const st = window.tol.state(); }, deg);
    if (deg === 90) await page.getByRole('button', { name: 'Turn 90°' }).click();
    else { await page.keyboard.press('Meta+z'); await page.waitForTimeout(400); const h = page.locator('[data-kind="rotate"]'); const hb = await h.boundingBox(); const nb = await page.locator('[data-kind="node"][data-id="impact"]').boundingBox(); const cx = nb.x + nb.width / 2, cy = nb.y + nb.height / 2; await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.mouse.down(); const r = Math.hypot(hb.x + hb.width / 2 - cx, hb.y + hb.height / 2 - cy); const a0 = Math.atan2(hb.y + hb.height / 2 - cy, hb.x + hb.width / 2 - cx); const a = a0 + Math.PI / 6; await page.mouse.move(cx + r * Math.cos(a), cy + r * Math.sin(a), { steps: 6 }); await page.mouse.up(); }
    await page.waitForTimeout(200);
    const info = await page.evaluate(() => { const n = document.querySelector('[data-kind="node"][data-id="impact"]'); const t = n.querySelector('.cp-title') || n; const nb = n.getBoundingClientRect(); const tb = t.getBoundingClientRect(); return { rot: window.tol.state().doc.nodes.impact.rotation ?? 0, box: [Math.round(nb.width), Math.round(nb.height)], textInside: tb.left >= nb.left - 1 && tb.right <= nb.right + 1 && tb.top >= nb.top - 1 && tb.bottom <= nb.bottom + 1, tb: [Math.round(tb.left - nb.left), Math.round(nb.right - tb.right), Math.round(tb.top - nb.top), Math.round(nb.bottom - tb.bottom)] }; });
    out['turn' + deg] = info;
    const nb = await page.locator('[data-kind="node"][data-id="impact"]').boundingBox();
    await page.screenshot({ path: S + 'turn-' + deg + '.png', clip: { x: nb.x - 60, y: nb.y - 60, width: nb.width + 120, height: nb.height + 120 } });
  }
  await page.mouse.click(1385, 860);
  // 3. Inline done mark: drag starting on it, and double-click on it.
  for (const mode of ['Tree', 'Minimal']) {
    await press(mode); await load();
    await page.evaluate(() => {}); 
    const [x, y] = await center('exercise'); await page.mouse.click(x, y); await page.keyboard.press('d'); await page.mouse.click(1385, 860); await page.waitForTimeout(100);
    const mark = page.locator('[data-kind="node"][data-id="exercise"] .cp-done-mark');
    const mb = await mark.boundingBox();
    const before = await page.evaluate(() => window.tol.state().doc.nodes.exercise.x);
    await page.mouse.move(mb.x + mb.width / 2, mb.y + mb.height / 2); await page.mouse.down(); await page.mouse.move(mb.x + 60, mb.y + 30, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(150);
    const afterDrag = await page.evaluate(() => ({ done: window.tol.state().doc.nodes.exercise.done, x: window.tol.state().doc.nodes.exercise.x }));
    out['dragMark' + mode] = { done: afterDrag.done, moved: afterDrag.x !== before };
    await page.keyboard.press('Meta+z'); await page.waitForTimeout(100);
    const done0 = await page.evaluate(() => window.tol.state().doc.nodes.exercise.done);
    const mb2 = await page.locator('[data-kind="node"][data-id="exercise"] .cp-done-mark').boundingBox().catch(() => null);
    if (mb2) { await page.mouse.dblclick(mb2.x + mb2.width / 2, mb2.y + mb2.height / 2); await page.waitForTimeout(200); }
    out['dblMark' + mode] = { doneBefore: done0, doneAfter: await page.evaluate(() => window.tol.state().doc.nodes.exercise.done), editing: await page.evaluate(() => window.tol.state().editing) };
    await page.keyboard.press('Escape'); await page.mouse.click(1385, 860);
  }
  // 4. Empty state focus ring after a mouse New empty tree, and after reload.
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'New empty tree' }).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: S + 'empty-mouse.png', clip: { x: 450, y: 300, width: 500, height: 260 } });
  await page.reload(); await page.waitForTimeout(700);
  out.emptyReloadFocus = await page.evaluate(() => document.activeElement?.textContent);
  await page.screenshot({ path: S + 'empty-reload.png', clip: { x: 450, y: 300, width: 500, height: 260 } });
  await page.keyboard.press('Meta+z'); await page.waitForTimeout(200);
  out.afterUndoNodes = await page.evaluate(() => Object.keys(window.tol.state().doc.nodes).length);
  // 5. Tree leaf check at 40% and 200%.
  await press('Tree'); await load();
  for (const k of [0.4, 2]) {
    await page.evaluate((k) => { const st = window.tol.state(); window.tol.setView ? window.tol.setView({ ...st.view, k }) : null; }, k);
    const has = await page.evaluate(() => typeof window.tol.setView);
    if (has !== 'function') { await page.keyboard.press('Meta+0'); await page.waitForTimeout(200); const steps = k < 1 ? 3 : 4; for (let i = 0; i < steps; i++) { await page.keyboard.press(k < 1 ? 'Meta+-' : 'Meta+='); await page.waitForTimeout(80); } }
    await page.waitForTimeout(300);
    const [x, y] = await center('exercise').catch(() => [0, 0]);
    if (x) { await page.mouse.click(x, y); await page.waitForTimeout(150); const nb = await page.locator('[data-kind="node"][data-id="exercise"]').boundingBox(); await page.screenshot({ path: S + 'leaf-' + k + '.png', clip: { x: Math.max(0, nb.x - 80), y: Math.max(44, nb.y - 60), width: Math.min(700, nb.width + 160), height: Math.min(700, nb.height + 120) } }); }
    out['k' + k] = await page.evaluate(() => window.tol.state().view.k);
    await page.mouse.click(1385, 860);
  }
  await page.keyboard.press('Meta+0');
  out.errors = errors; return JSON.stringify(out);
}
