// Proceso principal: arranca el servidor de Racio en segundo plano y lo muestra en una ventana.
const { app, BrowserWindow, Menu, dialog, session, shell } = require("electron");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

const PORT = 47831; // fijo, para que los enlaces guardados sigan valiendo
app.setName("Racio");
if (process.env.RACIO_DATA_DIR) app.setPath("userData", process.env.RACIO_DATA_DIR); // solo para pruebas

let server;
let win;

const freePort = (port) =>
  new Promise((done) => {
    const probe = net.createServer();
    probe.once("error", () => done(freePort(0)));
    probe.listen(port, "127.0.0.1", () => {
      const { port: got } = probe.address();
      probe.close(() => done(got));
    });
  });

async function start() {
  const data = app.getPath("userData");
  const resources = app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "..", "server");
  fs.mkdirSync(path.join(data, "logs"), { recursive: true });
  const log = fs.createWriteStream(path.join(data, "logs", "server.log"), { flags: "w" });

  const port = await freePort(PORT);
  const origin = `http://127.0.0.1:${port}`;
  // Solo esta ventana puede hablar con el servidor: ni otros navegadores ni páginas web abiertas en el equipo.
  const token = randomBytes(32).toString("hex");
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: [`${origin}/*`] }, (d, done) =>
    done({ requestHeaders: { ...d.requestHeaders, "x-racio-token": token } }),
  );

  // Node va dentro de la app: es el mismo para el que está compilado SQLite.
  server = spawn(path.join(resources, "node.exe"), [path.join(resources, "boot.cjs")], {
    windowsHide: true,
    env: {
      ...process.env,
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      RACIO_TOKEN: token,
      RACIO_DATA: data,
      RACIO_DESKTOP: "1",
      LOCAL_OUTBOX: "1",
      DATABASE_URL: `file:${path.join(data, "data", "racio.db")}`,
      STORAGE_DIR: path.join(data, "storage"),
    },
  });
  server.stdout.pipe(log, { end: false });
  server.stderr.pipe(log, { end: false });
  let exited = false;
  server.once("exit", () => (exited = true));

  for (let i = 0; i < 300 && !exited; i++) {
    try {
      await fetch(`${origin}/entrar`, { headers: { "x-racio-token": token } });
      return origin;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw new Error(`El servidor interno no arrancó. Detalles en ${path.join(data, "logs", "server.log")}`);
}

function menu(origin) {
  const go = (route) => () => win.loadURL(origin + route);
  return Menu.buildFromTemplate([
    {
      label: "Racio",
      submenu: [
        { label: "Inicio", click: go("/") },
        { label: "Bandeja de correo (invitaciones y avisos)", click: go("/dev/correo") },
        { label: "Abrir la carpeta de datos", click: () => shell.openPath(app.getPath("userData")) },
        { type: "separator" },
        { label: "Salir", role: "quit" },
      ],
    },
    {
      label: "Editar",
      submenu: [
        { label: "Deshacer", role: "undo" },
        { label: "Rehacer", role: "redo" },
        { type: "separator" },
        { label: "Cortar", role: "cut" },
        { label: "Copiar", role: "copy" },
        { label: "Pegar", role: "paste" },
        { label: "Seleccionar todo", role: "selectAll" },
      ],
    },
    {
      label: "Ver",
      submenu: [
        { label: "Atrás", accelerator: "Alt+Left", click: () => win.webContents.navigationHistory.goBack() },
        { label: "Adelante", accelerator: "Alt+Right", click: () => win.webContents.navigationHistory.goForward() },
        { label: "Recargar", role: "reload" },
        { type: "separator" },
        { label: "Ampliar", role: "zoomIn" },
        { label: "Reducir", role: "zoomOut" },
        { label: "Tamaño normal", role: "resetZoom" },
        { label: "Pantalla completa", role: "togglefullscreen" },
      ],
    },
  ]);
}

async function open() {
  try {
    const origin = await start();
    Menu.setApplicationMenu(menu(origin));
    win = new BrowserWindow({
      width: 1280,
      height: 840,
      minWidth: 380,
      minHeight: 600,
      show: false,
      title: "Racio",
      icon: path.join(__dirname, "icon.ico"),
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    // Lo de fuera (videollamadas) se abre en el navegador del equipo, nunca dentro de la app.
    const external = (url) => !url.startsWith(`${origin}/`) && /^https?:/.test(url);
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (external(url)) shell.openExternal(url);
      else win.loadURL(url);
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (event, url) => {
      if (!url.startsWith(`${origin}/`)) {
        event.preventDefault();
        if (external(url)) shell.openExternal(url);
      }
    });
    win.once("ready-to-show", () => win.show());
    // El servidor ya responde. Si la primera carga se interrumpe (una pulsación temprana), no es un fallo.
    await win.loadURL(`${origin}/`).catch(() => {});
  } catch (error) {
    dialog.showErrorBox("Racio no ha podido abrirse", String(error.message ?? error));
    app.quit();
  }
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("quit", () => server?.kill());
  app.whenReady().then(open);
}
