// Byggeopsætning til Windows-installer (electron-builder)
// Signering: sæt miljøvariablerne CSC_LINK (sti til .pfx) og CSC_KEY_PASSWORD,
// eller brug Azure Artifact Signing (se README). Bygges der på Windows, signeres automatisk.
const onWindows = process.platform === 'win32';
const azure = process.env.AZURE_SIGN_ENDPOINT
  ? { azureSignOptions: {
      endpoint: process.env.AZURE_SIGN_ENDPOINT,
      codeSigningAccountName: process.env.AZURE_SIGN_ACCOUNT,
      certificateProfileName: process.env.AZURE_SIGN_PROFILE,
      publisherName: process.env.AZURE_SIGN_PUBLISHER,
    } }
  : {};

module.exports = {
  appId: 'dk.christianlanzo.cs2stats',
  productName: 'CS2 Stats',
  copyright: 'Christian',
  directories: { output: 'dist', buildResources: 'build' },
  files: ['main.js', 'preload.js', 'updater.js', 'mock.js', 'renderer/**/*', 'package.json'],
  afterPack: onWindows ? undefined : './build/set-exe-icon.js',
  win: {
    target: [{ target: 'nsis', arch: ['x64'] }],
    icon: 'build/icon.ico',
    // På Linux/Mac kræver rcedit+signering "wine"; dér sættes ikonet i stedet af set-exe-icon.js
    signAndEditExecutable: onWindows || !!process.env.CSC_LINK,
    ...azure,
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowElevation: true,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: 'always',
    createStartMenuShortcut: true,
    shortcutName: 'CS2 Stats',
    runAfterFinish: true,
    installerLanguages: ['da_DK'],
    language: '1030',
    deleteAppDataOnUninstall: false,
    artifactName: 'CS2-Stats-Setup-${version}.exe',
  },
};
