// Which engine reads new documents, and the opt-in download of the Enhanced one.
// The choice is remembered; Enhanced only sticks while this browser can run it and has it downloaded.
import { sizeLabel } from "./files.js";
import { DOWNLOAD_BYTES, isDownloaded, load, remove, support } from "./engines/enhanced.js";

const KEY = "docsnap.engine";

export function createEngineStore() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }

  return {
    choice: "standard",
    support: "checking",    // checking | ok | no-webgpu | no-f16
    downloaded: false,
    state: "idle",          // idle | downloading | failed
    loaded: 0,
    total: DOWNLOAD_BYTES,
    error: "",

    async init() {
      this.support = await support();
      this.downloaded = this.support === "ok" && (await isDownloaded());
      if (saved === "enhanced" && this.usable) this.choice = "enhanced";
    },

    get usable() { return this.support === "ok" && this.downloaded; },
    get lang() { return window.Alpine.store("i18n").lang; },
    get sizeText() { return sizeLabel(DOWNLOAD_BYTES, this.lang); },
    get pct() { return Math.min(100, Math.round((this.loaded / this.total) * 100)); },
    get progressText() {
      return window.Alpine.store("i18n").t("set.engine.downloading", { loaded: sizeLabel(this.loaded, this.lang), total: sizeLabel(this.total, this.lang) });
    },

    use(choice) {
      if (choice === "enhanced" && !this.usable) return;
      this.choice = choice;
      try { localStorage.setItem(KEY, choice); } catch (e) { /* storage blocked: not remembered */ }
    },

    async download() {
      this.state = "downloading";
      this.loaded = 0;
      this.error = "";
      try {
        await load(({ loaded, total }) => { this.loaded = loaded; this.total = total; });
        this.downloaded = true;
        this.state = "idle";
        this.use("enhanced");
      } catch (err) {
        console.error(err);
        this.state = "failed";
        this.error = err?.message || String(err);
      }
    },

    async remove() {
      await remove();
      this.downloaded = false;
      if (this.choice === "enhanced") this.use("standard");
    },
  };
}
