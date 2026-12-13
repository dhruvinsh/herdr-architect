import { View, div, image } from "gpui-kit";
import { v_flex, h_flex, TextView, TextareaState, Textarea } from "gpui-base";
import { props, focused, panes, agents, spaces, exec, hc, readTextFile, writeTextFile, watchFolder,
  theme, settings, run, openOverlay, closeOverlay, nextCommand, checking, appHome, home } from "herdr";

import { d2Hits } from "./d2hits.js";
const NAME = "architect-spike";
const REPO = "/Users/jordy/projects/herdr-architect";
const SPIKE = REPO + "/spike";
const EVIDENCE = SPIKE + "/tmp/evidence.log";
const RSVG = "/opt/homebrew/bin/rsvg-convert";

async function log(line) {
  const stamp = new Date().toISOString();
  try { await exec("/bin/sh", ["-c", 'printf "%s\n" "$1" >> "$2"', "sh", stamp + " " + line, EVIDENCE]); } catch (e) {}
}

// Node boxes from a D2-shaped SVG: <g class="base64(id)"><g class="shape"><rect x y width height>.
function nodeBoxes(svgText) {
  const out = [];
  const re = /<g class="([A-Za-z0-9+/=]+)"[^>]*><g class="shape"><rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="([\d.]+)"/g;
  let m;
  while ((m = re.exec(svgText))) {
    let id = m[1];
    try { id = atob(m[1]); } catch (e) {}
    out.push({ id, x: +m[2], y: +m[3], w: +m[4], h: +m[5] });
  }
  const vb = /viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/.exec(svgText);
  return { boxes: out, viewBox: vb ? { x: +vb[1], y: +vb[2], w: +vb[3], h: +vb[4] } : null };
}

const PLAN = "# Plan: split the worker\n\nThe **api** writes jobs to a queue; the *worker* drains it.\n\n" +
  "1. Add a \`jobs\` table with a status column.\n2. Move retry logic into the worker.\n3. Delete the cron.\n\n" +
  "> Risk: the worker and the api deploy separately, so the job format must stay compatible.\n\n" +
  "| Part | Owner |\n|---|---|\n| api | backend |\n| worker | platform |\n\n\`\`\`ts\nexport type Job = { id: string; tries: number };\n\`\`\`\n";

