// electron-builder afterPack hook: puts our icon and name into the app's .exe.
// electron-builder's own step (signAndEditExecutable) stays off because it
// needs the Windows permission to create symbolic links.
const path = require('path');
const rcedit = require('rcedit');

exports.default = async ({ appOutDir, packager, electronPlatformName }) => {
  if (electronPlatformName !== 'win32') return;
  const { productFilename, version } = packager.appInfo;
  await rcedit(path.join(appOutDir, `${productFilename}.exe`), {
    icon: path.join(packager.projectDir, 'assets/icon.ico'),
    'file-version': version,
    'product-version': version,
    'version-string': {
      ProductName: productFilename,
      FileDescription: productFilename,
      OriginalFilename: `${productFilename}.exe`,
    },
  });
};
