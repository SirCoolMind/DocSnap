# SnipOCR (Windows)

A Snipping Tool–style app for text: press a hotkey, drag a box, and the text in it is copied to your clipboard.

## Privacy

- Both engines run fully offline: the OCR built into Windows (`Windows.Media.Ocr`) and the optional Tesseract.
- Snipping makes no network calls. The only download is `-AddLanguage`, and only when you run it.
- Screenshots stay in memory and are never written to disk.
- It's one readable PowerShell script with nothing to download or install.

## Use

**Double-click `SnipOCR.vbs`.** It starts SnipOCR in the system tray with no console window. To quit, right-click the tray icon and choose **Exit**.

`-Install` builds `SnipOCR.exe`, a tiny launcher with the app icon, using the C# compiler that comes with Windows. The Start Menu entry and the start-with-Windows shortcut use it, so Task Manager's **Startup apps** list shows **SnipOCR** and not "Windows Based Script Host". Once installed, you can also double-click `SnipOCR.exe` to start the app.

You can also start it from a terminal, but then the terminal has to stay open:

```powershell
.\SnipOCR.ps1                          # runs in the system tray
```

- **Ctrl+Alt+O** (or left-click the tray icon): the screen freezes. Drag a box around the text.
- **Esc** or right-click cancels.
- The text is copied to your clipboard and shown in a small window where you can edit it. Press Esc to close the window.

Options:

```powershell
.\SnipOCR.ps1 -Hotkey 'Ctrl+Shift+T'   # Alt / Ctrl / Shift / Win + any key
.\SnipOCR.ps1 -Engine Tesseract -Language 'eng+chi_sim'
.\SnipOCR.ps1 -Image photo.jpg         # OCR an image file, print the text
.\SnipOCR.ps1 -Install                 # start with Windows + Start Menu entry
.\SnipOCR.ps1 -Uninstall
```

If PowerShell blocks the script, run it with `powershell -ExecutionPolicy Bypass -File .\SnipOCR.ps1`.

## Engines and languages

Pick the engine from the tray menu: right-click the icon and open **Engine**. Your choice is saved in `%APPDATA%\SnipOCR\settings.json`.

| Engine | Languages | Notes |
|---|---|---|
| **Windows** (default) | The languages installed under **Settings → Time & language → Language & region** that include "Optical character recognition" | Built in, nothing to install |
| **Tesseract** | 100+ (Chinese, Japanese, Korean, Arabic, Thai, Tamil, Hindi, Malay, …) | Free and open-source |

Install Tesseract once (the installer asks for admin rights):

```powershell
winget install UB-Mannheim.TesseractOCR
```

Add languages with their [Tesseract codes](https://tesseract-ocr.github.io/tessdoc/Data-Files-in-different-versions.html), for example `chi_sim`, `chi_tra`, `jpn`, `kor`, `ara`, `tha`, `tam`, `hin`, `msa`:

```powershell
.\SnipOCR.ps1 -AddLanguage chi_sim, jpn, msa
```

The language files go to `%LOCALAPPDATA%\SnipOCR\tessdata`, so adding them doesn't need admin rights. Then tick the languages you want under **Tesseract languages** in the tray menu. Tick only the languages you need: each extra one makes OCR slower and can lower accuracy.

Downloading a language file is the only time the app goes online, and it happens only when you run `-AddLanguage`. Snipping never touches the network with either engine. For Tesseract, the image is passed in memory through a pipe and never saved as a file.

## Limits

- The text must be upright. Rotated text comes out as garbage.
- Text is returned line by line, so table columns are not kept aligned.
