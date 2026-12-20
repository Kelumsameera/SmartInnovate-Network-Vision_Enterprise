Unicode true
RequestExecutionLevel user
ManifestDPIAware true
!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!define PRODUCT "SmartInnovate Network Vision Enterprise"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\SmartInnovateNetworkVision"
!define APP "SmartInnovate-Vision.exe"
!define REC "SmartInnovate-recorder.exe"
Name "${PRODUCT} 0.4.0 Evaluation"
OutFile "..\bin\next\SmartInnovate-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\SmartInnovate\NetworkVision"
VIProductVersion "0.4.0.0"
VIAddVersionKey "ProductName" "${PRODUCT}"
VIAddVersionKey "FileDescription" "Network Vision Setup"
VIAddVersionKey "FileVersion" "0.4.0.0"
VIAddVersionKey "LegalCopyright" "SmartInnovate"
!define MUI_ICON "..\assets\branding\icons\vision.ico"
!define MUI_UNICON "${MUI_ICON}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "..\assets\branding\installer\welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "..\assets\branding\installer\uninstall.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "..\assets\branding\installer\header.bmp"
!define MUI_LANGDLL_ALWAYSSHOW
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}"
!insertmacro MUI_PAGE_WELCOME
!define MUI_COMPONENTSPAGE_NODESC
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_WELCOME
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Hindi"

Function .onInit
  IfSilent requirements
  !insertmacro MUI_LANGDLL_DISPLAY
requirements:
  ${IfNot} ${RunningX64}
    Goto unsupported
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    Goto unsupported
  ${EndIf}
  StrCpy $4 "$PROGRAMFILES32\Microsoft\EdgeWebView\Application"
  Call CheckRuntime
  StrCmp $5 1 ready
  StrCpy $4 "$LOCALAPPDATA\Microsoft\EdgeWebView\Application"
  Call CheckRuntime
  StrCmp $5 1 ready
unsupported:
  MessageBox MB_OK|MB_ICONSTOP "Windows 10 or newer, x64 and WebView2 are required." /SD IDOK
  SetErrorLevel 5
  Abort
ready:
FunctionEnd

Function CheckRuntime
  StrCpy $5 0
  FindFirst $6 $7 "$4\*"
loop:
  StrCmp $7 "" closed
  IfFileExists "$4\$7\msedgewebview2.exe" found
  FindNext $6 $7
  Goto loop
found:
  StrCpy $5 1
closed:
  FindClose $6
FunctionEnd
InstType "Standard"
InstType "Complete"
Var Backup
Var Db
Var Old
Var Extras
Section "Desktop" Core
  SectionIn 1 2 RO
SectionEnd
Section "Offline recorder" Recorder
  SectionIn 2
SectionEnd
Section "Start menu shortcut" StartLink
  SectionIn 1 2
SectionEnd
Section "Desktop shortcut" DesktopLink
  SectionIn 2
SectionEnd

Section -Install
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "..\bin\next\${APP}"
  WriteUninstaller "$PLUGINSDIR\Uninstall.exe"
  IfErrors failed
  StrCpy $Extras 0
  ${If} ${SectionIsSelected} ${Recorder}
    StrCpy $Extras 1
  ${EndIf}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/RECORDER" $1
  IfErrors +2
  StrCpy $Extras 1
  IfFileExists "$INSTDIR\${REC}" 0 stage
  IfFileExists "$INSTDIR\.vision-recorder" 0 conflict
  StrCpy $Extras 1
stage:
  ClearErrors
  ${If} $Extras == 1
    File "..\bin\next\${REC}"
  ${EndIf}
  SetOutPath "$INSTDIR"
  IfErrors failed
  IfFileExists "$INSTDIR\.vision-old" conflict
  IfFileExists "$INSTDIR\${APP}" existing
  IfFileExists "$INSTDIR\Uninstall.exe" conflict
  IfFileExists "$INSTDIR\.vision-recorder" conflict
  Goto backup
existing:
  IfFileExists "$INSTDIR\Uninstall.exe" 0 conflict
  IfFileExists "$INSTDIR\.vision-install" owned
  ReadRegStr $1 HKCU "${KEY}" "InstallLocation"
  StrCmp $1 "$INSTDIR" 0 conflict
owned:
  ClearErrors
  ${GetOptions} $0 "/REPAIR" $1
  IfErrors 0 backup
  ClearErrors
  ${GetOptions} $0 "/UPGRADE" $1
  IfErrors 0 backup
  MessageBox MB_YESNO "Repair or upgrade the installed application? Close Network Vision first." /SD IDNO IDNO conflict
