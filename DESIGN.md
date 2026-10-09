---
name: DocSnap
description: In-browser OCR for receipts, IDs, screenshots and PDFs, laid out as a proofreader's desk (Meja Semakan) with the original beside its reading.
colors:
  paper: "#f4f5f7"
  sheet: "#ffffff"
  rule: "#d3d8e2"
  rule-strong: "#aeb7c8"
  ink: "#111a2e"
  ink-2: "#4a5670"
  masthead: "#12306b"
  on-masthead: "#ffffff"
  on-masthead-2: "#c3cfeb"
  action: "#12306b"
  on-action: "#ffffff"
  action-hover: "#1b3f86"
  on-air: "#c81e24"
  on-air-soft: "#fbe6e6"
  next: "#8a5a00"
  next-fill: "#f2b632"
  processing: "#12306b"
  processing-soft: "#dfe6f5"
  focus: "#f2b632"
  selection: "#c9d6f2"
  hit: "#fff1c2"
  scan-ground: "#ffffff"
  paper-dark: "#0b1730"
  sheet-dark: "#11203f"
  rule-dark: "#2a3d68"
  rule-strong-dark: "#3d5590"
  ink-dark: "#eef2fb"
  ink-2-dark: "#a9b6d3"
  masthead-dark: "#060f24"
  on-masthead-2-dark: "#a9b6d3"
  action-dark: "#c9d6f2"
  on-action-dark: "#0b1730"
  action-hover-dark: "#dbe4f7"
  on-air-dark: "#ff5a5c"
  on-air-soft-dark: "#3a1426"
  next-dark: "#f2b632"
  processing-dark: "#79a7ff"
  processing-soft-dark: "#18305e"
  selection-dark: "#2a4a8a"
  hit-dark: "#4a3c0e"
typography:
  display:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "clamp(1.875rem, 4.5vw, 2.75rem)"
    fontWeight: 700
    lineHeight: 1.15
  title:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.15
  heading:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.15
  sheet-title:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.02em"
  reading:
    fontFamily: "Barlow, Segoe UI, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.65
  body:
    fontFamily: "Barlow, Segoe UI, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "Barlow, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.02em"
  label-small:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.02em"
  status:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.03em"
  meta:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.2
rounded:
  slot: "3px"
  control: "6px"
  panel: "8px"
spacing:
  sp-1: "4px"
  sp-2: "8px"
  sp-3: "12px"
  sp-4: "16px"
  sp-5: "24px"
  sp-6: "32px"
  sp-7: "48px"
  sp-8: "64px"
  target: "44px"
  masthead-h: "64px"
  page-max: "1200px"
  desk-max: "1680px"
  measure: "72ch"
