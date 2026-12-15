/**
 * @file Gives browser code the Node "Buffer" global. The .msg reader (msgreader with iconv-lite) needs it.
 * esbuild injects this export only into modules that use the free name "Buffer".
 */

export { Buffer } from 'buffer';
