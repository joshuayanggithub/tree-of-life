async (page) => {
  const S = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/s-';
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  const out = {};
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const type = async (t) => { await page.keyboard.type(t); await page.keyboard.press('Enter'); await page.waitForTimeout(120); };
  const st = () => page.evaluate(() => { const s = window.tol.state(); return { nodes: Object.values(s.doc.nodes).map((n) => [n.title, Math.round(n.x), Math.round(n.y), n.w, n.h]), sel: s.selection, editing: s.editing, view: s.view }; });
  const overlaps = () => page.evaluate(() => { const n = Object.values(window.tol.state().doc.nodes); const o = []; for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) { const a = n[i], b = n[j]; if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) o.push(a.title + ' / ' + b.title); } return o; });
  const offscreen = () => page.evaluate(() => { const r = document.querySelector('.cp-stage').getBoundingClientRect(); return [...document.querySelectorAll('.cp-node')].filter((el) => { const b = el.getBoundingClientRect(); return b.left < r.left || b.right > r.right || b.top < r.top || b.bottom > r.bottom; }).map((el) => el.textContent.slice(0, 20)); });
  for (const mode of ['Tree', 'Minimal']) {
    const k = mode === 'Tree' ? 't' : 'm';
    await press(mode); await press('At bottom');
    await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'New empty tree' }).click(); await page.waitForTimeout(300);
    await page.screenshot({ path: S + k + '-0-empty.png' });
    await page.getByRole('button', { name: 'Add your first goal' }).click(); await page.waitForTimeout(200);
    await type('Be healthy for a long time');
    await page.screenshot({ path: S + k + '-1-first.png' });
    await page.keyboard.press('Tab'); await page.waitForTimeout(150); await type('Sleep well');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); await type('Eat well');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); await type('Move each day');
    await page.screenshot({ path: S + k + '-2-three.png' });
    await page.keyboard.press('Tab'); await page.waitForTimeout(150); await type('Walk to work');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); await type('Climb on Sundays');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); await type('Stretch after I wake up');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); await type('Use the stairs');
    await page.waitForTimeout(300);
    await page.screenshot({ path: S + k + '-3-grown.png' });
    out[k + 'Overlaps'] = await overlaps(); out[k + 'Offscreen'] = await offscreen();
    await press('Tidy'); await page.waitForTimeout(400);
    await page.screenshot({ path: S + k + '-4-tidy.png' });
    out[k + 'OverlapsTidy'] = await overlaps();
    out[k + 'Count'] = (await st()).nodes.length;
  }
  // Put the example back.
  await press('Tree'); await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(300);
  out.errors = errors; return JSON.stringify(out);
}
