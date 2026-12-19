// Packages the app into dist/win-unpacked. The installer itself is built from
// build/installer.nsi with makensis (see .github/workflows/release.yml).
const buildingOnWindows = process.platform === 'win32';

module.exports = {
  appId: 'dk.christianlanzo.cs2stats',
  productName: 'CS2 Stats',
  copyright: 'Christian',
  directories: { output: 'dist', buildResources: 'build' },
  files: ['main.js', 'preload.js', 'lib/**/*', 'renderer/**/*', 'package.json'],
  win: {
    icon: 'build/icon.ico',
    // Editing the .exe needs rcedit, which only runs on Windows (or under Wine).
    // Elsewhere the icon and version info are set by set-exe-icon.js instead.
    signAndEditExecutable: buildingOnWindows,
  },
  afterPack: buildingOnWindows ? undefined : './build/set-exe-icon.js',
};
