# SnipOCR (Windows)

A Snipping Tool–style app for text: press a hotkey, drag a box, and the text in it is copied to your clipboard.

## Privacy

- Both engines run fully offline: the OCR built into Windows (`Windows.Media.Ocr`) and the optional Tesseract.
- Snipping makes no network calls. The only download is `-AddLanguage`, and only when you run it.
- Screenshots stay in memory and are never written to disk. The last snip is kept in memory so you can re-read it in another language. It's discarded when you take the next snip or quit.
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
- **Wrong language?** Pick another one from the dropdown next to **Snip again**. SnipOCR reads the same snip again in that language, with no need to snip again. It keeps using that language until you pick another. The default is English. You can also set the language before snipping: right-click the tray icon and choose **Language**.

Options:

```powershell
.\SnipOCR.ps1 -Hotkey 'Ctrl+Shift+T'   # Alt / Ctrl / Shift / Win + any key
.\SnipOCR.ps1 -Image photo.jpg         # OCR an image file, print the text
.\SnipOCR.ps1 -Image menu.png -Language kor
.\SnipOCR.ps1 -Install                 # start with Windows + Start Menu entry
.\SnipOCR.ps1 -Uninstall
```

If PowerShell blocks the script, run it with `powershell -ExecutionPolicy Bypass -File .\SnipOCR.ps1`.

## Languages

The dropdown lists every language installed in either of two lightweight engines. You don't choose the engine: SnipOCR picks one for each language. Your choice is saved in `%APPDATA%\SnipOCR\settings.json`.

| Engine | Used for | How to add a language |
|---|---|---|
| **Windows OCR** (built in) | Any language with a Windows OCR pack. It's preferred because it's the quickest. | **Settings → Time & language → Language & region**: add the language, including "Optical character recognition". Needs admin. Covers about 25 languages, including Korean, Chinese and Japanese. |
| **Tesseract** | Everything else: 100+ languages, including Thai, Vietnamese, Hindi, Tamil and vertical Chinese/Japanese | `-AddLanguage` (below). No admin needed. |

If both engines have a language, it appears once and Windows OCR reads it.

For Tesseract languages, SnipOCR reads each snip two ways at once: the language alone, and the language plus English. It keeps whichever result Tesseract is more confident about. Reading English alongside is needed for mixed text such as "Galaxy S24 가격: 1,200,000원", but it garbles small text that is purely Chinese or Korean. In tests with Korean and Chinese at screen sizes, picking by confidence chose the better result every time.

Install Tesseract once (the installer asks for admin rights):

```powershell
winget install UB-Mannheim.TesseractOCR
```

Add languages with their [Tesseract codes](https://tesseract-ocr.github.io/tessdoc/Data-Files-in-different-versions.html), for example `kor` (Korean), `chi_sim` (Chinese, Simplified), `chi_tra` (Chinese, Traditional), `jpn`, `tha`, `vie`, `hin`, `tam`, `msa`:

```powershell
.\SnipOCR.ps1 -AddLanguage kor, chi_sim, chi_tra, jpn
```

SnipOCR downloads Tesseract's small, fast models, a few MB each. They go to `%LOCALAPPDATA%\SnipOCR\tessdata`, so adding them doesn't need admin rights. New languages appear in the dropdown the next time the result window opens.

Downloading a language file is the only time the app goes online, and it happens only when you run `-AddLanguage`. Snipping never touches the network. For Tesseract, the image is passed in memory through a pipe and never saved as a file.

## Limits

- The text must be upright. Rotated text comes out as garbage.
- Text is returned line by line, so table columns are not kept aligned.
