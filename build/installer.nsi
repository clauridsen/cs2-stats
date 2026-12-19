; CS2 Stats installer.
; Build after `npm run pack`:  makensis -DVERSION=x.y.z build/installer.nsi
;
; Default location:
;   administrators -> C:\Program Files\CS2 Stats (all users)
;   standard users -> C:\CS2Stats (current user only)
; Silent install: /S, optionally /D=<folder>. /RELAUNCH starts the app afterwards.

Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel highest  ; elevate only when the user is an administrator
ManifestDPIAware true

!ifndef VERSION
  !define VERSION "0.0.0"
!endif
!define APPNAME "CS2 Stats"
!define EXENAME "CS2 Stats.exe"
!define COMPANY "Christian"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\CS2Stats"
!define UNINSTEXE "Afinstaller ${APPNAME}.exe"
!define SRC "..\dist\win-unpacked"

Name "${APPNAME}"
OutFile "..\dist\CS2-Stats-Setup-${VERSION}.exe"
InstallDir "C:\CS2Stats"
BrandingText "${APPNAME} ${VERSION}"

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1030 "ProductName" "${APPNAME}"
VIAddVersionKey /LANG=1030 "FileDescription" "${APPNAME} installationsprogram"
VIAddVersionKey /LANG=1030 "CompanyName" "${COMPANY}"
VIAddVersionKey /LANG=1030 "LegalCopyright" "${COMPANY}"
VIAddVersionKey /LANG=1030 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1030 "ProductVersion" "${VERSION}"

!include "MUI2.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!include "x64.nsh"
!include "StrFunc.nsh"
${StrStr}

Var IsAdmin
Var ModeText

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Velkommen til ${APPNAME}"
!define MUI_WELCOMEPAGE_TEXT "Dette program installerer ${APPNAME} ${VERSION} på din computer.$\r$\n$\r$\nDu kan se dine CS2-statistikker og sammenligne dig med dine venner.$\r$\n$\r$\n$ModeText$\r$\n$\r$\nDer laves en genvej på skrivebordet og i Start-menuen."
!define MUI_DIRECTORYPAGE_TEXT_TOP "Programmet installeres i mappen nedenfor. Vælg Gennemse for at bruge en anden mappe."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_FUNCTION LaunchApp
!define MUI_FINISHPAGE_RUN_TEXT "Start ${APPNAME} nu"

!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE CheckDir
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Danish"

Function .onInit
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
  UserInfo::GetAccountType
  Pop $0
  ${If} $0 == "Admin"
    StrCpy $IsAdmin 1
    SetShellVarContext all
    StrCpy $ModeText "Programmet installeres for alle brugere på denne pc."
  ${Else}
    StrCpy $IsAdmin 0
    SetShellVarContext current
    StrCpy $ModeText "Programmet installeres kun for din bruger (administratorrettigheder er ikke nødvendige)."
  ${EndIf}

  ; Pick the default folder unless /D= was given on the command line
  ${If} $INSTDIR == "C:\CS2Stats"
    ; When updating, reuse the folder of the existing installation
    ReadRegStr $1 HKLM "${UNINSTKEY}" "InstallLocation"
    ${If} $1 == ""
      ReadRegStr $1 HKCU "${UNINSTKEY}" "InstallLocation"
    ${EndIf}
    ; Ignore the AppData location used up to version 1.1.0
    ${StrStr} $2 $1 "\AppData\"
    ${If} $2 != ""
      StrCpy $1 ""
    ${EndIf}
    ${If} $1 != ""
      StrCpy $INSTDIR $1
    ${ElseIf} $IsAdmin == 1
      StrCpy $INSTDIR "$PROGRAMFILES64\${APPNAME}"
    ${EndIf}
  ${EndIf}
FunctionEnd

; Refuse folders the user cannot write to (e.g. Program Files without admin rights)
Function CheckDir
  ClearErrors
  CreateDirectory "$INSTDIR"
  FileOpen $0 "$INSTDIR\.skrivetest" w
  ${If} ${Errors}
    MessageBox MB_ICONEXCLAMATION|MB_OK "Du har ikke rettigheder til at installere i:$\r$\n$INSTDIR$\r$\n$\r$\nVælg en anden mappe, fx C:\CS2Stats, eller start installationen som administrator."
    Abort
  ${EndIf}
  FileClose $0
  Delete "$INSTDIR\.skrivetest"
FunctionEnd

Function LaunchApp
  ; Start through Explorer so the app runs as the user, not elevated
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXENAME}"'
FunctionEnd

Section "Install"
  nsExec::Exec 'taskkill /F /IM "${EXENAME}"'
  Sleep 500
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "${SRC}\*.*"
  File "/oname=$INSTDIR\icon.ico" "icon.ico"
  WriteUninstaller "$INSTDIR\${UNINSTEXE}"
  WriteINIStr "$INSTDIR\install.ini" "Install" "AllUsers" "$IsAdmin"

  ; Shortcuts for all users or the current user, depending on SetShellVarContext
  CreateShortCut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\${EXENAME}" "" "$INSTDIR\icon.ico" 0
  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortCut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$INSTDIR\${EXENAME}" "" "$INSTDIR\icon.ico" 0
  CreateShortCut "$SMPROGRAMS\${APPNAME}\Afinstaller ${APPNAME}.lnk" "$INSTDIR\${UNINSTEXE}"

  ; Register in Settings > Apps
  !macro WriteUninst ROOT
    WriteRegStr ${ROOT} "${UNINSTKEY}" "DisplayName" "${APPNAME}"
    WriteRegStr ${ROOT} "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
    WriteRegStr ${ROOT} "${UNINSTKEY}" "Publisher" "${COMPANY}"
    WriteRegStr ${ROOT} "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
    WriteRegStr ${ROOT} "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr ${ROOT} "${UNINSTKEY}" "UninstallString" '"$INSTDIR\${UNINSTEXE}"'
    WriteRegStr ${ROOT} "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\${UNINSTEXE}" /S'
    WriteRegDWORD ${ROOT} "${UNINSTKEY}" "NoModify" 1
    WriteRegDWORD ${ROOT} "${UNINSTKEY}" "NoRepair" 1
    WriteRegDWORD ${ROOT} "${UNINSTKEY}" "EstimatedSize" $0
  !macroend
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  ${If} $IsAdmin == 1
    !insertmacro WriteUninst HKLM
  ${Else}
    !insertmacro WriteUninst HKCU
  ${EndIf}

  ; In-app updates run /S /RELAUNCH: start the app again afterwards
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RELAUNCH" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXENAME}"'
  ${EndIf}
SectionEnd

Function un.onInit
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
  ReadINIStr $IsAdmin "$INSTDIR\install.ini" "Install" "AllUsers"
  ${If} $IsAdmin == 1
    UserInfo::GetAccountType
    Pop $0
    ${If} $0 != "Admin"
      MessageBox MB_ICONSTOP|MB_OK "${APPNAME} er installeret for alle brugere. Afinstallation kræver administratorrettigheder."
      Abort
    ${EndIf}
    SetShellVarContext all
  ${Else}
    SetShellVarContext current
  ${EndIf}
FunctionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /F /IM "${EXENAME}"'
  Sleep 500
  Delete "$DESKTOP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  ${If} $IsAdmin == 1
    DeleteRegKey HKLM "${UNINSTKEY}"
  ${Else}
    DeleteRegKey HKCU "${UNINSTKEY}"
  ${EndIf}
  RMDir /r "$INSTDIR"
  ; Settings in %APPDATA%\cs2-stats are kept on purpose
SectionEnd
