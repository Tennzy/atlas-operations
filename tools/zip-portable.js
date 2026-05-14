// ATLAS Operations · zip-portable.js
// Empaqueta `dist/ATLAS Operations-win32-x64/` en un zip distribuible.
// Usa PowerShell Compress-Archive para no añadir más dependencias.

const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const distDir = path.join(root, 'dist');
const srcDir  = path.join(distDir, 'ATLAS Operations-win32-x64');

if (!fs.existsSync(srcDir)) {
  console.error(`✗ No se encuentra ${srcDir}. Ejecuta primero: npm run package`);
  process.exit(1);
}

const zipName = `ATLAS-Operations-${pkg.version}-windows-x64.zip`;
const zipPath = path.join(distDir, zipName);

if (fs.existsSync(zipPath)) {
  console.log(`Sustituyendo zip anterior: ${zipName}`);
  fs.unlinkSync(zipPath);
}

console.log(`Comprimiendo ${path.basename(srcDir)} → ${zipName}`);
const cmd = `powershell -NoProfile -Command "Compress-Archive -Path '${srcDir}\\*' -DestinationPath '${zipPath}' -CompressionLevel Optimal"`;
execSync(cmd, { stdio: 'inherit' });
const stats = fs.statSync(zipPath);
console.log(`✓ Zip creado: ${zipPath}`);
console.log(`  Tamaño: ${(stats.size / (1024 * 1024)).toFixed(1)} MB`);
