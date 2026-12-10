// The proofing desk: documents come in, are read one at a time, and each opens as its original beside
// the text read from it. Documents live only in this tab's memory: nothing is stored or sent.
import { IMAGE_TYPES, kindOf, sizeLabel } from "./files.js";
import { isDoubtful } from "./layout.js";
import { readFile, rereadPage } from "./reader.js";
import { baseName, copyText, documentText, saveFile, toCSV } from "./export.js";

let nextId = 1;

// What a read produced never changes. Freezing it keeps Alpine from wrapping every word in a proxy.
function freezeLayout(page) {
  const freeze = (x) => {
    if (x && typeof x === "object" && !Object.isFrozen(x)) {
      Object.freeze(x);
      Object.values(x).forEach(freeze);
    }
    return x;
  };
  ["words", "rows", "breaks", "table", "stats"].forEach((k) => freeze(page[k]));
  return page;
}

export function registerDesk(Alpine) {
  const t = (key, vars) => Alpine.store("i18n").t(key, vars);
  const lang = () => Alpine.store("i18n").lang;
  const num = (n) => Number(n).toLocaleString(lang());

  function errorText(err) {
    const name = err?.name || "";
    if (name === "PasswordException") return t("err.pdf_password");
    if (name === "InvalidPDFException") return t("err.pdf_bad");
    if (name === "InvalidStateError" || name === "EncodingError" || /decode/i.test(err?.message || "")) return t("err.image");
    return t("err.generic");
  }

  // Pasted screenshots all arrive as "image.png"; a time stamp tells them apart in the tray.
  function pastedName(i, type) {
    const stamp = new Date().toLocaleTimeString(lang(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }).replace(/:/g, ".");
    const ext = (type.split("/")[1] || "png").replace("jpeg", "jpg");
    return `${t("paste.name")} ${stamp}${i ? `-${i + 1}` : ""}.${ext}`;
  }

  Alpine.data("desk", () => ({
    docs: [],
    selectedId: null,
    pageIndex: 0,
    view: "text",           // text | table
    marks: true,            // mark doubtful words
    editing: false,
    draft: "",
    dragging: false,
    dragDepth: 0,
    note: null,             // { kind, text } about files that could not be added
    copied: false,
    menuOpen: false,
    announcement: "",
    running: false,
    hotWord: null,
    accept: [...IMAGE_TYPES, "application/pdf", ".pdf", ".heic", ".heif"].join(","),

    init() {
      // The documents exist only here, so leaving the page asks first.
      window.addEventListener("beforeunload", (e) => {
        if (this.docs.length) { e.preventDefault(); e.returnValue = ""; }
      });
    },

    get selected() { return this.docs.find((d) => d.id === this.selectedId) || null; },
    get page() { return this.selected?.pages[this.pageIndex] || null; },
    get hasScores() { return !!this.page && this.page.stats.doubtful !== null; },

    // ---- intake: picker, drag and drop anywhere on the page, paste
    pick() {
      this.$refs.picker.value = "";
      this.$refs.picker.click();
    },
    onPick(e) { this.add(e.target.files); },
    onPlateClick(e) { if (!e.target.closest("button, a")) this.pick(); },
    hasFiles(e) { return [...(e.dataTransfer?.types || [])].includes("Files"); },
    onDragEnter(e) { if (this.hasFiles(e)) { this.dragDepth++; this.dragging = true; } },
    onDragOver(e) {
      if (!this.hasFiles(e)) return;
      e.dataTransfer.dropEffect = "copy";
      this.dragging = true;
    },
    onDragLeave(e) {
      if (this.hasFiles(e) && --this.dragDepth <= 0) { this.dragDepth = 0; this.dragging = false; }
    },
    onDrop(e) {
      this.dragDepth = 0;
      this.dragging = false;
      if (e.dataTransfer?.files?.length) this.add(e.dataTransfer.files);
    },
    onPaste(e) {
      if (e.target.closest?.("textarea, input")) return;   // pasting into the editor is just text
      const files = [...(e.clipboardData?.files || [])];
      if (!files.length) return;
      e.preventDefault();
      this.add(files.map((f, i) => (f.name && f.name !== "image.png" ? f : new File([f], pastedName(i, f.type), { type: f.type }))));
    },

    add(fileList) {
      const rejected = [];
      let first = null;
      for (const file of fileList) {
        const kind = kindOf(file);
        if (kind !== "image" && kind !== "pdf") { rejected.push(t(kind === "heic" ? "reject.heic" : "reject.other", { name: file.name })); continue; }
        this.docs.push({
          id: nextId++, file, name: file.name, kind, size: file.size,
          status: "queued", pages: [], pageCount: 0, progress: null, error: "", engine: null, reread: null, removed: false,
        });
        first ??= this.docs[this.docs.length - 1].id;
      }
      this.note = rejected.length ? { kind: "error", text: rejected.join(" ") } : null;
      if (first) this.select(first);
      this.run();
    },

    // ---- reading: one document at a time, in the order they came in
    async run() {
      if (this.running) return;
      this.running = true;
      try {
        for (let doc = this.nextQueued(); doc; doc = this.nextQueued()) await this.read(doc);
      } finally {
        this.running = false;
      }
    },
    nextQueued() { return this.docs.find((d) => d.status === "queued"); },

    async read(doc) {
      const engine = doc.reread || Alpine.store("engine").choice;
      doc.status = "reading";
      doc.error = "";
      doc.progress = null;
      try {
        if (doc.reread) {
          for (let i = 0; i < doc.pages.length && !doc.removed; i++) {
            doc.pages[i] = freezeLayout(await rereadPage(doc.pages[i], engine, (p) => { doc.progress = p; }));
          }
        } else {
          await readFile(doc.file, engine, {
            pages: (n) => { doc.pageCount = n; },
            page: (p) => { if (doc.removed) URL.revokeObjectURL(p.url); else doc.pages.push(freezeLayout(p)); },
            progress: (p) => { doc.progress = p; },
            cancelled: () => doc.removed,
          });
        }
        if (doc.removed) return;
        doc.engine = engine;
        doc.status = "ready";
        this.say(t("live.ready", { name: doc.name }));
      } catch (err) {
        console.error(err);
        if (doc.removed) return;
        doc.status = "failed";
        doc.error = errorText(err);
        this.say(t("live.failed", { name: doc.name }));
      } finally {
        doc.reread = null;
        doc.progress = null;
      }
    },

    reread(engine) {
      const doc = this.selected;
      this.closeMenu(false);
      if (this.editing) this.cancelEdit();
      doc.reread = engine;
      doc.status = "queued";
      this.run();
    },
    retry(id) {
      const doc = this.docs.find((d) => d.id === id);
      doc.pages.forEach((p) => URL.revokeObjectURL(p.url));
      doc.pages = [];
      doc.pageCount = 0;
      doc.status = "queued";
      this.pageIndex = 0;
      this.run();
    },
    canReread(engine) {
      const doc = this.selected;
      if (!doc || doc.status !== "ready" || !doc.pages.length) return false;
      if (engine === "enhanced" && !Alpine.store("engine").usable) return false;
      return doc.pages.some((p) => p.source !== engine);
    },

    remove(id) {
      const i = this.docs.findIndex((d) => d.id === id);
      if (i < 0) return;
      const doc = this.docs[i];
      doc.removed = true;
      doc.pages.forEach((p) => URL.revokeObjectURL(p.url));
      this.docs.splice(i, 1);
      this.menuOpen = false;
      if (this.selectedId === id) {
        this.editing = false;
        this.selectedId = null;
        const next = this.docs[i] || this.docs[i - 1];
        if (next) this.select(next.id);
      }
      this.say(t("live.removed", { name: doc.name }));
    },
    clearAll() {
      if (!window.confirm(t("tray.clear.confirm", { n: this.docs.length }))) return;
      [...this.docs].forEach((d) => this.remove(d.id));
      this.note = null;
      this.$nextTick(() => document.querySelector(".drop .plate-btn")?.focus());
    },

    select(id) {
      if (this.editing) this.saveEdit();
      this.selectedId = id;
      this.pageIndex = 0;
      this.view = "text";
      this.menuOpen = false;
      this.copied = false;
      this.hotWord = null;
    },
    goPage(step) {
      if (this.editing) this.saveEdit();
      this.pageIndex = Math.max(0, Math.min(this.selected.pages.length - 1, this.pageIndex + step));
      this.hotWord = null;
    },
    onViewKey(e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        this.view = this.view === "text" ? "table" : "text";
        this.$nextTick(() => document.getElementById("rtab-" + this.view)?.focus());
      }
    },

    // ---- word links between the scan and the text: point at one, both light up; click to bring the other into view
    onHover(e) {
      const el = e && e.target.closest?.("[data-w]");
      const w = el ? el.dataset.w : null;
      if (w === this.hotWord) return;
      this.$root.querySelectorAll(".is-hot").forEach((n) => n.classList.remove("is-hot"));
      this.hotWord = w;
      if (w !== null) this.$root.querySelectorAll(`[data-w="${w}"]`).forEach((n) => n.classList.add("is-hot"));
    },
    onPoint(e) {
      const el = e.target.closest?.("[data-w]");
      if (!el) return;
      const other = el.classList.contains("box") ? `.w[data-w="${el.dataset.w}"]` : `.box[data-w="${el.dataset.w}"]`;
      const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.$root.querySelector(other)?.scrollIntoView({ block: "center", inline: "nearest", behavior: smooth ? "smooth" : "auto" });
    },
    doubtful(w) { return isDoubtful(w); },
    boxStyle(w) {
      const p = this.page;
      const pct = (v, of) => `${((v / of) * 100).toFixed(3)}%`;
      return `left:${pct(w.bbox.x0, p.width)};top:${pct(w.bbox.y0, p.height)};width:${pct(w.bbox.x1 - w.bbox.x0, p.width)};height:${pct(w.bbox.y1 - w.bbox.y0, p.height)}`;
    },
    wordTitle(w) {
      return typeof w.confidence === "number" ? t("proof.word", { text: w.text, confidence: Math.round(w.confidence) }) : null;
    },
    gapBefore(r) { return !!this.page.breaks[r]; },

    // Rows inside the page's table line up on its columns in the text view too; amounts sit right.
    tableCols(r) {
      const t = this.page.table;
      return t && r >= t.from && r <= t.to ? t.cols[r - t.from] : null;
    },
    lnStyle(r) {
      if (!this.tableCols(r)) return null;
      return "grid-template-columns:" + this.page.table.numeric.map((n) => (n ? "fit-content(40%)" : "minmax(0,1fr)")).join(" ");
    },
    cellStyle(r, c) {
      const at = this.tableCols(r);
      if (!at) return null;
      // A lone line in the first column (wrapped text, a heading) keeps the full width.
      return at.length === 1 && at[0] === 0 ? "grid-column:1/-1" : `grid-column:${at[c] + 1}`;
    },
    cellNum(r, c) {
      const at = this.tableCols(r);
      return !!at && this.page.table.numeric[at[c]];
    },

    // ---- editing: the user's corrections replace the read text for copy and download
    startEdit() {
      this.draft = this.page.edited ?? this.page.text;
      this.editing = true;
      this.$nextTick(() => this.$refs.editor?.focus());
    },
    saveEdit() {
      const p = this.page;
      if (p) p.edited = this.draft === p.text ? null : this.draft;
      this.editing = false;
    },
    cancelEdit() { this.editing = false; },
    undoEdits() { this.page.edited = null; },

    // ---- out: copy and download
    textOf(doc) {
      return documentText(doc.pages.map((p) => ({ n: p.n, text: p.edited ?? p.text })), (n) => t("page.heading", { n }));
    },
    async copy() {
      if (this.editing) this.saveEdit();
      const ok = await copyText(this.textOf(this.selected));
      this.copied = ok;
      this.say(ok ? t("proof.copied") : t("proof.copy_failed"));
      clearTimeout(this._copyTimer);
      this._copyTimer = setTimeout(() => { this.copied = false; }, 2000);
    },
    downloadText() {
      if (this.editing) this.saveEdit();
      saveFile(`${baseName(this.selected.name)}.txt`, this.textOf(this.selected), "text/plain;charset=utf-8");
    },
    downloadTable() {
      const doc = this.selected;
      const suffix = doc.pages.length > 1 ? `-${t("page.short")}${this.page.n}` : "";
      saveFile(`${baseName(doc.name)}${suffix}.csv`, toCSV(this.page.table.rows), "text/csv;charset=utf-8");
    },

    // ---- the document menu
    toggleMenu() {
      this.menuOpen = !this.menuOpen;
      if (this.menuOpen) this.$nextTick(() => this.menuItems()[0]?.focus());
    },
    closeMenu(focusButton) {
      if (!this.menuOpen) return;
      this.menuOpen = false;
      if (focusButton) this.$refs.menuBtn?.focus();
    },
    menuItems() {
      return [...(this.$refs.menu?.querySelectorAll('[role="menuitem"]') || [])].filter((b) => b.offsetParent !== null);
    },
    onMenuKey(e) {
      const items = this.menuItems();
      const at = items.indexOf(document.activeElement);
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
      if (e.key === "Tab") { this.closeMenu(false); return; }
      if (to === undefined) return;
      e.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    },

    // ---- words for the screen
    pillOf(d) { return { queued: "queued", reading: "processing", ready: "ready", failed: "failed" }[d.status]; },
    pagesText(n) { return n === 1 ? t("doc.page1") : t("doc.pages", { n: num(n) }); },
    slipMeta(d) {
      if (d.status === "reading" && d.progress && (d.pageCount || d.pages.length) > 1) {
        return t("proof.page", { n: num(d.progress.page), count: num(d.pageCount || d.pages.length) });
      }
      const parts = [sizeLabel(d.size, lang())];
      if (d.pageCount) parts.push(this.pagesText(d.pageCount));
      return parts.join(" · ");
    },
    docMeta(d) {
      const parts = [d.kind === "pdf" ? "PDF" : t("doc.image"), sizeLabel(d.size, lang())];
      if (d.pageCount) parts.push(this.pagesText(d.pageCount));
      if (d.status === "ready") {
        const sources = new Set(d.pages.map((p) => p.source));
        parts.push([...sources].map((s) => t("doc.source." + s)).join(", "));
      }
      return parts.join(" · ");
    },
    stageText(d) {
      if (d.status === "queued") return t("progress.waiting");
      const p = d.progress;
      const count = d.pageCount || d.pages.length || 1;
      const many = count > 1;
      const vars = { page: num(p?.page || 1), count: num(count) };
      if (!p || p.stage === "opening") return many ? t("progress.opening", vars) : t("progress.opening1");
      if (p.stage === "turning") return many ? t("progress.turning", vars) : t("progress.turning1");
      if (p.stage === "preparing") return t((d.reread || Alpine.store("engine").choice) === "enhanced" ? "progress.preparing.enhanced" : "progress.preparing");
      return many ? t("progress.reading", vars) : t("progress.reading1");
    },
    pct(d) {
      const p = d.progress;
      if (d.status !== "reading" || !p || p.stage !== "reading" || p.progress === null || p.progress === undefined) return null;
      const count = d.pageCount || d.pages.length || 1;
      return Math.round((((p.page || 1) - 1 + p.progress) / count) * 100);
    },
    pctText(d) {
      const v = this.pct(d);
      return v === null ? "" : `${v}%`;
    },
    statsText(page) {
      if (page.source === "pdf") return t("proof.stats.pdf");
      const s = page.stats;
      if (s.doubtful === null) return t("proof.stats.enh", { words: num(s.words) });
      const head = t("proof.stats.std", { words: num(s.words), confidence: s.confidence });
      return `${head} · ${s.doubtful ? t("proof.stats.doubt", { n: num(s.doubtful) }) : t("proof.stats.nodoubt")}`;
    },

    say(text) {
      this.announcement = "";
      this.$nextTick(() => { this.announcement = text; });
    },
  }));
}
