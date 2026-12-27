' Vigília de MVP: abre pelo ícone perto do relógio (tray.ps1), que liga o servidor e a janela.
' Com /tray liga só o ícone, sem abrir a janela (é assim que começa junto com o Windows).
Option Explicit
Dim sh, fso, dir, extra
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
extra = ""
If WScript.Arguments.Count > 0 Then
  If LCase(WScript.Arguments(0)) = "/tray" Then extra = " -Tray"
End If
sh.CurrentDirectory = dir
sh.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File """ & dir & "\tray.ps1""" & extra, 0, False
