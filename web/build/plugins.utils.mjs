/**
 * @file Owns the esbuild plugins that keep non-permissive code out of the bundle.
 */

import fs from 'node:fs';
import {
  ELK_IMPORT_PATTERN, ELK_STUB_SOURCE, GRAMMAR_FILE_PATTERN, PERMISSIVE_GRAMMAR_LICENCES, VERIFIED_GRAMMAR_GRANTS,
} from './build.types.mjs';

/**
 * Makes the plugin that replaces the ELK layout package with a stub.
 *
 * @param {Set<string>} replaced - receives each replaced import path, for the build check.
 * @returns {object} the esbuild plugin.
 * @complexity O(1) time and space for each import.
 */
export function elkStubPlugin(replaced) {
  return {
    name: 'elk-stub',
    /**
     * Sends each ELK import to the stub namespace.
     *
     * @param {object} build - the esbuild plugin build object.
     * @complexity O(1) time, O(1) space.
     */
    setup(build) {
      build.onResolve({ filter: ELK_IMPORT_PATTERN }, (args) => {
        replaced.add(args.path);
        return { path: args.path, namespace: 'elk-stub' };
      });
      build.onLoad({ filter: /.*/, namespace: 'elk-stub' }, () => ({ contents: ELK_STUB_SOURCE, loader: 'js' }));
    },
  };
}

/**
 * Makes the plugin that replaces each code grammar without a permissive licence by an empty grammar list.
 *
 * @param {Record<string, {license: string}>} grammarLicences - the licence of each grammar by name.
 * @param {Map<string, string>} excluded - receives each replaced grammar name with its licence.
 * @returns {object} the esbuild plugin.
 * @businessLogic Alias files (they start with "Alias") and the index pass. A grammar that the licence data
 * does not list is replaced too, because its licence is unknown.
 * @complexity O(file size) time and space for each grammar file.
 */
export function grammarLicencePlugin(grammarLicences, excluded) {
  return {
    name: 'grammar-licences',
    /**
     * Checks each grammar file when esbuild loads it.
     *
     * @param {object} build - the esbuild plugin build object.
     * @complexity O(1) time, O(1) space; the work is in the load hook.
     */
    setup(build) {
      build.onLoad({ filter: GRAMMAR_FILE_PATTERN }, (args) => {
        const name = GRAMMAR_FILE_PATTERN.exec(args.path)[1];
        const source = fs.readFileSync(args.path, 'utf8');
        const licence = grammarLicences[name]?.license || 'NOT LISTED';
        const isPassThrough = name === 'index' || source.startsWith('/* Alias');
        const isAllowed = PERMISSIVE_GRAMMAR_LICENCES.has(licence) || VERIFIED_GRAMMAR_GRANTS.has(name);
        if (isPassThrough || isAllowed) {
          return { contents: source, loader: 'js' };
        }
        excluded.set(name, licence);
        return { contents: 'export default []', loader: 'js' };
      });
    },
  };
}
