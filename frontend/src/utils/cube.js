export const FACE_ORDER = "URFDLB";
const faceInfo = {
  U: { n: [0, 1, 0], pos: (r, c) => [c - 1, 1, r - 1], idx: p => [p[2] + 1, p[0] + 1] },
  R: { n: [1, 0, 0], pos: (r, c) => [1, 1 - r, 1 - c], idx: p => [1 - p[1], 1 - p[2]] },
  F: { n: [0, 0, 1], pos: (r, c) => [c - 1, 1 - r, 1], idx: p => [1 - p[1], p[0] + 1] },
  D: { n: [0, -1, 0], pos: (r, c) => [c - 1, -1, 1 - r], idx: p => [1 - p[2], p[0] + 1] },
  L: { n: [-1, 0, 0], pos: (r, c) => [-1, 1 - r, c - 1], idx: p => [1 - p[1], p[2] + 1] },
  B: { n: [0, 0, -1], pos: (r, c) => [1 - c, 1 - r, -1], idx: p => [1 - p[1], 1 - p[0]] },
};
const same = (a, b) => a.every((x, i) => x === b[i]);
export function parseMoves(input) { return (Array.isArray(input) ? input : input.trim().split(/\s+/)).filter(Boolean).map(token => { if (!/^[URFDLB](2|'?)$/.test(token)) throw new Error(`Invalid move: ${token}`); return token; }); }
export function invertMove(move) { const face = move[0], suffix = move.slice(1); return face + (suffix === "2" ? "2" : suffix === "'" ? "" : "'"); }
export function invertMoves(moves) { return [...moves].reverse().map(invertMove); }
export function stateFromFacelets(facelets) {
  if (!facelets || facelets.length !== 54) throw new Error("Expected 54 facelets");
  const cubies = new Map();
  FACE_ORDER.split("").forEach((face, fi) => { for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), c = i % 3, info = faceInfo[face], p = info.pos(r, c), key = p.join(","); if (!cubies.has(key)) cubies.set(key, { p, stickers: [] }); cubies.get(key).stickers.push({ n: info.n, color: facelets[fi * 9 + i] }); } });
  return [...cubies.values()];
}
export function faceletsFromState(cubies) {
  const out = Array(54).fill("?");
  for (const cubie of cubies) for (const sticker of cubie.stickers) { const face = FACE_ORDER.split("").find(f => same(faceInfo[f].n, sticker.n)); if (!face) continue; const [r, c] = faceInfo[face].idx(cubie.p); out[FACE_ORDER.indexOf(face) * 9 + r * 3 + c] = sticker.color; }
  return out.join("");
}
function turnVector(v, n) { const dot = n[0]*v[0]+n[1]*v[1]+n[2]*v[2], cross = [n[1]*v[2]-n[2]*v[1], n[2]*v[0]-n[0]*v[2], n[0]*v[1]-n[1]*v[0]]; return v.map((x, i) => Math.round(dot*n[i] - cross[i])); }
export function applyMove(cubies, move) {
  const face = move[0], n = faceInfo[face].n, turns = move.endsWith("2") ? 2 : 1, repeat = move.endsWith("'") ? 3 : turns;
  let next = cubies.map(c => ({ p: [...c.p], stickers: c.stickers.map(s => ({ n: [...s.n], color: s.color })) }));
  for (let t = 0; t < repeat; t++) next = next.map(c => { if (c.p.reduce((sum, x, i) => sum + x*n[i], 0) !== 1) return c; return { p: turnVector(c.p, n), stickers: c.stickers.map(s => ({ ...s, n: turnVector(s.n, n) })) }; });
  return next;
}
export function applyMoves(cubies, moves) { return parseMoves(moves).reduce((state, move) => applyMove(state, move), cubies); }
export function isSolved(cubies) { const f = faceletsFromState(cubies); return FACE_ORDER.split("").every((face, i) => f.slice(i*9, i*9+9) === face.repeat(9)); }
