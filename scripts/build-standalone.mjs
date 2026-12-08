// Gera um único arquivo HTML que funciona com duplo clique, sem servidor.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';

const result = await build({
  entryPoints: ['src/main.jsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  jsx: 'automatic',
  charset: 'utf8',
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
  outdir: 'out',
  write: false,
});
const get = (ext) => result.outputFiles.find((f) => f.path.endsWith(ext)).text;
const js = get('.js').replace(/<\/script/gi, '<\\/script');
const head = '<title>PMMG Tracker</title>';
const body = `<style>${get('.css')}</style>\n<div id="root"></div>\n<script>${js}</script>`;

mkdirSync('dist-standalone', { recursive: true });
writeFileSync(
  'dist-standalone/PMMG Tracker.html',
  `<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${head}</head><body>\n${body}\n</body></html>\n`,
);
// Versão sem esqueleto HTML, usada para publicação em hospedagens que já o fornecem.
writeFileSync('dist-standalone/pagina.html', `${head}\n${body}\n`);
console.log('Gerado: dist-standalone/PMMG Tracker.html');
