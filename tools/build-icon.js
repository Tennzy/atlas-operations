// ATLAS Operations · build-icon.js
// Genera icon.ico desde favicon.svg con todos los tamaños que Windows usa.
//
// Tamaños incluidos: 16, 24, 32, 48, 64, 128, 256 px (PNG → ICO multi-resolución)
//
// Dependencias: @resvg/resvg-js, to-ico (devDeps)

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const svgPath = path.join(root, 'favicon.svg');
const icoPath = path.join(root, 'icon.ico');

const SIZES = [16, 24, 32, 48, 64, 128, 256];

let Resvg, toIco;
try {
  ({ Resvg } = require('@resvg/resvg-js'));
  toIco = require('to-ico');
} catch (e) {
  console.error('✗ Faltan dependencias. Ejecuta:');
  console.error('  npm install --save-dev @resvg/resvg-js to-ico');
  console.error('  Detalle:', e.message);
  process.exit(1);
}

if (!fs.existsSync(svgPath)) {
  console.error(`✗ No se encuentra ${svgPath}`);
  process.exit(1);
}

const svg = fs.readFileSync(svgPath);

console.log('Renderizando PNG en distintos tamaños…');
const pngs = SIZES.map(size => {
  const r = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
    background: 'rgba(0,0,0,0)',
  });
  const png = r.render().asPng();
  console.log(`  · ${size}×${size}  ${png.length.toLocaleString()} bytes`);
  return png;
});

(async () => {
  console.log('Combinando en icon.ico (multi-resolución)…');
  const ico = await toIco(pngs);
  fs.writeFileSync(icoPath, ico);
  console.log(`✓ Generado: ${icoPath}  (${ico.length.toLocaleString()} bytes)`);
})().catch(err => {
  console.error('✗ Error generando ICO:', err);
  process.exit(1);
});