components:
  masthead:
    backgroundColor: "{colors.masthead}"
    textColor: "{colors.on-masthead}"
    height: "{spacing.masthead-h}"
    padding: "0 24px"
  masthead-icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.on-masthead}"
    rounded: "{rounded.control}"
    size: "{spacing.target}"
  language-toggle-pressed:
    backgroundColor: "{colors.on-masthead}"
    textColor: "{colors.masthead}"
    typography: "{typography.label-small}"
    height: "{spacing.target}"
  drop-plate:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.display}"
    rounded: "{rounded.slot}"
    padding: "48px"
  plate-inverse-button:
    backgroundColor: "{colors.on-action}"
    textColor: "{colors.action}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "{spacing.target}"
    padding: "0 24px"
  plate-button:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    height: "{spacing.target}"
    padding: "0 24px"
  plate-button-hover:
    backgroundColor: "{colors.action-hover}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.label-small}"
    rounded: "{rounded.control}"
    height: "{spacing.target}"
    padding: "0 16px"
  button-outline-hover:
    backgroundColor: "{colors.paper}"
  status-queued:
    backgroundColor: "transparent"
    textColor: "{colors.next}"
    typography: "{typography.status}"
    rounded: "{rounded.slot}"
    height: "28px"
    padding: "0 8px"
  status-reading:
    backgroundColor: "{colors.processing}"
    textColor: "{colors.paper}"
    typography: "{typography.status}"
    rounded: "{rounded.slot}"
    height: "28px"
    padding: "0 8px"
  status-ready:
    backgroundColor: "{colors.processing-soft}"
    textColor: "{colors.ink}"
    typography: "{typography.status}"
    rounded: "{rounded.slot}"
    height: "28px"
    padding: "0 8px"
  status-failed:
    backgroundColor: "{colors.on-air-soft}"
    textColor: "{colors.on-air}"
    typography: "{typography.status}"
    rounded: "{rounded.slot}"
    height: "28px"
    padding: "0 8px"
  tray:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.slot}"
    width: "19rem"
  slip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    height: "72px"
    padding: "12px 12px 12px 16px"
  slip-open:
    backgroundColor: "{colors.selection}"
  sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.slot}"
  sheet-bar:
    backgroundColor: "{colors.sheet}"
    typography: "{typography.sheet-title}"
    height: "56px"
  scan-page:
    backgroundColor: "{colors.scan-ground}"
  reading-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    height: "56px"
    padding: "0 12px"
  reading-tab-selected:
    textColor: "{colors.ink}"
  word-doubtful:
    backgroundColor: "{colors.hit}"
    textColor: "{colors.ink}"
  word-linked:
    backgroundColor: "{colors.selection}"
    textColor: "{colors.ink}"
  choice-tile:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  failure-band:
    backgroundColor: "{colors.on-air-soft}"
    textColor: "{colors.on-air}"
    rounded: "{rounded.slot}"
    padding: "12px 16px"
  progress-bar:
    backgroundColor: "{colors.processing-soft}"
    rounded: "{rounded.slot}"
    height: "10px"
  settings-modal:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    width: "880px"
    padding: "24px"
---

# Design System: DocSnap

## Overview

**Creative North Star: "Meja Semakan" (the proofing desk)**

DocSnap is a proofreader's desk. A document arrives as a slip in the tray, and opening it lays two sheets of equal standing side by side: the **Original**, the page as photographed or scanned with every word the reader found boxed over it, and the **Reading**, the same words set as clean text. Proofing means looking from one to the other. Point at a word on either sheet and it lights up on both. Words the reader doubts carry an amber proof mark, as an editor's pencil would leave on a galley. The desk sits under a navy masthead on a cool paper ground, and the sheets are white and square-cut, divided by hairlines.

The system is in Operate mode. The job is short and repeated: drop, check, copy. So the world shows in precise, working details rather than decoration: the word boxes laid exactly over the scan, the amber doubt marks, the linked-word highlight crossing both sheets, receipts kept in rows and columns, and status shown by form as well as colour. Every control is at least 44px. The reading holds an 18px face at a 1.65 line height. Light and dark themes follow the OS, and the masthead toggle overrides the choice. In dark mode the desk goes navy, but the page images keep a white ground: a scan is paper, so it is never inverted.

Provenance: the UI ships no rasters. Everything is drawn in CSS and inline SVG. Icons are Lucide (lucide-static, ISC licence), vendored as SVG in `static/icons/` with `LICENSE.txt`; the favicon is the scan-text glyph on a navy tile. Barlow and Barlow Semi Condensed are self-hosted woff2 files in `static/fonts/` under the SIL OFL (`OFL.txt`). Alpine.js, Tesseract.js, PDF.js and Transformers.js are vendored in `static/vendor/`. Nothing loads from a CDN, except the opt-in Enhanced model download, which the Engine settings name.

