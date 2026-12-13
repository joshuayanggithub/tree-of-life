async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/rs-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  const out = {};
  // 1. Migration: an old tree with turned text loads as a turned box.
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(500);
  const old = await page.evaluate(() => { const doc = JSON.parse(localStorage.getItem('tree-of-life-prototype-custom')); const n = doc.nodes.impact; n.textRotation = 90; n.textW = 180; n.h = 216; n.w = 70; return JSON.stringify(doc); });
  // The old data goes in before the app starts, so that the app cannot save over it first.
  await page.addInitScript(([text, flag]) => { if (!sessionStorage.getItem(flag)) { sessionStorage.setItem(flag, '1'); localStorage.setItem('tree-of-life-prototype-custom', text); } }, [old, 'old-' + Date.now()]);
  await page.reload(); await page.waitForTimeout(600);
  out.migrated = await page.evaluate(() => { const n = window.tol.state().doc.nodes.impact; return { rotation: n.rotation, w: n.w, textRotation: n.textRotation, textW: n.textW }; });
  await page.getByRole('button', { name: 'Minimal', exact: true }).click();
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(500);
  await page.keyboard.press('Meta+0'); await page.waitForTimeout(300);

  const geo = (id) => page.evaluate((id) => {
    const n = window.tol.state().doc.nodes[id];
    const el = document.querySelector('[data-kind="node"][data-id="' + id + '"]');
    const r = el.getBoundingClientRect(); const v = window.tol.state().view;
    const a = (n.rotation ?? 0) * Math.PI / 180;
    const bw = Math.abs(n.w * Math.cos(a)) + Math.abs(n.h * Math.sin(a)), bh = Math.abs(n.w * Math.sin(a)) + Math.abs(n.h * Math.cos(a));
    const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
    const canvas = document.querySelector('[data-testid="canvas"]').getBoundingClientRect();
    const model = { l: canvas.left + v.x + (cx - bw / 2) * v.k, t: canvas.top + v.y + (cy - bh / 2) * v.k, w: bw * v.k, h: bh * v.k };
    const err = Math.max(Math.abs(model.l - r.left), Math.abs(model.t - r.top), Math.abs(model.w - r.width), Math.abs(model.h - r.height));
    return { rotation: n.rotation ?? 0, scale: n.scale ?? 1, w: Math.round(n.w), h: Math.round(n.h), drawnVsModel: Math.round(err * 10) / 10, center: [Math.round(cx), Math.round(cy)] };
  }, id);

  // 2. Turn the box with the handle by about 30 degrees.
  const nb0 = await page.locator('[data-kind="node"][data-id="impact"]').boundingBox();
  await page.mouse.click(nb0.x + nb0.width / 2 + 25, nb0.y + nb0.height / 2);
  const before = await geo('impact');
  const h = await page.locator('[data-kind="rotate"]').boundingBox();
  const cx = nb0.x + nb0.width / 2, cy = nb0.y + nb0.height / 2;
  const hx = h.x + h.width / 2, hy = h.y + h.height / 2; const r = Math.hypot(hx - cx, hy - cy); const a0 = Math.atan2(hy - cy, hx - cx);
  await page.mouse.move(hx, hy); await page.mouse.down();
  for (let i = 1; i <= 6; i++) { const a = a0 + (Math.PI / 6) * i / 6; await page.mouse.move(cx + r * Math.cos(a), cy + r * Math.sin(a)); }
  out.hintDuringTurn = await page.evaluate(() => document.body.innerText.match(/\d+°[^\n]*/)?.[0]);
  await page.mouse.up(); await page.waitForTimeout(200);
  out.turned = await geo('impact'); out.centreKept = before.center.join() === out.turned.center.join();
  // The edges end on the turned border: each end point is on the border of the turned box.
  out.edgeEnds = await page.evaluate(() => {
    const st = window.tol.state(); const n = st.doc.nodes.impact; const a = -(n.rotation ?? 0) * Math.PI / 180; const cx = n.x + n.w / 2, cy = n.y + n.h / 2;
    const res = [];
    for (const e of Object.values(st.doc.edges)) {
      if (e.parent !== 'impact' && e.child !== 'impact') continue;
      const path = [...document.querySelectorAll('[data-id="' + e.id + '"]')].map(el => el.tagName === 'path' ? el : el.querySelector('path')).find(Boolean)?.getAttribute('d');
      if (!path) continue;
      const nums = path.match(/-?\d+(\.\d+)?/g).map(Number);
      const pts = [[nums[0], nums[1]], [nums[nums.length - 2], nums[nums.length - 1]]];
      for (const [x, y] of pts) { const dx = x - cx, dy = y - cy; const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a); res.push(Math.round(Math.min(Math.abs(Math.abs(lx) - n.w / 2), Math.abs(Math.abs(ly) - n.h / 2)) * 10) / 10); }
    }
    return res;
  });
  await page.screenshot({ path: S + 'turned.png' });

  // 3. Scale with the bottom right corner handle: drag it out along the diagonal.
  const c = await page.locator('.cp-corner-br').boundingBox(); const tl = await page.locator('.cp-corner-tl').boundingBox();
  const bx = c.x + c.width / 2, by = c.y + c.height / 2, ax = tl.x + tl.width / 2, ay = tl.y + tl.height / 2;
  await page.mouse.move(bx, by); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(bx + (bx - ax) * 0.5 * i / 8, by + (by - ay) * 0.5 * i / 8);
  out.hintDuringScale = await page.evaluate(() => document.body.innerText.match(/Drag to scale[^\n]*/)?.[0]);
  await page.mouse.up(); await page.waitForTimeout(300);
  out.scaled = await geo('impact');
  const tl2 = await page.locator('.cp-corner-tl').boundingBox();
  out.anchorMoved = Math.round(Math.hypot(tl2.x + tl2.width / 2 - ax, tl2.y + tl2.height / 2 - ay) * 10) / 10;
  out.handleSize = [Math.round(tl2.width), Math.round((await page.locator('[data-kind="rotate"]').boundingBox()).width)];
  out.fontPx = await page.evaluate(() => { const t = document.querySelector('[data-id="impact"] .cp-title'); return Math.round(t.getBoundingClientRect().height); });
  await page.screenshot({ path: S + 'scaled.png' });

  // 4. Width drag on a turned box changes w along the box, and the other side stays.
  const tlCorner = (id) => page.evaluate((id) => { const n = window.tol.state().doc.nodes[id]; const a = (n.rotation ?? 0) * Math.PI / 180; const lx = -n.w / 2, ly = (window.tol.state().doc.settings.direction === 'up' ? 1 : -1) * n.h / 2; return [n.x + n.w / 2 + lx * Math.cos(a) - ly * Math.sin(a), n.y + n.h / 2 + lx * Math.sin(a) + ly * Math.cos(a)]; }, id);
  const wr = await page.locator('.cp-width-r').boundingBox();
  const tl0 = await tlCorner('impact');
  const wx = wr.x + wr.width / 2, wy = wr.y + wr.height / 2; const ang = out.scaled.rotation * Math.PI / 180;
  await page.mouse.move(wx, wy); await page.mouse.down(); for (let i = 1; i <= 5; i++) await page.mouse.move(wx + Math.cos(ang) * 40 * i / 5, wy + Math.sin(ang) * 40 * i / 5); await page.mouse.up(); await page.waitForTimeout(200);
  out.widened = await geo('impact');
  const tl1 = await tlCorner('impact');
  out.fixedCornerMovedOnWidth = Math.round(Math.hypot(tl1[0] - tl0[0], tl1[1] - tl0[1]) * 10) / 10;
  out.linesChanged = out.widened.h !== out.scaled.h;

  // 5. Undo steps back through width, scale, turn; double-click on the corner resets the scale.
  await page.keyboard.press('Meta+z'); await page.keyboard.press('Meta+z'); await page.waitForTimeout(400); out.afterTwoUndos = await geo('impact');
  await page.keyboard.press('Meta+Shift+z'); await page.waitForTimeout(100);
  // A corner that is not under a reason card.
  let c3 = null;
  for (const k of ['tr', 'tl', 'bl', 'br']) { const b = await page.locator('.cp-corner-' + k).boundingBox(); const free = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-kind]')?.dataset.kind === 'corner', [b.x + b.width / 2, b.y + b.height / 2]); if (free) { c3 = b; break; } }
  out.freeCorner = !!c3;
  await page.mouse.dblclick(c3.x + c3.width / 2, c3.y + c3.height / 2); await page.waitForTimeout(200);
  out.afterCornerDblclick = await geo('impact');
  const rh = await page.locator('[data-kind="rotate"]').boundingBox(); await page.mouse.dblclick(rh.x + rh.width / 2, rh.y + rh.height / 2); await page.waitForTimeout(200);
  out.afterRotateDblclick = await geo('impact');

  // 5b. Type into a node at 90 degrees and scale 1.5 until the text wraps: the top border stays.
  await page.evaluate(() => { const d = window.tol.state().doc; const n = d.nodes.give; window.tol.setDoc({ ...d, nodes: { ...d.nodes, give: { ...n, rotation: 90, scale: 1.5, w: n.w * 1.5, h: n.h * 1.5, x: n.x - n.w / 4, y: n.y - n.h / 4 } } }); });
  await page.waitForTimeout(300);
  const gb = await page.locator('[data-kind="node"][data-id="give"]').boundingBox();
  await page.mouse.dblclick(gb.x + gb.width / 2, gb.y + gb.height / 2); await page.waitForTimeout(200);
  const g0 = await tlCorner('give'); const h0 = await page.evaluate(() => window.tol.state().doc.nodes.give.h);
  await page.keyboard.press('End'); await page.keyboard.type(' and then some more words so that it wraps'); await page.waitForTimeout(200);
  const g1 = await tlCorner('give'); const h1 = await page.evaluate(() => window.tol.state().doc.nodes.give.h);
  out.typeTurned = { editing: await page.evaluate(() => !!window.tol.state().editing), grew: Math.round(h1 - h0), fixedCornerMoved: Math.round(Math.hypot(g1[0] - g0[0], g1[1] - g0[1]) * 10) / 10 };
  await page.screenshot({ path: S + 'typing.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);

  // 6. Tree mode: a turned root keeps an upright trunk under it; Tidy keeps turned boxes apart.
  await page.getByRole('button', { name: 'Tree', exact: true }).click(); await page.waitForTimeout(400);
  for (const art of ['classic', 'plate']) {
    await page.locator('.cp-art-pick select').selectOption(art);
    for (const dir of ['At top', 'At bottom']) {
      await page.getByRole('button', { name: dir, exact: true }).click(); await page.waitForTimeout(300);
      for (const deg of [30, 90]) {
        await page.evaluate((deg) => { const d = window.tol.state().doc; window.tol.setDoc({ ...d, nodes: { ...d.nodes, world: { ...d.nodes.world, rotation: deg } } }); }, deg);
        await page.waitForTimeout(150);
        const n = await page.evaluate(() => { const st = window.tol.state(); const n = st.doc.nodes.world; const v = st.view; const c = document.querySelector('[data-testid="canvas"]').getBoundingClientRect(); return { x: c.left + v.x + (n.x + n.w / 2) * v.k, y: c.top + v.y + (n.y + n.h / 2) * v.k }; });
        await page.mouse.click(1385, 880);
        await page.screenshot({ path: S + 'trunk-' + art + '-' + (dir === 'At top' ? 'top' : 'bottom') + '-' + deg + '.png', clip: { x: Math.max(0, n.x - 220), y: Math.max(0, n.y - 200), width: 440, height: 400 } });
      }
    }
  }
  await page.locator('.cp-art-pick select').selectOption('classic');
  await page.getByRole('button', { name: 'Tidy' }).click(); await page.waitForTimeout(900);
  out.overlapsAfterTidy = await page.evaluate(() => { const els = [...document.querySelectorAll('[data-kind="node"]')].map(e => e.getBoundingClientRect()); let n = 0; for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) { const a = els[i], b = els[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) n++; } return n; });
  await page.screenshot({ path: S + 'tidy.png' });
  out.errors = errors; return JSON.stringify(out);
}
