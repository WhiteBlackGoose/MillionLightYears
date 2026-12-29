// The bundler says nothing when a file uses a name it never imported; the game
// then fails at the very moment somebody needs it. So every name is looked up here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseSync } from 'rolldown/utils';
const root = path.resolve(import.meta.dirname, '../src');
const PAGE = new Set(`window document navigator location history localStorage sessionStorage indexedDB screen innerWidth innerHeight devicePixelRatio addEventListener removeEventListener dispatchEvent requestAnimationFrame cancelAnimationFrame matchMedia getComputedStyle open close print
 Image Audio AudioContext OfflineAudioContext webkitAudioContext HTMLElement HTMLCanvasElement Element Node KeyboardEvent MouseEvent PointerEvent WheelEvent TouchEvent CustomEvent FileReader Worker OffscreenCanvas ImageData Path2D ResizeObserver MutationObserver IntersectionObserver DOMParser DOMMatrix Option IDBKeyRange IDBDatabase
 WebGLRenderingContext WebGL2RenderingContext createImageBitmap self isSecureContext DOMPoint postMessage onmessage importScripts visualViewport arguments undefined ImageBitmap XMLHttpRequest caches PerformanceObserver SpeechSynthesisUtterance speechSynthesis ClipboardItem`.split(/\s+/));
export function missing(code, name = 'x.js') {
  const out = parseSync(name, code), known = new Set(), used = new Map();
  const bind = p => { if (!p) return; if (p.type === 'Identifier') known.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach(q => bind(q.type === 'RestElement' ? q.argument : q.value)); else if (p.type === 'ArrayPattern') p.elements.forEach(bind); else if (p.type === 'AssignmentPattern') bind(p.left); else if (p.type === 'RestElement') bind(p.argument); };
  const walk = (n, parent, key) => {
    if (Array.isArray(n)) { n.forEach(q => walk(q, parent, key)); return; } if (!n || typeof n !== 'object' || typeof n.type !== 'string') return;
    if (n.type === 'VariableDeclarator') bind(n.id); else if (/Function/.test(n.type)) { if (n.id) known.add(n.id.name); (n.params?.items || n.params || []).forEach(bind); } else if (/^Class/.test(n.type) && n.id) known.add(n.id.name); else if (n.type === 'CatchClause') bind(n.param); else if (/^Import.*Specifier$/.test(n.type)) known.add(n.local.name);
    if (n.type === 'Identifier') { const plain = parent.type === 'MemberExpression' && key === 'property' && !parent.computed || /^(Property|MethodDefinition|PropertyDefinition)$/.test(parent.type) && key === 'key' && !parent.computed && !parent.shorthand || /^(Import|Export).*Specifier$/.test(parent.type) || /^(LabeledStatement|BreakStatement|ContinueStatement|MetaProperty)$/.test(parent.type); if (!plain && !used.has(n.name)) used.set(n.name, code.slice(0, n.start).split('\n').length); }
    for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k], n, k);
  };
  assert.equal(out.errors?.length || 0, 0, name + ' does not parse'); walk(out.program, {}, '');
  return [...used].filter(([k]) => !known.has(k) && !PAGE.has(k) && !(k in globalThis)).map(([k, l]) => `${name}:${l} ${k}`);
}
test('the check itself finds a missing name and leaves good code alone', () => { assert.deepEqual(missing('const a = 1; b(a, ({ c }) => c.d, { e: a });'), ['x.js:1 b']); assert.deepEqual(missing('import { q as z } from "m"; for (const [i, { j = 2 }] of z) console.log(i, j); try { z(); } catch { }'), []); });
test('no file of the game uses a name it does not know', () => {
  const bad = []; for (const f of fs.readdirSync(root, { recursive: true })) if (f.endsWith('.js')) bad.push(...missing(fs.readFileSync(path.join(root, f), 'utf8'), f)); assert.deepEqual(bad, []);
});