backup:
  ReadEnvStr $Db LOCALAPPDATA
  StrCmp $Db "" failed
  StrCpy $Db "$Db\SmartInnovate\NetworkVision\workspace.db"
  IfFileExists "$Db" 0 swap
  System::Call 'kernel32::CreateFileW(w "$Db", i 0x80000000, i 1, p 0, i 3, i 0, p 0) p.r2'
  StrCmp $2 -1 failed
  IfFileExists "$Db-wal" busy
  IfFileExists "$Db-journal" busy
  ClearErrors
  ${GetParent} "$Db" $4
  GetTempFileName $Backup "$4"
  IfErrors busy
  System::Call 'kernel32::CopyFileW(w "$Db", w "$Backup", i 0) i.r3'
  StrCmp $3 0 busy
  Rename "$Backup" "$Backup.db.bak"
  IfErrors busy
  System::Call 'kernel32::CloseHandle(p r2)'
  DetailPrint "Workspace backup $Backup.db.bak"
  Goto swap
busy:
  System::Call 'kernel32::CloseHandle(p r2)'
  Goto failed
swap:
  ClearErrors
  StrCpy $Old "$INSTDIR\.vision-old"
  CreateDirectory "$Old"
  IfErrors failed
  IfFileExists "$INSTDIR\${APP}" 0 install
  Rename "$INSTDIR\${APP}" "$Old\${APP}"
  IfErrors failedEmpty
  Rename "$INSTDIR\Uninstall.exe" "$Old\Uninstall.exe"
  IfErrors restore
  IfFileExists "$INSTDIR\${REC}" 0 install
  Rename "$INSTDIR\${REC}" "$Old\${REC}"
  IfErrors restore
install:
  CopyFiles /SILENT "$PLUGINSDIR\${APP}" "$INSTDIR"
  IfErrors rollback
  CopyFiles /SILENT "$PLUGINSDIR\Uninstall.exe" "$INSTDIR"
  IfErrors rollback
  ${If} $Extras == 1
    CopyFiles /SILENT "$PLUGINSDIR\${REC}" "$INSTDIR"
    IfErrors rollback
    FileOpen $1 "$INSTDIR\.vision-recorder" w
    IfErrors rollback
    FileClose $1
  ${EndIf}
  FileOpen $1 "$INSTDIR\.vision-install" w
  IfErrors rollback
  FileClose $1
  Delete "$Old\${APP}"
  Delete "$Old\Uninstall.exe"
  Delete "$Old\${REC}"
  RMDir "$Old"
  IfSilent done
  ${If} ${SectionIsSelected} ${StartLink}
    CreateShortcut "$SMPROGRAMS\${PRODUCT}.lnk" "$INSTDIR\${APP}"
  ${EndIf}
  ${If} ${SectionIsSelected} ${DesktopLink}
    CreateShortcut "$DESKTOP\${PRODUCT}.lnk" "$INSTDIR\${APP}"
  ${EndIf}
  WriteRegStr HKCU "${KEY}" "DisplayName" "${PRODUCT}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "0.4.0"
  WriteRegStr HKCU "${KEY}" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  Goto done
rollback:
  Delete "$INSTDIR\${APP}"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$INSTDIR\${REC}"
  IfFileExists "$Old\${REC}" +2
  Delete "$INSTDIR\.vision-recorder"
restore:
  Rename "$Old\${REC}" "$INSTDIR\${REC}"
  Rename "$Old\Uninstall.exe" "$INSTDIR\Uninstall.exe"
  Rename "$Old\${APP}" "$INSTDIR\${APP}"
failedEmpty:
  RMDir "$Old"
failed:
  SetErrorLevel 3
  Abort "Installation failed. Close applications and check disk space and permissions."
conflict:
  SetErrorLevel 2
  Abort "Check the installation directory or specify /REPAIR or /UPGRADE for a known installation."
done:
SectionEnd
Section "Uninstall"
  IfFileExists "$INSTDIR\.vision-install" 0 locked
  ClearErrors
  Delete "$INSTDIR\${APP}"
  IfErrors locked
  IfFileExists "$INSTDIR\.vision-recorder" 0 registry
  Delete "$INSTDIR\${REC}"
  IfErrors locked
  Delete "$INSTDIR\.vision-recorder"
registry:
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  StrCmp $0 "$INSTDIR" 0 files
  Delete "$SMPROGRAMS\${PRODUCT}.lnk"
  Delete "$DESKTOP\${PRODUCT}.lnk"
  DeleteRegKey HKCU "${KEY}"
files:
  Delete "$INSTDIR\.vision-install"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Goto done
locked:
  SetErrorLevel 4
  Abort "Check the installation and close running applications."
done:
SectionEnd