**Key Characteristics:**
- A navy masthead over a cool paper ground, with white sheets as the work surfaces.
- Two equal sheets, the Original and the Reading, side by side, never one shrunk into a preview.
- Amber proof marks for doubtful words, navy-blue linking for the word in hand.
- Barlow Semi Condensed for labels, counts and headings; Barlow for anything read.
- One reversed plate per screen for the single next action.
- Red only for failure and destructive actions.
- Status shown by form as well as colour: outlined, striped, solid, red-outlined and struck.

## Colors

The palette is cool paper with navy structure, an amber for doubt and waiting, a blue for the linked word and for reading in progress, and one red that means failure. The light values are the defaults. The `-dark` keys hold the dark-theme overrides of the same roles, and `static/css/tokens.css` is the source of truth.

### Primary
- **Desk Navy** (`masthead`, `action`, `processing`): the masthead, the reversed plate (the drop plate, and Copy text on the desk), the reading stripes and the linked-word stroke. In dark mode they separate: the masthead becomes Night Navy (`masthead-dark`), the plate becomes Pale Plate Blue (`action-dark`) with navy text, and processing becomes Signal Blue (`processing-dark`).
- **Plate Hover Navy** (`action-hover`): the hover state of the solid plate button, and only that.

### Secondary
- **Proof Amber** (`next-fill`): the doubt mark (a 34% amber fill with a 1.5px amber ring on the word box, and a 2px amber underline under the word in the text), the outline of the Waiting pill, and the focus ring (`focus`). **Amber Text** (`next`) is the darker amber for the Waiting label in light mode, where `next-fill` falls short of text contrast.
- **Doubt Wash** (`hit`): the pale fill behind a doubtful word in the Reading.

### Tertiary
- **Failure Red** (`on-air`): the failed pill, the failure band, a failed slip's struck-through name, error notes, and the Remove action. Its tint (`on-air-soft`) fills the failed pill and the failure band.

### Neutral
- **Paper** (`paper`): the page ground, the area around the scan, and the hover fill for slips, tabs and quiet buttons.
- **Sheet** (`sheet`): work surfaces: the tray, both sheets, the progress card, the settings modal, menus.
- **Scan Ground** (`scan-ground`): white behind every page image, in both themes, so transparent screenshots and scans stay legible.
- **Hairline** (`rule`) and **Strong Hairline** (`rule-strong`): sheet outlines and dividers; `rule-strong` strokes controls at rest.
- **Ink** (`ink`) and **Ink Two** (`ink-2`): primary and secondary text. Secondary covers meta lines, stats, hints and unselected tabs.
- **Selection** (`selection`): text selection, the open slip, and the linked word's fill in the Reading.

### Named Rules
**The One Plate Rule.** Each screen has exactly one reversed plate (`action` fill with `on-action` text), carrying the single next action. On the empty screen that is the drop plate, whose own button is the inverse plate (Choose files). On the desk it is **Copy text** (**Copy all pages** for a multi-page document). Everything else is an outline, plain text, or a status pill. The full-page drop target shown while dragging files over the desk is a temporary overlay, not a second plate.

**The Proof Mark Rule.** Amber marks doubt, and doubt is never red. A word under 60% confidence gets the amber mark on both sheets at once. The marks can be switched off (Mark doubtful words), and they are hidden while the user's own edit replaces the text, because the words they pointed at no longer exist.

**The Linked Word Rule.** The word in hand is blue: a 20% `processing` fill with a 2px `processing` ring on the box, and a `selection` fill with a 2px `processing` underline in the text. Linking always lights both sheets together, and clicking a word scrolls the other sheet to it.

**The Red Means Failed Rule.** Red is for failure and destructive actions only. Failure always also carries an icon or a struck-through form, so the colour never carries the meaning alone.

**The Status-By-Form Rule.** Each status has its own form as well as its colour. Waiting is an amber outline, reading is drifting navy stripes, ready is a solid low-value fill, and failed is a red outline plus a struck-through red name on the slip. A new status needs a new form, not just a new hue.

## Typography

