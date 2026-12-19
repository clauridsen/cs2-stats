# CS2 Stats

Desktop-app til Windows, der viser dine CS2-statistikker i et vindue med faneblade
(Stats, Graphs, Weapons, Maps, Matches, Played With, Sammenlign).
Data kommer fra Leetify Public API og, valgfrit, Steam Web API.

## Installation

Kør `CS2-Stats-Setup-1.6.0.exe`. Standardplaceringen afhænger af dine rettigheder:

- **Administrator:** Windows beder om tilladelse, og programmet installeres for alle brugere i
  `C:\Program Files\CS2 Stats`.
- **Almindelig bruger:** programmet installeres kun for dig i `C:\CS2Stats`, uden administrator.

Du kan altid vælge en anden mappe i guiden. Installationen laver:

- en genvej på skrivebordet,
- en mappe i Start-menuen med "CS2 Stats" og "Afinstaller CS2 Stats",
- en post under *Indstillinger → Apps*, så det kan afinstalleres som alle andre programmer.

Dine indstillinger (API-nøgler og venneliste) ligger i `%APPDATA%\cs2-stats\settings.json`.
De bevares ved opdatering og afinstallation.

### Den blå "Windows beskyttede din pc"-meddelelse

Meddelelsen kommer fra SmartScreen. Den vises, fordi filen er hentet fra internettet,
ikke er signeret og ikke har noget omdømme hos Microsoft. Du har tre muligheder:

**1. Fjern blokeringen (gratis, til eget brug)**
Højreklik på `CS2-Stats-Setup-1.6.0.exe`, vælg **Egenskaber**, sæt flueben i
**Fjern blokering** og tryk OK. Du kan også bruge PowerShell:

```powershell
Unblock-File "$env:USERPROFILE\Downloads\CS2-Stats-Setup-1.6.0.exe"
```

Herefter starter installationen uden den blå meddelelse. Det samme sker, hvis du selv
bygger installationen på din egen pc (se nedenfor), fordi filen så ikke er hentet fra nettet.

**2. Signér med et rigtigt kodesigneringscertifikat**
- *Azure Artifact Signing* (tidligere Trusted Signing): kun for organisationer i EU.
  Privatpersoner skal bo i USA eller Canada. Med et dansk CVR-nummer kan du bruge den.
- *Købt certifikat* (fx Certum, Sectigo, SSL.com): virker for privatpersoner. Bemærk, at
  SmartScreen godt kan advare de første uger, indtil programmet har opbygget omdømme.

Byggeopsætningen er klar. Med en `.pfx`-fil signeres installer og program automatisk:

```powershell
$env:CSC_LINK = "C:\sti\til\certifikat.pfx"
$env:CSC_KEY_PASSWORD = "din-adgangskode"
npm run dist
```

Bruger du Azure Artifact Signing, sætter du i stedet `AZURE_SIGN_ENDPOINT`,
`AZURE_SIGN_ACCOUNT`, `AZURE_SIGN_PROFILE` og `AZURE_SIGN_PUBLISHER`
(se `electron-builder.config.js`) og logger ind med `az login`.

**3. Udrul via Intune (skole/arbejde)**
Pak installationen som en Win32-app (`.intunewin`), så installeres den uden SmartScreen
på administrerede pc'er. Stille installation: `CS2-Stats-Setup-1.6.0.exe /S`.

## Opdateringer

Appen tjekker ved start, om der findes en nyere udgivelse på
[GitHub Releases](https://github.com/clauridsen/cs2-stats/releases). Er der det, vises et banner
med **Opdater nu**: appen henter installationsprogrammet, tjekker størrelse og SHA-256, installerer
stille og starter igen. Under **Indstillinger → Opdateringer** kan man også søge manuelt.

**Ny version udgives sådan:** hæv `version` i `package.json`, skriv noter i
`release-notes/<version>.md` og push til `main`. GitHub Actions (`.github/workflows/release.yml`)
bygger så installationsprogrammet på Windows og opretter udgivelsen automatisk.
Repoet skal være offentligt, for at appen kan læse udgivelserne uden login.

## Byg selv på Windows

Kræver Node.js 20 eller nyere.

```powershell
npm install
npm start          # kør appen direkte
npm run demo       # kør med testdata
npm run dist       # byg installer i dist\ (signeres, hvis CSC_LINK er sat)
```

## Første start

Første gang appen åbner, beder den om dit Steam ID eller linket til din Steam-profil.
Bagefter åbner den altid med din egen profil, og ID'et kan ændres under **Indstillinger** (tandhjulet).
Klikker du på en anden spillers navn, kan du se deres stats. Med **← Min profil** kommer du tilbage,
og **↻** opdaterer dine data.

## Data og nøgler

**Venner uden Leetify:** Hvis en ven ikke selv er oprettet på Leetify, bygger fanen Sammenlign
på vennens tal fra jeres fælles kampe (fra dine Leetify-data) og på Steams offentlige livstidstal.

- **Leetify**: spilleren skal have logget ind på leetify.com med Steam én gang.
  En gratis API-nøgle fra leetify.com/app/developer giver højere grænser.
- **Steam Web API-nøgle** (gratis, steamcommunity.com/dev/apikey) bruges til
  Weapons-fanen, livstidstal pr. map og avatarer. På Steam-profilen skal
  *Privatliv → Spildetaljer* stå til **Offentlig**.
- **Kortbilleder** hentes, når de vises, fra det offentlige GitHub-repo
  [MurkyYT/cs2-map-icons](https://github.com/MurkyYT/cs2-map-icons), der opdateres automatisk
  fra spillets filer. Billederne tilhører Valve og er ikke en del af denne app. Uden internet
  eller for gamle maps vises en farveflade i stedet.
- Nøglerne gemmes kun lokalt og sendes kun til Leetify og Steam.
