' Starts SnipOCR in the system tray with no console window. Double-click this file.
' Any arguments (e.g. -Hotkey "Ctrl+Shift+T") are passed on to SnipOCR.ps1.
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
args = ""
For Each a In WScript.Arguments
    args = args & " """ & a & """"
Next
CreateObject("WScript.Shell").Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & dir & "\SnipOCR.ps1""" & args, 0, False
