async (page) => {
  const SHOT = '/Users/joshuayang/Documents/Tree of Life/.playwright-mcp/shots/';
  const out = {}; const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/custom'); await page.waitForTimeout(800);
  await page.getByRole('button', { name: 'Tree', exact: true }).click(); await page.getByRole('button', { name: 'At bottom', exact: true }).click(); await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(300);
  const st = () => page.evaluate(() => { const s = window.tol.state(); return JSON.parse(JSON.stringify({ doc: s.doc, sel: s.selection, view: s.view, editing: s.editing, entered: s.enteredGroup, toast: s.toast, past: s.past.length })); });
  const nodeC = async (id) => { const b = await page.locator(`[data-kind="node"][data-id="${id}"]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
  const edgeMid = async (id) => page.evaluate((id) => { const p = document.querySelector(`[data-kind="edge"][data-id="${id}"]`); const len = p.getTotalLength(); const pt = p.getPointAtLength(len / 2); const m = p.getScreenCTM(); return { x: pt.x * m.a + m.e, y: pt.y * m.d + m.f }; }, id);
  const blank = async () => { await page.mouse.click(1350, 120); };
  // group
  let c = await nodeC('foodbank'); const c2 = await nodeC('give'); const upper = c2.y < c.y ? c2 : c; const lower = c2.y < c.y ? c : c2; await page.mouse.click(upper.x, upper.y); await page.keyboard.down('Shift'); await page.mouse.click(lower.x, lower.y); await page.keyboard.up('Shift');
  let s = await st(); out.sel_two = s.sel.length;
  await page.keyboard.press('Meta+g'); s = await st(); out.group_same = !!s.doc.nodes.foodbank.groupId && s.doc.nodes.foodbank.groupId === s.doc.nodes.give.groupId;
  await blank(); s = await st(); out.cleared = s.sel.length; await page.mouse.click(c.x, c.y); s = await st(); out.click_selects = s.sel.sort();
  const before = s.doc.nodes.give.y;
  await page.mouse.move(c.x, c.y); await page.mouse.down(); await page.mouse.move(c.x + 10, c.y + 30, { steps: 3 }); await page.mouse.move(c.x + 20, c.y + 60, { steps: 3 }); await page.mouse.up(); s = await st(); out.group_moved_together = s.doc.nodes.give.y - before;
  await page.screenshot({ path: SHOT + 'custom-5.png' });
  await page.keyboard.press('['); s = await st(); const zs = [...Object.values(s.doc.nodes), ...Object.values(s.doc.edges)].map(i => i.z).sort((a, b) => a - b); out.back = [s.doc.nodes.foodbank.z, s.doc.nodes.give.z].sort((a, b) => a - b).join() === zs.slice(0, 2).join();
  await page.keyboard.press(']'); s = await st(); const zs2 = [...Object.values(s.doc.nodes), ...Object.values(s.doc.edges)].map(i => i.z).sort((a, b) => a - b); out.front = [s.doc.nodes.foodbank.z, s.doc.nodes.give.z].sort((a, b) => a - b).join() === zs2.slice(-2).join();
  // enter group by double-click, then edit by second double-click
  await blank(); c = await nodeC('give'); await page.mouse.dblclick(c.x, c.y); await page.waitForTimeout(100); s = await st(); out.entered = { entered: !!s.entered, sel: s.sel, editing: s.editing };
  await page.mouse.dblclick(c.x, c.y); await page.waitForTimeout(100); s = await st(); out.second_dbl_edits = s.editing; await page.keyboard.press('Escape');
  await blank(); await page.mouse.click(c.x, c.y); await page.keyboard.press('Meta+Shift+g'); s = await st(); out.ungrouped = !s.doc.nodes.give.groupId && !s.doc.nodes.foodbank.groupId;
  // undo after colour
  await blank(); let m = await edgeMid('knowledge-research'); await page.mouse.click(m.x, m.y); await page.waitForTimeout(100); await page.getByTestId('free-color').fill('#8a2be2'); s = await st(); const p0 = s.past; out.edge_color = s.doc.edges['knowledge-research'].style.color;
  await page.keyboard.press('Meta+z'); s = await st(); out.undo_color = { before: p0, after: s.past, color: s.doc.edges['knowledge-research'].style.color ?? null };
  // delete node with children -> toast, undo restores
  await blank(); c = await nodeC('hunger'); await page.mouse.click(c.x, c.y); await page.keyboard.press('Backspace'); s = await st(); out.delete = { nodes: Object.keys(s.doc.nodes).length, edges: Object.keys(s.doc.edges).length, toast: s.toast?.text };
  await page.screenshot({ path: SHOT + 'custom-6.png' });
  await page.getByTestId('toast').getByText('Undo').click(); s = await st(); out.delete_undone = { nodes: Object.keys(s.doc.nodes).length, edges: Object.keys(s.doc.edges).length };
  // select branch and marquee
  c = await nodeC('impact'); await page.mouse.click(c.x, c.y); await page.keyboard.press('Meta+Shift+b'); s = await st(); out.branch = s.sel.sort();
  await blank(); await page.mouse.move(20, 560); await page.mouse.down(); await page.mouse.move(400, 700, { steps: 4 }); await page.mouse.move(700, 760, { steps: 4 }); await page.mouse.up(); s = await st(); out.marquee = s.sel.filter(id => s.doc.nodes[id]).sort();
  // tidy
  await blank(); await page.getByText('Tidy', { exact: true }).click(); await page.waitForTimeout(200); s = await st(); const ns = Object.values(s.doc.nodes); const ov = []; for (const a of ns) for (const b of ns) if (a.id < b.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) ov.push([a.id, b.id]); out.tidy_overlaps = ov;
  out.settings = s.doc.settings; out.tidy_parent_below_child = Object.values(s.doc.edges).every(e => s.doc.nodes[e.parent].y > s.doc.nodes[e.child].y + s.doc.nodes[e.child].h);
  await page.screenshot({ path: SHOT + 'custom-7.png' });
  out.errors = errors; return JSON.stringify(out, null, 1);
}
