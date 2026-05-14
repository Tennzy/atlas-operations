// ATLAS Operations · set-version-today.js
// Actualiza package.json con la versión correspondiente al día de hoy
// en formato AÑO2.MES.DÍA (ej. 26.5.10). En la UI se muestra como V26.05.10.

const fs = require('fs');
const path = require('path');

const pkgPath = path.join(__dirname, '..', 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

const d = new Date();
const yy = d.getFullYear() - 2000;   // 26 para 2026
const mm = d.getMonth() + 1;          // 1..12
const dd = d.getDate();               // 1..31

const semver = `${yy}.${mm}.${dd}`;
pkg.version = semver;

fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

const display = `V${String(yy).padStart(2,'0')}.${String(mm).padStart(2,'0')}.${String(dd).padStart(2,'0')}`;
console.log(`✓ Versión actualizada: ${semver}  (display: ${display})`);
