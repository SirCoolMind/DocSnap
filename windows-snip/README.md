# SnipOCR (Windows)

A Snipping Tool–style app for text: press a hotkey, drag a box, and the text in it is copied to your clipboard.

## Privacy

- Uses the OCR engine built into Windows (`Windows.Media.Ocr`), which runs fully offline.
- The script makes no network calls.
- Screenshots stay in memory and are never written to disk.
- It's one readable PowerShell script with nothing to download or install.

## Use

```powershell
.\SnipOCR.ps1                          # runs in the system tray
```

- **Ctrl+Alt+O** (or left-click the tray icon): the screen freezes. Drag a box around the text.
- **Esc** or right-click cancels.
- The text is copied to your clipboard and shown in a small window where you can edit it. Press Esc to close the window.

Options:

```powershell
.\SnipOCR.ps1 -Hotkey 'Ctrl+Shift+T'   # Alt / Ctrl / Shift / Win + any key
.\SnipOCR.ps1 -Image photo.jpg         # OCR an image file, print the text
.\SnipOCR.ps1 -Install                 # start with Windows + Start Menu entry
.\SnipOCR.ps1 -Uninstall
```

If PowerShell blocks the script, run it with `powershell -ExecutionPolicy Bypass -File .\SnipOCR.ps1`.

## Languages

The app recognises the languages listed under Windows **Settings → Time & language → Language & region**. To add one, install that language with its "Optical character recognition" feature. Malay text reads fine with the English recogniser.

## Limits

- The text must be upright. Rotated text comes out as garbage.
- Text is returned line by line, so table columns are not kept aligned.