**Display Font:** Barlow Semi Condensed 600/700 (falling back to Arial Narrow and Segoe UI)
**Body Font:** Barlow 400/500/600 (falling back to Segoe UI and system-ui)

**Character:** a condensed grotesque for the desk's labels and figures, beside its own wider sibling for reading. One family at two widths reads as a single voice.

### Hierarchy
- **Display** (700, clamp 30px to 44px, line-height 1.15, balanced): only the drop-plate headline, "Drop a receipt, ID or document".
- **Title** (700, 30px): the open document's file name.
- **Heading** (700, 22px): the wordmark, the tray title (Documents 4), the settings title and section titles.
- **Sheet Title** (700, 17px, 0.02em): Original, and the Reading tabs (Text, Table).
- **Reading** (Barlow 400, 18px, line-height 1.65): the text read from a document, the editor and the edited text. Always Barlow, whatever face the document was printed in.
- **Body** (Barlow 400, 17px, line-height 1.55): UI copy, the Table view.
- **Small** (Barlow 400, 15px): meta lines, hints, notes, choice-tile descriptions.
- **Label** (700, 17px, 0.02em): plate buttons. **Label Small** (600, 15px): outline buttons, the language toggle, the pager, the marks toggle, stats.
- **Status** (700, 14px, 0.03em, uppercase): status pills only.
- **Meta** (600, 14px): the slip meta line (81 KB · 1 page) and the tray privacy line.

### Named Rules
**The Slot Face Rule.** Labels, counts, headings and stats use Barlow Semi Condensed. Running text, and anything read from a document, never does. Amounts in the Table view are right-aligned in tabular figures; amounts in the Text view are right-aligned in their column.

**The 14px Floor Rule.** Nothing is smaller than 14px (`0.875rem`), anywhere.

**The No-Mono Rule.** The UI has no monospace. A receipt printed in Courier still reads in Barlow; its shape survives as rows and columns, not as a typeface.

## Layout

Spacing sits on a 4px base: 4, 8, 12, 16, 24, 32, 48 and 64px. A sticky 64px masthead tops every screen.

**Intake** (no documents): a single column up to 1200px holds the full-width drop plate (48px padding), then the privacy line with a lock icon, then the engine line ("Reading with the Standard engine. Change").

**The desk** (documents open): up to 1680px, a grid of the tray (19rem) and the open document. The tray is sticky under the masthead and scrolls its own list. The document has its head (file name, meta line, actions), an optional progress card or failure band, then the two sheets in equal columns. Both sheets are sticky and scroll inside themselves, so the original and the reading stay side by side while either is scrolled.

- Below 1180px the sheets stack, Original first, and scroll with the page; the scan is capped at 70vh.
- Below 900px the tray moves above the document, capped at 22rem.
- Below 720px the drop plate pads 24px and table columns in the Text view close to 0.75em gaps. Nothing ever scrolls sideways except the Table view's own grid.

**The Text view keeps the page's shape.** One line per row. Cells sit apart at the row's ends, and rows inside the detected table share one column grid: text columns flex, number columns fit their content and right-align. A blank line appears where the page has a gap well above its usual line spacing.

**The 44 Rule.** Anything clickable is at least 44px in its smaller dimension (`--target`): masthead controls, outline buttons, pager buttons, the marks toggle, menu items, choice tiles. Slips are 72px tall; sheet bars and reading tabs are 56px.

## Elevation & Depth

The system is flat. Resting surfaces get their depth from tone (sheet on paper) and 1px hairlines, never from shadow. Shadows exist only on layers that float, tokenised as `--shadow-pop` and `--shadow-modal`. Inset strokes (`box-shadow: inset`) mark the open slip and the selected choice tile; they are strokes, not elevation. The scan page carries a 1px `rule` ring so a white page holds its edge on paper.

