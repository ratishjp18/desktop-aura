// Electron entry for `npm run previews`: renders in a hidden window and saves JPEGs
const { app, BrowserWindow, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

const workDir = process.argv[2];
const outDir = path.join(__dirname, '../../src/assets/previews');
app.setPath('userData', path.join(workDir, 'profile'));

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadFile(path.join(workDir, 'index.html'));
  const { images, errors } = await win.webContents.executeJavaScript('window.renderPreviews()');
  if (errors.length) {
    console.error(errors.join('\n'));
    app.exit(1);
    return;
  }
  fs.mkdirSync(outDir, { recursive: true });
  for (const [id, dataUrl] of Object.entries(images)) {
    const image = nativeImage.createFromDataURL(dataUrl);
    const small = image.resize({ width: 768, height: 432, quality: 'best' });
    fs.writeFileSync(path.join(outDir, `${id}.jpg`), small.toJPEG(88));
  }
  console.log(`Saved ${Object.keys(images).length} previews to ${outDir}`);
  app.quit();
});
