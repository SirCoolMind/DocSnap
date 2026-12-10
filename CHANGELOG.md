# Changelog

What changed in each version of DocSnap, newest first. The version you have is shown in
**Settings (gear icon) → About**.

## Unreleased

- Photos taken sideways or upside down are turned upright before reading, with either engine, and
  a receipt photographed a few degrees off level is straightened. The page is shown the way it was
  read.
- The Standard engine judges light and dark around each spot instead of across the whole page, so
  shadows, tinted paper and faint print read far better.
- When the first reading misses lines that are plainly on the page, as with faded print, the
  Standard engine reads the page again with settings for faint print and keeps the better reading.
- Stray bars that the edge of the paper or a shadow left in the text are dropped.
- The Enhanced engine reads only the part of the photo that holds text, so a small receipt on a
  big table isn't squeezed down with the table, and it no longer gets stuck repeating a word or a
  row of stars and losing the rest of the page.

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