### Shadow Vocabulary
- **Menu lift** (`--shadow-pop`: `0 2px 6px`, ink at 16% / black at 45% in dark): the document's More actions menu.
- **Dialog lift** (`--shadow-modal`: `0 4px 10px`, ink at 22% / black at 55% in dark): the settings modal, over a backdrop of 62% masthead navy.

### Named Rules
**The Hairline Rule.** Use a 1px rule in `rule` or `rule-strong` to separate slips, sheet bars, sections and table rows. If a resting surface seems to need a shadow, it needs a hairline.

## Shapes

Paper is square-cut, and only things you operate soften. The drop plate, tray, sheets, progress card, failure band, pills, progress bars and slip thumbnails use 3px (`rounded.slot`). Buttons, the pager, choice tiles and the editor use 6px (`rounded.control`). Floating panels (the menu and the settings modal) use 8px (`rounded.panel`). Word boxes and word highlights use 2px so they sit tight on the type.

Borders carry state. A 1px `rule-strong` stroke marks a quiet control at rest. A 2px ink stroke marks the open slip, the editor and a strong button. A 2px amber stroke marks Waiting. A 2px red stroke marks failure. A 3px dashed `on-action` outline marks a drop target while files are dragged over it.

## Components

### Buttons
- **Plate inverse** (on the drop plate): `on-action` fill with `action` text in Label type, 24px side padding, 0.88 opacity on hover, a double focus ring (2px plate colour, then 5px `on-action`).
- **Plate** (Copy text on the desk): `action` fill, `on-action` text, hover to `action-hover`. Once per screen.
- **Outline:** transparent with a 1px `rule-strong` stroke and ink text in Label Small, paper fill on hover, a 20px icon to the left. Download .txt, Download table (.csv), Add files, Edit text, the pager.
- **Text button:** an underlined label with no stroke, for quiet actions such as Clear all and Undo my edits.
- **Icon buttons:** 44px squares. On the masthead, a 1px `on-masthead-2` stroke and a 16% white wash on hover. On the desk, the More actions button uses `rule-strong` and paper on hover.

### Status pills
28px tall, 3px radius, uppercase Status type, a 16px icon. Waiting, Reading, Ready and Failed each take their own form (see The Status-By-Form Rule). They sit at the right of each slip.

### The tray and slips (signature)
The tray is a sheet with a head (Documents, the count in `ink-2`, and Add files), the list of slips, and a foot holding the privacy line (lock icon, "Nothing leaves this tab.") and Clear all. A slip is a 72px row: a 48px thumbnail of the first page cropped from the top, the file name (600 weight, one line, ellipsis), a Meta line (size and page count), and the status pill. The open slip fills with `selection` and gets a 2px inset ink stroke. A failed slip strikes its name through in red.

### The sheets (signature)
Two sheets of the same build: a 56px sheet bar over a scrolling body.
- **Original:** the bar holds "Original" and, for several pages, a pager (Page 1 of 2) with 44px previous and next buttons. The body is paper with the page image on `scan-ground`, and an absolutely positioned box for every word, in page percentages, so the boxes stay exact at any width. Boxes are invisible until marked doubtful or linked.
- **Reading:** the bar holds the Text and Table tabs (a 3px ink underline marks the selected tab), the Mark doubtful words checkbox (scored engines only) and Edit text. The body shows the Text view, the Table view, or the editor. A stats line closes the sheet: "58 words · 95% average confidence · none marked for checking", or a plain statement when the text came from the PDF or the engine doesn't score itself.
- **Editor:** a textarea in Reading type with a 2px ink stroke and Done / Cancel. Once saved, the edited text shows plainly with a note ("Edited by you…") and Undo my edits.
- **Table view:** a grid with a `rule-strong` top line and `rule` row lines; number columns are right-aligned in tabular figures and never wrap. When no table is found, a plain note explains when one appears.

