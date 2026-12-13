async (page) => {
  await page.setViewportSize({ width: 1400, height: 900 }); await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('http://localhost:5173/'); await page.waitForTimeout(800);
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  await press('Tree'); await press('At bottom');
  await page.getByRole('button', { name: 'File' }).click(); await page.getByRole('menuitem', { name: 'Load the example' }).click(); await page.waitForTimeout(400);
  return JSON.stringify(await page.evaluate(async () => {
    const { edgePath } = await import('/src/graph/geometry.ts');
    const doc = window.tol.state().doc;
    const boxes = Object.values(doc.nodes);
    const out = {};
    for (const edge of Object.values(doc.edges)) {
      const parent = doc.nodes[edge.parent], child = doc.nodes[edge.child];
      const others = boxes.filter((b) => b.id !== edge.parent && b.id !== edge.child);
      const hits = (bend) => { const path = edgePath({ ...edge, bend }, parent, child, true); const set = new Set(); for (let t = 0.03; t < 0.98; t += 0.02) { const p = path.pointAt(t); for (const b of others) if (p.x > b.x - 8 && p.x < b.x + b.w + 8 && p.y > b.y - 8 && p.y < b.y + b.h + 8) set.add(b.id); } return [...set]; };
      const base = hits(null);
      if (base.length === 0 && !edge.bend) continue;
      const rows = [];
      for (const along of [0.5, 0.3, 0.7]) for (const perp of [0.08, -0.08, 0.16, -0.16, 0.24, -0.24, 0.32, -0.32, 0.4, -0.4, 0.5, -0.5, 0.6, -0.6]) rows.push(along + '/' + perp + ':' + hits({ along, perp }).join('+'));
      out[edge.id] = { bend: edge.bend, base, now: hits(edge.bend), rows: rows.join('  ') };
    }
    out.nodes = boxes.map((b) => [b.id, Math.round(b.x), Math.round(b.y), b.w, b.h]);
    return out;
  }));
}
