// electron-builder descarta las carpetas node_modules de los recursos extra: el servidor se copia aquí.
const fs = require("node:fs");
const path = require("node:path");

exports.default = async (context) => {
  fs.cpSync(path.join(context.packager.projectDir, "desktop-build", "server"), path.join(context.appOutDir, "resources", "server"), { recursive: true });
};
