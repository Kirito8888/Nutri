// Regenera desktop/icon.ico a partir de src/app/icon.svg: npx electron desktop/make-icon.cjs
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(__dirname, "..", "src", "app", "icon.svg"), "base64");
  const win = new BrowserWindow({ show: false });
  await win.loadURL("data:text/html,<meta charset=utf-8>");
  const sizes = [16, 24, 32, 48, 64, 128, 256];
  const urls = await win.webContents.executeJavaScript(`new Promise((done) => {
    const img = new Image();
    img.onload = () => done(${JSON.stringify(sizes)}.map((s) => {
      const c = document.createElement("canvas");
      c.width = c.height = s;
      c.getContext("2d").drawImage(img, 0, 0, s, s);
      return c.toDataURL("image/png");
    }));
    img.src = "data:image/svg+xml;base64,${svg}";
  })`);
  // Un .ico es una cabecera, un índice y los PNG uno detrás de otro.
  const images = urls.map((u) => Buffer.from(u.split(",")[1], "base64"));
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach((png, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(sizes[i] % 256, at);
    head.writeUInt8(sizes[i] % 256, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  fs.writeFileSync(path.join(__dirname, "icon.ico"), Buffer.concat([head, ...images]));
  app.quit();
});
