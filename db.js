// ATLAS Operations · db.js (Node main process)
// Conexión SQLite. La BD vive en `data/atlas.db` junto al .exe (portable).
// El cliente puede mover toda la carpeta `data/` a un servidor o a otra ruta
// y configurarla desde Ajustes.

const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

let db = null;
let dbPath = null;

function defaultDataDir() {
  // Junto al .exe en producción; junto a main.js en dev
  const isPackaged = process.argv[0].toLowerCase().endsWith('.exe') &&
                     !process.argv[0].toLowerCase().endsWith('electron.exe');
  if (isPackaged) {
    return path.join(path.dirname(process.execPath), 'data');
  }
  return path.join(__dirname, 'data');
}

function configFile() {
  return path.join(defaultDataDir(), 'atlas.config.json');
}

function readConfig() {
  try {
    const f = configFile();
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (_e) {}
  return {};
}

function writeConfig(cfg) {
  const dir = defaultDataDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(cfg, null, 2));
}

// Resuelve la ruta efectiva de la DB:
//   1) Override explícito (config.dbPath)
//   2) data/atlas.db junto al .exe
function resolveDbPath() {
  const cfg = readConfig();
  if (cfg.dbPath && typeof cfg.dbPath === 'string') return cfg.dbPath;
  return path.join(defaultDataDir(), 'atlas.db');
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ============== INIT / SCHEMA ==============
function init() {
  const target = resolveDbPath();
  ensureDir(target);
  // Crear el README la primera vez si la carpeta data está vacía
  ensureReadme();
  db = new Database(target);
  dbPath = target;
  // PRAGMAs útiles
  db.pragma('journal_mode = WAL');         // mejor concurrencia y rendimiento
  db.pragma('synchronous = NORMAL');       // balance durabilidad/velocidad
  db.pragma('foreign_keys = ON');
  // Esquema mínimo: kv_store estilo clave/valor JSON-encoded.
  // Cada entidad de PP se guarda como una entrada (`refs`, `stock`, `users`…).
  // En el futuro migraremos cada entidad a su propia tabla SQL.
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv_store (
      key        TEXT PRIMARY KEY NOT NULL,
      value      TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      ts         INTEGER NOT NULL,
      username   TEXT,
      action     TEXT NOT NULL,
      details    TEXT
    );
    CREATE TABLE IF NOT EXISTS schema_version (
      version    INTEGER PRIMARY KEY
    );
    INSERT OR IGNORE INTO schema_version (version) VALUES (1);
  `);
  return { dbPath: target };
}

function ensureReadme() {
  const dir = defaultDataDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const readme = path.join(dir, 'README.txt');
  if (fs.existsSync(readme)) return;
  fs.writeFileSync(readme, `ATLAS Operations · Carpeta de datos
==========================================

Esta carpeta contiene la base de datos de tu instalación de
ATLAS Operations.

Archivos principales:
  · atlas.db                 SQLite, datos de la aplicación
  · atlas.config.json        Configuración (ruta de la BD si se ha movido)
  · backups/                 Copias de seguridad automáticas (.json)

Si quieres mover la base de datos a un servidor o a otra ruta:

  1. Cierra ATLAS Operations.
  2. Copia la carpeta 'data/' completa al destino (ej. \\\\servidor\\atlas\\data).
  3. Abre Ajustes > Base de datos > "Cambiar ruta…" y selecciona el nuevo
     'atlas.db'. La aplicación recordará la nueva ubicación al reiniciarse.

Compartir entre varios PCs (red):
  · Si varios usuarios van a acceder al mismo atlas.db a través de un
    recurso de red, asegúrate de que tienen permisos de lectura/escritura.
  · SQLite soporta accesos concurrentes pero los escritores se serializan.
    Para >5 usuarios concurrentes con muchas escrituras, considera migrar
    a PostgreSQL (planificado para v2).

Backup manual:
  · Cierra ATLAS Operations.
  · Copia 'atlas.db' a otra ubicación.
  · La app también guarda copias diarias en 'backups/' automáticamente.

© 2026 RG Labs · Tarragona
`, 'utf8');
}

// ============== KV API ==============
function getKey(key) {
  const row = db.prepare('SELECT value FROM kv_store WHERE key = ?').get(key);
  return row ? row.value : null;
}

function setKey(key, value) {
  const ts = Date.now();
  db.prepare(`
    INSERT INTO kv_store (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, value, ts);
}

function removeKey(key) {
  db.prepare('DELETE FROM kv_store WHERE key = ?').run(key);
}

function getAll() {
  const rows = db.prepare('SELECT key, value FROM kv_store').all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

function setMany(entries) {
  const ts = Date.now();
  const stmt = db.prepare(`
    INSERT INTO kv_store (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);
  const tx = db.transaction((rows) => {
    for (const [k, v] of rows) stmt.run(k, v, ts);
  });
  tx(entries);
}

// ============== AUDIT ==============
function logAudit({ username, action, details }) {
  db.prepare('INSERT INTO audit_log (ts, username, action, details) VALUES (?, ?, ?, ?)')
    .run(Date.now(), username || null, action, details ? JSON.stringify(details) : null);
}

// ============== UTIL / META ==============
function info() {
  const ks = db.prepare('SELECT COUNT(*) AS n FROM kv_store').get();
  const al = db.prepare('SELECT COUNT(*) AS n FROM audit_log').get();
  const sz = fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0;
  return {
    dbPath,
    keys: ks.n,
    auditEntries: al.n,
    sizeBytes: sz,
  };
}

function close() {
  if (db) { db.close(); db = null; }
}

function changeDbPath(newPath) {
  // Cierra la actual, escribe config con nueva ruta, abre nueva.
  if (!newPath) throw new Error('Ruta vacía');
  const target = path.resolve(newPath);
  ensureDir(target);
  close();
  writeConfig({ ...readConfig(), dbPath: target });
  return init();
}

function backup(targetFile) {
  if (!db) throw new Error('DB no inicializada');
  const dir = path.dirname(targetFile);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return db.backup(targetFile);
}

// Auto-backup diario: copia atlas.db a data/backups/atlas-YYYY-MM-DD-HH-MM.db
// Conserva las últimas 7 copias y borra las más antiguas.
async function autoBackup() {
  if (!db || !dbPath) return { ok: false, error: 'DB no inicializada' };
  const baseDir = path.dirname(dbPath);
  const backupsDir = path.join(baseDir, 'backups');
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });

  // ¿Hace falta hacer backup hoy? Última copia < 24h → skip
  const existing = fs.readdirSync(backupsDir)
    .filter(f => f.startsWith('atlas-') && f.endsWith('.db'))
    .map(f => ({ name: f, mtime: fs.statSync(path.join(backupsDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);

  if (existing.length > 0 && (Date.now() - existing[0].mtime) < 22 * 3600000) {
    return { ok: true, skipped: true, lastBackup: new Date(existing[0].mtime).toISOString() };
  }

  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const target = path.join(backupsDir, `atlas-${stamp}.db`);
  await db.backup(target);

  // Limpieza: mantener solo las 7 últimas
  const updated = fs.readdirSync(backupsDir)
    .filter(f => f.startsWith('atlas-') && f.endsWith('.db'))
    .map(f => ({ name: f, mtime: fs.statSync(path.join(backupsDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  let purged = 0;
  for (const f of updated.slice(7)) {
    try { fs.unlinkSync(path.join(backupsDir, f.name)); purged++; } catch (_e) {}
  }
  return { ok: true, file: target, purged };
}

module.exports = {
  init, close,
  getKey, setKey, removeKey, getAll, setMany,
  logAudit, info, changeDbPath, backup, autoBackup,
  defaultDataDir, resolveDbPath,
};
