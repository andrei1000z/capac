/* Strânge src/ în joc.js + stil.css, cu versiune în adresă ca telefoanele să ia mereu ultima variantă. */
import { build, transform } from 'esbuild'; import { readFileSync as r, writeFileSync as w } from 'fs'; import { createHash } from 'crypto';
const hash = s => createHash('md5').update(s).digest('hex').slice(0, 8);
const js = (await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: ['es2021', 'safari15'], write: false, legalComments: 'none', charset: 'utf8' })).outputFiles[0].text;
const css = (await transform(r('src/stil.css', 'utf8'), { loader: 'css', minify: true, target: ['chrome100', 'safari15.4'], charset: 'utf8' })).code;
w('joc.js', js); w('stil.css', css);
w('index.html', r('src/index.html', 'utf8').replace('"joc.js"', `"joc.js?v=${hash(js)}"`).replace('"stil.css"', `"stil.css?v=${hash(css)}"`));
console.log('joc.js', (js.length / 1024).toFixed(0) + ' KB', 'stil.css', (css.length / 1024).toFixed(0) + ' KB', hash(js));
