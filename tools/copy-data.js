// ATLAS Operations · copy-data.js
// Tras `electron-packager`, crea una carpeta `data/` junto al .exe del build
// con un README de instrucciones para el cliente.

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const distApp = path.join(root, 'dist', 'ATLAS Operations-win32-x64');
const targetDataDir = path.join(distApp, 'data');

if (!fs.existsSync(distApp)) {
  console.error(`✗ No existe ${distApp}. Ejecuta primero electron-packager.`);
  process.exit(1);
}
if (!fs.existsSync(targetDataDir)) fs.mkdirSync(targetDataDir, { recursive: true });

const readme = `ATLAS Operations · Carpeta de datos
==========================================

Esta carpeta contiene la base de datos de tu instalación de
ATLAS Operations.

Archivos principales:
  · atlas.db                 SQLite, datos de la aplicación (se crea al
                             iniciar la app por primera vez)
  · atlas.config.json        Configuración (ruta del DB si lo has movido)
  · backups/                 Copias de seguridad opcionales

Si quieres mover la base de datos a un servidor o a otra ruta:

  1. Cierra ATLAS Operations.
  2. Copia la carpeta 'data/' completa al destino
     (por ejemplo: \\\\servidor\\atlas\\data).
  3. Abre Ajustes > Base de datos > "Cambiar ubicación..." y selecciona
     el nuevo 'atlas.db'. La aplicación recordará la nueva ubicación al
     reiniciarse.

Compartir entre varios PCs (red):
  · Si varios usuarios van a acceder al mismo atlas.db a través de un
    recurso de red, asegúrate de que tienen permisos de lectura/escritura.
  · SQLite soporta accesos concurrentes pero los escritores se serializan.
    Para >5 usuarios concurrentes con muchas escrituras, considera migrar
    a PostgreSQL (planificado para v2).

Backup:
  · Cierra ATLAS Operations o usa el botón "Copia de seguridad" desde
    Ajustes > Base de datos.
  · El fichero atlas.db es directamente copiable.

Contacto: RG Labs · Tarragona · 2026
`;

fs.writeFileSync(path.join(targetDataDir, 'README.txt'), readme, 'utf8');
console.log(`✓ Carpeta data/ creada junto al .exe con README.txt`);
console.log(`  ${targetDataDir}`);
