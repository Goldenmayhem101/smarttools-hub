// Loads a tool group file in Node (same realm) with a stub window so pure functions in ST.lib can be tested.
import fs from 'node:fs';
export function loadGroup(name, extra = {}) {
  const ST = { register() {}, lib: {}, h() {}, f: {}, cur: 'USD' };
  const win = { ST, ...extra };
  const code = fs.readFileSync(new URL(`../assets/tools/${name}.js`, import.meta.url), 'utf8');
  const keys = Object.keys(extra);
  new Function('window', ...keys, code)(win, ...keys.map(k => extra[k]));
  return ST.lib;
}