export default class Spike extends View {
  init(_p, cx) {
    this.p = props() ?? {};
    this.kind = this.p.kind ?? "main";
    this.section = this.p.section ?? "info";
    this.counter = 0;
    this.version = 0;
    this.openedFrom = focused();
    this.size = null;
    this.selected = null;
    this.hovered = null;
    this.showBoxes = true;
    this.zoom = { s: 1, x: 0, y: 0 };
    this.lastSelection = null;
    this.watchLog = [];
    this.timings = {};
    if (this.kind === "comment") {
      this.area = TextareaState.new({ placeholder: "Comment on " + (this.p.quote ?? "this"), rows: 4 });
      if (this.p.prefill) this.area.set_value(this.p.prefill);
      this.area.on("submit", (_e, cx) => { log("COMMENT submit " + JSON.stringify(this.area.value())); });
      cx.spawn(async (cx) => { await cx.sleep(50); this.area.focus(); log("COMMENT focus() called"); });
      return;
    }
    if (checking()) return;
    log("INIT kind=" + this.kind + " props=" + JSON.stringify(this.p) + " focused=" + JSON.stringify(this.openedFrom)
      + " appHome=" + appHome() + " myPanes=" + JSON.stringify(panes().filter(p => p.mod === NAME).map(p => ({ pane: p.pane, tab: p.tab, title: p.title, focused: p.focused }))));
    cx.spawn(async (cx) => {
      const svg = await readTextFile(SPIKE + "/samples/proxy-arch.svg");
      this.parsed = nodeBoxes(svg ?? "");
      log("PARSED " + JSON.stringify(this.parsed));
      cx.notify();
    });
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        log("COMMAND " + c);
        await this.command(c, cx);
        cx.notify();
      }
    });
  }

  async command(c, cx) {
    if (["info", "images", "refresh", "click", "text", "zoom", "gallery", "hits"].includes(c)) this.section = c;
    if (c === "inc") this.counter++;
    if (c === "live") this.startLive(cx);
    if (c === "theme") log("THEME " + JSON.stringify(theme()) + " SETTINGS " + JSON.stringify(settings()));
    if (c === "gallery") { this.gallery = JSON.parse(await readTextFile(SPIKE + "/tmp/manifest.json")); this.section = "gallery"; }
    if (c === "hits") {
      const spec = JSON.parse(await readTextFile(SPIKE + "/tmp/hits.json"));
      const svg = await readTextFile(spec.svg);
      const s = Date.now();
      const parsed = d2Hits(svg);
      const ms = Date.now() - s;
      this.hitsSpec = { title: spec.title, path: spec.path, width: spec.width, vb: parsed.vb, boxes: parsed.boxes.map(b => ({ id: b.id, kind: b.kind, x: b.box.x, y: b.box.y, w: b.box.w, h: b.box.h, classes: b.classes })) };
      if (spec.select) this.selected = spec.select;
      log("HITS ms=" + ms + " svgBytes=" + svg.length + " " + JSON.stringify(this.hitsSpec.boxes.map(b => [b.kind, b.id, b.classes.join(" "), Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)])));
      this.section = "hits";
    }
    if (c === "regen") await this.regen();
    if (c === "zoom-in") this.zoom.s *= 1.5;
    if (c === "zoom-3") { this.zoom = { s: 3, x: -300, y: -150 }; }
    if (c === "zoom-svg") this.zoomSvg = !this.zoomSvg;
    if (c === "split") {
      const me = panes().find(p => p.mod === NAME && p.focused) ?? panes().find(p => p.mod === NAME);
      run("pane.split", { direction: "down", pane: me?.pane, mod: NAME, props: { section: "info", origin: "mod-split", originTerminal: this.openedFrom?.terminal ?? null } });
      log("SPLIT from mod pane=" + me?.pane);
    }
    if (c === "newtab") {
      run("tab.new", { name: "architect-spike-2", mod: NAME, props: { section: "info", origin: "mod-tab.new" }, focus: false });
      log("TABNEW from mod");
    }
    if (c === "pan") { this.zoom.x -= 120; this.zoom.y -= 60; }
    if (c === "select-api") this.selected = "backend.api";
    if (c === "overlay") openOverlay({ mod: NAME, kind: "dialog", width: 460, height: 260, props: { kind: "comment", quote: "backend.api", prefill: "line one\nline two" } });
    if (c === "watch") this.startWatch(cx);
    if (c === "exec-time") await this.execTimes();
    if (c === "send-test") {
      const s = Date.now();
      const r = await hc(["send", "--json", "arch-spike-raw", "from mod: multi\nline"]);
      log("HCSEND code=" + r.code + " ms=" + (Date.now() - s) + " out=" + r.stdout.trim() + " err=" + r.stderr.trim());
    }
  }

  async execTimes() {
    const t = {};
    let s = Date.now();
    await exec("/usr/bin/true", []); t.true_ms = Date.now() - s;
    s = Date.now();
    const r = await exec(RSVG, ["-z", "2", "-o", SPIKE + "/tmp/exec-test.png", SPIKE + "/samples/proxy-arch.svg"]);
    t.rsvg_ms = Date.now() - s; t.rsvg_code = r.code;
    s = Date.now();
    try { const d = await exec("d2", ["--version"]); t.d2 = d.code + " " + d.stdout.trim() + d.stderr.trim(); }
    catch (e) { t.d2 = "rejected: " + String(e); }
    t.d2_ms = Date.now() - s;
    this.timings = t;
    log("EXEC " + JSON.stringify(t));
  }

  async regen() {
    this.version++;
    const v = this.version;
    const colors = ["#4f8cff", "#ff5f5f", "#3ccf6e", "#f0b429"];
    const color = colors[v % colors.length];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="160" viewBox="0 0 400 160">' +
      '<rect width="400" height="160" fill="#1e1e2e"/><rect x="20" y="20" width="360" height="120" rx="10" fill="' + color + '"/>' +
      '<text x="200" y="95" text-anchor="middle" font-family="Helvetica" font-size="40" fill="#fff">version ' + v + '</text></svg>';
    const src = appHome() + "/data/" + NAME + "/live.svg";
    await exec("/bin/mkdir", ["-p", appHome() + "/data/" + NAME, appHome() + "/mods/" + NAME + "/gen"]);
    const old = await readTextFile(src);
    await writeTextFile(src, svg, old);
    const targets = [
      appHome() + "/data/" + NAME + "/live.png",
      appHome() + "/data/" + NAME + "/live-" + v + ".png",
      SPIKE + "/tmp/live.png",
      SPIKE + "/tmp/live-" + v + ".png",
    ];
    const s = Date.now();
    for (const t of targets) await exec(RSVG, ["-o", t, src]);
    log("REGEN v=" + v + " color=" + color + " ms=" + (Date.now() - s) + " counter=" + this.counter);
  }

  startWatch(cx) {
    if (this.watching) return;
    this.watching = true;
    for (const dir of [SPIKE + "/tmp/watch", REPO + "/.architect"]) {
      cx.spawn(async (cx) => {
        for (;;) {
          const paths = await watchFolder(dir);
          const at = Date.now();
          this.watchLog.unshift(at + " " + paths.join(","));
          this.watchLog = this.watchLog.slice(0, 6);
          log("WATCH dir=" + dir + " at_ms=" + at + " paths=" + JSON.stringify(paths));
          cx.notify();
        }
      });
    }
    log("WATCH started");
  }

  render(cx) {
    const t = theme();
    if (this.kind === "comment") return this.renderComment(t);
    const tab = (id) => div().id("tab-" + id).px(10).py(4).rounded(4).cursor_pointer()
      .bg(this.section === id ? t.selected : t.surface).text_color(t.foreground)
      .on_click((_e, cx) => { this.section = id; cx.notify(); }).child(id);
    const body = {
      info: () => this.renderInfo(t), images: () => this.renderImages(t), refresh: () => this.renderRefresh(t),
      click: () => this.renderClick(t), text: () => this.renderText(t), zoom: () => this.renderZoom(t),
      gallery: () => this.renderGallery(t), hits: () => this.renderHits(t), live: () => this.renderLive(t),
    }[this.section]();
    return v_flex().id("root").size_full().bg(t.background).text_color(t.foreground).text_size(13)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(h_flex().gap(6).p(8).bg(t.chrome).children(["info", "images", "refresh", "click", "text", "zoom"].map(tab))
        .child(div().flex_1())
        .child(div().text_color(t.muted).child("[build H] counter " + this.counter + " · v" + this.version + " · " + (this.size ? Math.round(this.size.width) + "x" + Math.round(this.size.height) : "?"))))
      .child(div().flex_1().overflow_hidden().child(body));
  }

  startLive(cx) {
    this.section = "live";
    if (this.live) return;
    this.live = { n: 0 };
    const dir = SPIKE + "/tmp/wt/.architect";
    const SUP = "/System/Library/Fonts/Supplemental/";
    const flags = ["--omit-version", "--font-regular", SUP + "Arial.ttf", "--font-bold", SUP + "Arial Bold.ttf", "--font-italic", SUP + "Arial Italic.ttf", "--font-semibold", SUP + "Arial Bold.ttf"];
    const renderOnce = async (cx, why) => {
      const t0 = Date.now();
      const n = ++this.live.n;
      const tmp = SPIKE + "/tmp/r/live-raw-" + n + ".svg";
      const r = await exec("/opt/homebrew/bin/d2", [...flags, dir + "/plan-abs.d2", tmp], { timeout: 60000 });
      const t1 = Date.now();
      if (r.code !== 0) { this.live.error = r.stderr.slice(-400); log("LIVE error " + this.live.error); cx.notify(); return; }
      let svg = await readTextFile(tmp);
      svg = svg.replace(/@font-face\{[^}]*\}/g, "")
        .replace(/font-family:d2-\d+-font-regular/g, 'font-family:"Arial"')
        .replace(/font-family:d2-\d+-font-bold/g, 'font-family:"Arial";font-weight:bold')
        .replace(/font-family:d2-\d+-font-semibold/g, 'font-family:"Arial";font-weight:600')
        .replace(/font-family:d2-\d+-font-italic/g, 'font-family:"Arial";font-style:italic');
      const name = "live-" + n + ".svg";
      await writeTextFile(appHome() + "/data/" + NAME + "/proj/r/" + name, svg, null);
      const vb = /<svg xmlns[^>]*viewBox="0 0 (\d+) (\d+)"/.exec(svg);
      this.live.error = null;
      this.live.path = "data/" + NAME + "/proj/r/" + name;
      this.live.w = +vb[1]; this.live.h = +vb[2];
      this.live.ms = { d2: t1 - t0, total: Date.now() - t0 };
      log("LIVE n=" + n + " why=" + why + " at_ms=" + Date.now() + " d2_ms=" + (t1 - t0) + " total_ms=" + (Date.now() - t0) + " counter=" + this.counter);
      cx.notify();
    };
    cx.spawn(async (cx) => {
      await renderOnce(cx, "start");
      for (;;) { await watchFolder(dir); await cx.sleep(150); await renderOnce(cx, "watch"); }
    });
  }

  renderLive(t) {
    const L = this.live;
    if (!L?.path) return div().p(10).child(L?.error ?? "rendering…");
    const W = Math.min(1300, L.w), H = Math.round(W * L.h / L.w);
    return v_flex().p(10).gap(6)
      .child(div().child("live #" + L.n + " · " + JSON.stringify(L.ms) + " · counter " + this.counter + (L.error ? " · ERROR " + L.error : "")))
      .child(div().w(W).h(H).child(image(L.path).w(W).h(H)));
  }

  renderGallery(t) {
    const g = this.gallery;
    if (!g) return div().p(10).child("no manifest");
    const cols = g.cols ?? 2, W = g.width ?? 520;
    const rows = [];
    for (let i = 0; i < g.items.length; i += cols) rows.push(g.items.slice(i, i + cols));
    return v_flex().id("gallery").size_full().p(10).gap(8).overflow_y_scrollbar()
      .child(div().text_color(t.foreground).child(g.title ?? ""))
      .children(rows.map((row, ri) => h_flex().gap(10).children(row.map((it, ci) => {
        const h = Math.round(W * it.h / it.w);
        return v_flex().gap(3).child(div().text_color(t.muted).text_size(12).child(it.label))
          .child(div().w(W).h(h).border(1).border_color(t.border).child(image(it.path).w(W).h(h)));
      }))));
  }

  renderHits(t) {
    const s = this.hitsSpec;
    if (!s) return div().p(10).child("no hits");
    const W = s.width, k = W / s.vb.w, H = s.vb.h * k;
    const boxes = s.boxes.map((b, i) => div().id("hit-" + i).absolute()
      .left((b.x - s.vb.x) * k).top((b.y - s.vb.y) * k).w(Math.max(2, b.w * k)).h(Math.max(2, b.h * k))
      .border(this.selected === b.id ? 3 : 1)
      .border_color(this.selected === b.id ? "#f38ba8" : (b.kind === "shape" ? "#89b4fa" : b.kind === "lifeline" ? "#6c7086" : "#fab387"))
      .on_click((_e, cx) => { this.selected = this.selected === b.id ? null : b.id; log("CLICK hit=" + b.id); cx.notify(); }));
    return v_flex().p(10).gap(6)
      .child(div().child(s.title + " · boxes " + s.boxes.length + " · scale " + k.toFixed(3) + " · blue=shape orange=connection/message grey=lifeline red=selected"))
      .child(div().relative().w(W).h(H).child(image(s.path).w(W).h(H)).children(boxes));
  }

  renderInfo(t) {
    const me = panes().filter(p => p.mod === NAME);
    const tabAgents = this.openedFrom ? agents().filter(a => a.tab === this.openedFrom.tab) : [];
    const lines = [
      "props(): " + JSON.stringify(this.p),
      "focused() at init: " + JSON.stringify(this.openedFrom),
      "focused() now: " + JSON.stringify(focused()),
      "my mod panes: " + JSON.stringify(me.map(p => ({ pane: p.pane, tab: p.tab, focused: p.focused }))),
      "agents in origin tab: " + JSON.stringify(tabAgents.map(a => ({ address: a.address, app: a.app, status: a.status }))),
      "timings: " + JSON.stringify(this.timings),
    ];
    return v_flex().p(12).gap(6).children(lines.map(l => div().child(l)));
  }

  renderImages(t) {
    const A = "/Users/jordy/projects/herdr-architect/spike/samples/proxy-arch.svg";
    const cell = (label, path, w) => v_flex().gap(4).child(div().text_color(t.muted).child(label))
      .child(div().w(w).h(w * 520 / 840).border(1).border_color(t.border).child(image(path).w(w).h(w * 520 / 840)));
    return v_flex().p(10).gap(10).child(h_flex().gap(10)
      .child(cell("A svg rel mods/ (embedded @font-face)", "mods/" + NAME + "/assets/proxy-arch.svg", 380))
      .child(cell("B png from rsvg -z 2, rel mods/", "mods/" + NAME + "/assets/proxy-arch.png", 380)))
      .child(h_flex().gap(10)
      .child(cell("C svg absolute path outside home", A, 380))
      .child(cell("D svg via ../../projects relative", "../../projects/herdr-architect/spike/samples/proxy-arch-nofont.svg", 380)));
  }

  renderRefresh(t) {
    const v = this.version;
    const cell = (label, path) => v_flex().gap(4).child(div().text_color(t.muted).child(label + " → " + path))
      .child(div().w(300).h(120).border(1).border_color(t.border).child(image(path).w(300).h(120)));
    return v_flex().p(10).gap(8)
      .child(div().child("in-memory counter " + this.counter + ", version " + v + " (regen via command)"))
      .child(h_flex().gap(10).child(cell("1 fixed data/", "data/" + NAME + "/live.png")).child(cell("2 hashed data/", "data/" + NAME + "/live-" + v + ".png")))
      .child(h_flex().gap(10).child(cell("3 fixed mods/ (real folder)", "mods/" + NAME + "/gen/live.png")).child(cell("4 fixed absolute", SPIKE + "/tmp/live.png")))
      .child(h_flex().gap(10).child(cell("5 hashed via symlink data/→repo", "data/" + NAME + "/proj/live-" + v + ".png")));
  }

  renderClick(t) {
    const parsed = this.parsed;
    if (!parsed?.viewBox) return div().p(10).child("parsing…");
    const W = Math.min(800, (this.size?.width ?? 800) - 20);
    const scale = W / parsed.viewBox.w;
    const H = parsed.viewBox.h * scale;
    const regions = parsed.boxes.map(b => {
      const sel = this.selected === b.id, hov = this.hovered === b.id;
      return div().id("node-" + b.id).absolute()
        .left((b.x - parsed.viewBox.x) * scale).top((b.y - parsed.viewBox.y) * scale)
        .w(b.w * scale).h(b.h * scale).rounded(6)
        .when(this.showBoxes || sel || hov, el => el.border(sel ? 3 : 1).border_color(sel ? t.blocked : hov ? t.accent : "#ffffff55"))
        .when(sel, el => el.bg("#ff5f5f22"))
        .on_hover((h, cx) => { this.hovered = h ? b.id : (this.hovered === b.id ? null : this.hovered); cx.notify(); })
        .on_click((_e, cx) => { this.selected = this.selected === b.id ? null : b.id; log("CLICK node=" + b.id); cx.stop_propagation(); cx.notify(); });
    });
    return v_flex().p(10).gap(6)
      .child(div().child("selected: " + (this.selected ?? "none") + " · scale " + scale.toFixed(3) + " · boxes " + parsed.boxes.length))
      .child(div().relative().w(W).h(H).child(image("mods/" + NAME + "/assets/proxy-arch.png").w(W).h(H)).children(regions));
  }

  renderText(t) {
    const sel = this.lastSelection;
    let md = TextView.markdown("plan", PLAN).selectable(true)
      .on_selection_change((s, cx) => {
        this.lastSelection = s;
        log("SELECTION " + JSON.stringify(s) + (s?.range ? " slice=" + JSON.stringify(PLAN.slice(s.range.start, s.range.end)) : ""));
        if (s?.position) openOverlay({ mod: NAME, kind: "popup", at: s.position, width: 420, height: 220, props: { kind: "comment", quote: s.text } });
        cx.notify();
      });
    const i = PLAN.indexOf("worker");
    md = md.highlight_range(i, i + 6, "#f0b42955");
    return h_flex().size_full().gap(10).p(10)
      .child(div().flex_1().h_full().overflow_y_scrollbar().child(md))
      .child(v_flex().w(260).gap(6).text_color(t.muted).child("last selection:").child(JSON.stringify(sel)));
  }

  renderComment(t) {
    return v_flex().size_full().p(12).gap(8).bg(t.popover).text_color(t.foreground)
      .child(div().text_color(t.muted).truncate().child("Comment on: " + (this.p.quote ?? "")))
      .child(Textarea.new(this.area).h(110).w_full().border(1).border_color(t.input).rounded(4).p(4))
      .child(h_flex().gap(8)
        .child(div().id("send").px(10).py(4).rounded(4).bg(t.solid).text_color(t.solid_foreground).cursor_pointer()
          .on_click((_e, cx) => { log("COMMENT send " + JSON.stringify(this.area.value())); closeOverlay(props().overlay); }).child("Send"))
        .child(div().id("cancel").px(10).py(4).cursor_pointer().on_click(() => closeOverlay(props().overlay)).child("Cancel")));
  }

  renderZoom(t) {
    const z = this.zoom;
    const W = 1680 * z.s, H = 1040 * z.s;
    return v_flex().size_full().p(10).gap(6)
      .child(div().child((this.zoomSvg ? "SVG " : "PNG@2x ") + "scale " + z.s.toFixed(2) + " offset " + Math.round(z.x) + "," + Math.round(z.y) + " (wheel pans, pinch or ctrl+wheel zooms)"))
      .child(div().id("viewport").flex_1().w_full().relative().overflow_hidden().border(1).border_color(t.border)
        .on_scroll_wheel((e, cx) => {
          if (e.modifiers?.control || e.modifiers?.platform) {
            const f = 1 - e.delta.y / 300;
            this.zoomAt(f, e.local_position);
          } else { z.x += e.delta.x; z.y += e.delta.y; }
          cx.notify();
        })
        .on_pinch((e, cx) => { this.zoomAt(1 + e.delta, e.local_position); cx.notify(); })
        .child(image("mods/" + NAME + "/assets/proxy-arch." + (this.zoomSvg ? "svg" : "png")).absolute().left(z.x).top(z.y).w(W).h(H)));
  }

  zoomAt(f, at) {
    const z = this.zoom, ns = Math.max(0.1, Math.min(8, z.s * f)), k = ns / z.s;
    const px = at?.x ?? 0, py = at?.y ?? 0;
    z.x = px - (px - z.x) * k; z.y = py - (py - z.y) * k; z.s = ns;
  }
}

// reload probe 1
