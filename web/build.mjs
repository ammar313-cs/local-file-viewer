/**
 * @file Builds the browser part of the Local File Viewer into server/internal/assets/dist, where the Go
 * server embeds it. The build writes to a staging folder first and swaps it in only when every step passes. It also checks every bundled licence and writes LICENSES.md.
 *
 * Run: npm run build (in web/).
 */

import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import {
  ASSETS_DIR, BUFFER_SHIM, COPIED_ASSETS, COPIED_PACKAGES, DIST_DIR, ESBUILD_OPTIONS, GRAMMAR_LICENCES_FILE, NODE_MODULES, PROJECT_DIR, STAGING_DIR,
  WEB_DIR,
} from './build/build.types.mjs';
import { buildLicenceReport, buildNoticeText, describePackages, packageOfInput } from './build/licence.utils.mjs';
import { elkStubPlugin, grammarLicencePlugin } from './build/plugins.utils.mjs';

/**
 * Bundles the scripts and the styles.
 *
 * @returns {Promise<{metafile: object, excludedGrammars: Map<string, string>, elkImports: Set<string>}>} the
 * esbuild metafile and what the plugins replaced.
 * @throws {Error} when esbuild fails.
 * @complexity O(source size) time and space.
 */
async function bundle() {
  const grammarLicences = JSON.parse(fs.readFileSync(GRAMMAR_LICENCES_FILE, 'utf8')).grammars;
  const excludedGrammars = new Map();
  const elkImports = new Set();
  const buildOutput = await esbuild.build({
    ...ESBUILD_OPTIONS,
    absWorkingDir: WEB_DIR,
    entryPoints: { main: 'src/main.js', viewer: 'src/styles/viewer.css' },
    outdir: ASSETS_DIR,
    inject: [BUFFER_SHIM],
    plugins: [elkStubPlugin(elkImports), grammarLicencePlugin(grammarLicences, excludedGrammars)],
  });
  return { metafile: buildOutput.metafile, excludedGrammars, elkImports };
}

/**
 * Copies the pdf.js worker, fonts, maps and decoders, the sql.js WebAssembly file, and the page shell.
 *
 * @returns {number} the number of copied entries.
 * @complexity O(total bytes) time, O(1) extra space.
 */
function copyStaticFiles() {
  COPIED_ASSETS.forEach(([source, target]) => {
    fs.cpSync(path.join(NODE_MODULES, source), path.join(ASSETS_DIR, target), { recursive: true });
  });
  fs.copyFileSync(path.join(WEB_DIR, 'src', 'index.html'), path.join(STAGING_DIR, 'index.html'));
  return COPIED_ASSETS.length + 1;
}

/**
 * Checks the licences of every bundled and copied package and writes the reports.
 *
 * @param {object} metafile - the esbuild metafile.
 * @param {Map<string, string>} excludedGrammars - the replaced grammars.
 * @returns {number} the number of packages checked.
 * @throws {Error} when a package has no permissive licence choice, or when elkjs code is in the bundle.
 * @complexity O(inputs + packages) time and space.
 */
function checkLicences(metafile, excludedGrammars) {
  const inputs = Object.keys(metafile.inputs);
  const names = [...inputs.map(packageOfInput).filter(Boolean), ...COPIED_PACKAGES];
  if (names.includes('elkjs')) {
    throw new Error('elkjs code is in the bundle; the stub plugin did not catch an import.');
  }
  const packages = describePackages(names);
  const blocked = packages.filter((described) => described.choice === null);
  if (blocked.length > 0) {
    throw new Error(`Packages without a permissive licence: ${blocked.map((described) => `${described.name} (${described.expression})`).join(', ')}`);
  }
  const grammars = [...excludedGrammars].sort().map(([name, licence]) => `\`${name}\` (${licence})`);
  fs.writeFileSync(path.join(PROJECT_DIR, 'LICENSES.md'), buildLicenceReport(packages, grammars));
  fs.writeFileSync(path.join(ASSETS_DIR, 'THIRD_PARTY_NOTICES.txt'), buildNoticeText(packages));
  return packages.length;
}

/**
 * Replaces the embedded folder with the finished build.
 *
 * @returns {string} the path of the embedded folder.
 * @businessLogic It runs only after the bundle, the copies and the licence check pass. Until then the last good
 * build stays in place, so the Go server still compiles.
 * @complexity O(1) time and space; two renames in one folder.
 */
function publishBuild() {
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.renameSync(STAGING_DIR, DIST_DIR);
  return DIST_DIR;
}

/**
 * Runs the build and prints a short summary.
 *
 * @returns {Promise<void>}
 * @complexity O(source size) time and space.
 */
async function main() {
  const startedAt = Date.now();
  try {
    fs.rmSync(STAGING_DIR, { recursive: true, force: true });
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
    const { metafile, excludedGrammars, elkImports } = await bundle();
    const copied = copyStaticFiles();
    const packages = checkLicences(metafile, excludedGrammars);
    publishBuild();
    const outputs = Object.entries(metafile.outputs);
    const mainBytes = outputs.find(([file]) => file.endsWith('/main.js'))?.[1].bytes || 0;
    const totalBytes = outputs.reduce((sum, [, output]) => sum + output.bytes, 0);
    process.stdout.write(`build ok in ${Date.now() - startedAt} ms: ${outputs.length} outputs, main.js ${mainBytes} B, `
      + `all outputs ${totalBytes} B, ${copied} copied entries, ${packages} packages checked, `
      + `${excludedGrammars.size} grammars replaced, ${elkImports.size} ELK imports replaced\n`);
  } catch (error) {
    process.stderr.write(`build failed: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}

await main();