### Progress and failure
- **Progress card:** a sheet above the sheets with the stage in plain words ("Reading page 1 of 2") and a percentage in `ink-2`, over a 10px bar. The bar's fill is navy stripes that drift at 900ms; when the amount is unknown, the full bar stripes at 55% opacity.
- **Failure band:** `on-air-soft` fill, a 2px red stroke, the reason in words ("Couldn't read this file: it is password-protected.") and a Try again button on a sheet fill.

### Inputs and choices
- **Choice tiles:** a native radio inside a full-tile label, a 1px `rule-strong` stroke, a 6px radius. Selected tiles get an ink stroke plus a 1px ink inset. A tile that can't be chosen (Enhanced without WebGPU) greys its name and says why beneath. Tiles may carry a Small slot-face tag line ("Florence-2 · 387 MB download, once · needs WebGPU").
- **Focus:** a 3px amber outline at 2px offset, plus a 2px ink ring so it holds on white, paper and navy. Choice tiles take the ring on the whole tile through `:has(input:focus-visible)`.

### Navigation
- **Masthead:** the DocSnap wordmark (Heading type) on the left. On the right: the BM/EN segmented toggle (the pressed side inverts to white with navy text), the theme toggle and the Settings gear, all 44px.
- **Settings modal:** a centred native dialog, 880px wide and at most 85vh, full-screen below 720px, over a 62% navy backdrop. A tab bar (General, Engine, About) is a `tablist` with arrow-key movement, scrolling sideways with faded edges if it ever overflows. Only the body scrolls. Sections are divided by hairlines, and every choice applies at once. `#settings` and `#settings/<tab>` deep-link; closing restores the earlier hash and returns focus to the gear.
- **Engine section:** the two engine tiles, then the Enhanced download state: a Download 387 MB outline button with the note naming Hugging Face and jsDelivr, a progress bar with "Downloading: 120 MB of 387 MB", a failure note, or "Downloaded and stored in this browser." with Remove download.

### Motion
Motion is quiet and functional. Hover and press changes take 140ms and UI movement 220ms, on `cubic-bezier(0.16, 1, 0.3, 1)`. The only continuous motion is the reading stripes (the progress bar at 900ms, the Reading pill at 1200ms), and only while work is really happening. Clicking a word scrolls the other sheet smoothly. Under `prefers-reduced-motion`, the stripes stop, transitions drop to nothing, and the scroll jumps.

## Do's and Don'ts

### Do:
- **Do** take every colour, size, space and duration from the custom properties in `static/css/tokens.css`, and define each new colour for both themes.
- **Do** keep the Original and the Reading equal: same sheet, same size, side by side, stacking only on narrow screens.
- **Do** mark doubt in amber on both sheets at once, and let the user switch the marks off.
- **Do** keep a page image on white (`--scan-ground`) in both themes.
- **Do** give each screen exactly one reversed plate.
- **Do** show status by form as well as colour, and give failure an icon or a struck-through form.
- **Do** separate surfaces with 1px hairlines and keep paper at a 3px radius.
- **Do** use vendored Lucide SVGs from `static/icons/` for every icon, at 16px to 24px (48px on the drop plate).
- **Do** keep every clickable target at least 44px and every text size at least 14px.
- **Do** put every string in both `static/i18n/en.json` and `ms.json`.

### Don't:
- **Don't** use red for doubt, emphasis or brand. Red means failed or destructive.
- **Don't** shrink the original into a thumbnail or hide it behind a toggle; checking against it is the point.
- **Don't** invert, tint or darken page images in dark mode.
- **Don't** set the reading in monospace, even for a Courier receipt.
- **Don't** add SaaS dashboard furniture: stat cards, hero metrics, upsell banners.
- **Don't** put eyebrow labels above headings, gradient text, or thick coloured side borders on callouts.
- **Don't** use emoji or Unicode glyphs as icons.
- **Don't** shadow resting surfaces. Shadows belong only to the menu and the modal.
- **Don't** load fonts, icons or scripts from a CDN. The Enhanced model download is the one named exception, and it is opt-in.
