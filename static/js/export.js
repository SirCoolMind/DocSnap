// Copy and download: plain text for a document, CSV for a table. The text builders are pure;
// saveFile and copyText touch the DOM and only run in the browser.

// Text of every page; a multi-page document gets a page heading before each page.
// `heading(n)` is the localised "Page n" label.
export function documentText(pages, heading) {
  if (pages.length === 1) return pages[0].text;
  return pages.map((p) => `${heading(p.n)}\n\n${p.text}`).join("\n\n\n");
}

// RFC 4180 CSV with CRLF rows and a BOM, so Excel opens UTF-8 (Malay, currency signs) correctly.
// A cell that would run as a formula in a spreadsheet gets a leading apostrophe; plain numbers stay as they are.
export function toCSV(rows) {
  const cell = (value) => {
    let v = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(v) && !/^[+-]?\d[\d.,]*%?$/.test(v)) v = "'" + v;
    return /[",\r\n]|^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

// "receipt-march.jpg" -> "receipt-march"; keeps download names tidy on every OS.
export function baseName(name) {
  const stem = String(name || "").replace(/\.[^./\\]+$/, "");
  const safe = stem.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/\s+/g, " ").trim();
  return safe || "document";
}

export function saveFile(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    // Clipboard API blocked (permissions, older browser): fall back to a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}
