# Changelog

What changed in each version of DocSnap, newest first. The version you have is shown in
**Settings (gear icon) → About**.

## 0.1.0

The first version.

- Read the text in photos of receipts, scanned IDs, screenshots and PDFs, in English and Malay.
  Drop files onto the page, choose them, or paste a screenshot with Ctrl+V.
- Everything happens in the browser tab. Files are never uploaded, and closing the tab clears them.
- See the original beside what was read. Point at a word on either side to find it on the other,
  and turn on marks for the words the reader was unsure of.
- PDFs that already contain text are read straight from the file, with no OCR.
- Lines that sit in columns become a table you can download as `.csv` for Excel or Sheets.
- Copy the text, fix it by hand, or download it as `.txt`.
- Two engines: **Standard** (Tesseract, built in, every browser) and **Enhanced** (Florence-2,
  a one-time 387 MB download, needs WebGPU), which copes better with hard photos.
- Malay and English screens, light and dark themes.
