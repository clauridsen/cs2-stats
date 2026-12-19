// electron-builder afterPack hook: sets the icon and version info on the Windows .exe
// without rcedit, so the app can be packaged on Linux and macOS.
const fs = require('fs');
const path = require('path');

module.exports = async function setExeIcon(context) {
  if (context.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const { productFilename, version } = context.packager.appInfo;
  const exePath = path.join(context.appOutDir, `${productFilename}.exe`);

  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const resources = ResEdit.NtExecutableResource.from(exe);

  const icon = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const [group] = ResEdit.Resource.IconGroupEntry.fromEntries(resources.entries);
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    resources.entries,
    group?.id ?? 1,
    group?.lang ?? 1033,
    icon.icons.map((i) => i.data),
  );

  const [versionInfo] = ResEdit.Resource.VersionInfo.fromEntries(resources.entries);
  if (versionInfo) {
    const [major, minor, patch] = version.split('.').map(Number);
    versionInfo.setFileVersion(major, minor, patch, 0);
    versionInfo.setProductVersion(major, minor, patch, 0);
    versionInfo.setStringValues(
      { lang: 1033, codepage: 1200 },
      {
        FileDescription: 'CS2 Stats',
        ProductName: 'CS2 Stats',
        CompanyName: 'Christian',
        LegalCopyright: 'Christian',
        OriginalFilename: `${productFilename}.exe`,
        InternalName: 'CS2 Stats',
      },
    );
    versionInfo.outputToResourceEntries(resources.entries);
  }

  resources.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
};
