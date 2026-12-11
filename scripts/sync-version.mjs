import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const version = fs.readFileSync(path.join(root, "VERSION"), "utf8").trim();

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Versao invalida em VERSION: "${version}"`);
  process.exit(1);
}

// 1. package.json
const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
pkg.version = version;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n", "utf8");

// 2. src-tauri/tauri.conf.json
const tauriConfPath = path.join(root, "src-tauri", "tauri.conf.json");
if (fs.existsSync(tauriConfPath)) {
  const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, "utf8"));
  tauriConf.version = version;
  fs.writeFileSync(tauriConfPath, JSON.stringify(tauriConf, null, 2) + "\n", "utf8");
}

// 3. src-tauri/Cargo.toml
const cargoPath = path.join(root, "src-tauri", "Cargo.toml");
if (fs.existsSync(cargoPath)) {
  const cargo = fs.readFileSync(cargoPath, "utf8");
  const updated = cargo.replace(/^version\s*=\s*"[^"]+"/m, `version = "${version}"`);
  fs.writeFileSync(cargoPath, updated, "utf8");
}

console.log(`Versao sincronizada com sucesso para ${version}`);
