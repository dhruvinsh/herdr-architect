
function pathBox(d) {
  const t = d.match(/[MLCSQTHVZAmlcsqthvza]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  let cmd = "", i = 0, x = 0, y = 0, xs = [], ys = [];
  const num = () => parseFloat(t[i++]);
  while (i < t.length) {
    if (/[A-Za-z]/.test(t[i])) cmd = t[i++];
    if (cmd === "Z" || cmd === "z") continue;
    if (cmd === "H") { x = num(); } else if (cmd === "V") { y = num(); }
    else if (cmd === "A") { num(); num(); num(); num(); num(); x = num(); y = num(); }
    else { x = num(); y = num(); }
    if (Number.isNaN(x) || Number.isNaN(y)) break;
    xs.push(x); ys.push(y);
  }
  if (!xs.length) return null;
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
}
function union(a, b) { if (!a) return b; if (!b) return a; const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; }
function elBox(tag) {
  const a = (n) => { const m = new RegExp("\\s" + n + '="([^"]*)"').exec(tag); return m ? m[1] : null; };
  if (tag.startsWith("<rect") || tag.startsWith("<svg")) { const w = +a("width"), h = +a("height"); if (!w && !h) return null; return { x: +a("x") || 0, y: +a("y") || 0, w, h }; }
  if (tag.startsWith("<ellipse") || tag.startsWith("<circle")) { const rx = +(a("rx") ?? a("r")), ry = +(a("ry") ?? a("r")); return { x: +a("cx") - rx, y: +a("cy") - ry, w: 2 * rx, h: 2 * ry }; }
  if (tag.startsWith("<path")) return pathBox(a("d") || "");
  if (tag.startsWith("<polygon")) { const p = (a("points") || "").trim().split(/[\s,]+/).map(Number); const xs = p.filter((_, i) => i % 2 === 0), ys = p.filter((_, i) => i % 2 === 1); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; }
  return null;
}
function d2Hits(svg) {
  const inner = /<svg class="d2-\d+ d2-svg"[^>]*viewBox="(-?[\d.]+) (-?[\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg);
  const vb = inner ? { x: +inner[1], y: +inner[2], w: +inner[3], h: +inner[4] } : null;
  const boxes = [];
  const re = /<g class="([A-Za-z0-9+\/=]{4,})((?: [^"]*)?)"[^>]*>/g;
  let m;
  const starts = [];
  while ((m = re.exec(svg))) { let id; try { id = atob(m[1]); } catch (e) { continue; } try { id = decodeURIComponent(escape(id)); } catch (e) {} id = id.replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"); starts.push({ id, classes: m[2].trim().split(/\s+/).filter(Boolean), at: m.index, body: m.index + m[0].length }); }
  for (let k = 0; k < starts.length; k++) {
    const s = starts[k], end = k + 1 < starts.length ? starts[k + 1].at : svg.length;
    const chunk = svg.slice(s.body, end).split("<mask")[0].replace(/<marker[\s\S]*?<\/marker>/g, "");
    const isConn = /^\(.*(->|<-|--|<->).*\)\[\d+\]$/.test(s.id) || /\.\(.*\)\[\d+\]$/.test(s.id);
    let box = null, label = null;
    const tags = chunk.match(/<(rect|path|ellipse|circle|polygon|svg)\b[^>]*>/g) || [];
    for (const tag of tags) {
      if (/class="[^"]*edge-label-wash/.test(tag)) { label = elBox(tag); continue; }
      if (isConn && !/class="[^"]*connection/.test(tag)) continue;
      box = union(box, elBox(tag));
      if (!isConn) break;
    }
    const tm = /<text x="([\d.-]+)" y="([\d.-]+)"/.exec(chunk);
    if (!box && tm) box = { x: +tm[1] - 20, y: +tm[2] - 14, w: 40, h: 18 };
    if (!box) continue;
    if (isConn) { const pad = 6; box = { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad }; }
    boxes.push({ id: s.id, classes: s.classes, kind: isConn ? (/ -- \)\[\d+\]$/.test(s.id) ? "lifeline" : "connection") : "shape", box, label });
  }
  return { vb, boxes };
}

export { d2Hits, pathBox };
