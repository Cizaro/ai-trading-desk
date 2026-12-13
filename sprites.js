// Pixel-art critters, one per AI writer. Grid chars:
// . empty  B body  D body shade  H hat  E eye  A antenna  S symbol (accent)  W white
export const SPRITES = {
  kimi: { hat: "#c9b8ff", sym: "#e8e0ff", grid: [ // moon antenna, round body, four legs
    "......SS.....", ".....S.......", "......SS.....", "......A......", "......A......",
    "....HHHHH....", "...HHHHHHH...", "..BBBBBBBBB..", "..BBEBBBEBB..", ".BBBEBBBEBBB.",
    ".BBBBBBBBBBB.", "..BBBBBBBBB..", "..BB.B.B.BB..", "..B..B.B..B.."] },
  glm: { hat: "#9cc4ff", sym: "#ffffff", grid: [ // hexagon helmet, visor eye, arms out
    ".....HHH.....", "....HHHHH....", "...HHHSHHH...", "....HHHHH....", "..BBBBBBBBB..",
    "..BEEEEEEEB..", "BBBBBBBBBBBBB", "B.BBBBBBBBB.B", "..BBBDDDBBB..", "..BBBBBBBBB..",
    "...BB...BB...", "...BB...BB...", "..BBB...BBB.."] },
  deepseek: { hat: "#9fb2ff", sym: "#bfe3ff", grid: [ // whale with spout, tail, fins
    "...S.S.......", "....S........", "....A........", "..BBBBBBB....", ".BBBBBBBBB..B",
    "BBBEBBBBBBBBB", "BBBBBBBBBBBB.", "BWWWWBBBBBB..", ".WWWWWWBBB...", "..B.....B....",
    ".BB.....BB..."] },
  minimax: { hat: "#ffb3c8", sym: "#ffe066", grid: [ // zigzag crown, big eyes, arms up
    ".S.S.S.S.S.S.", ".HSHSHSHSHSH.", ".HHHHHHHHHHH.", "B.BBBBBBBBB.B", "B.BEEBBBEEB.B",
    "BBBEEBBBEEBBB", "..BBBBBBBBB..", "..BBBWWWBBB..", "..BBBBBBBBB..", "..B.B...B.B..",
    "..B.B...B.B.."] },
  gptoss: { hat: "#7fe0c3", sym: "#ffffff", grid: [ // twin antennae, boxy, mouth grille
    "..S.......S..", "..A.......A..", "...A.....A...", "..HHHHHHHHH..", "..BBBBBBBBB..",
    "..BEEBBBEEB..", "..BBBBBBBBB..", "..BWBWBWBWB..", "..BBBBBBBBB..", "DDBBBBBBBBBDD",
    "...BBB.BBB...", "...BBB.BBB..."] },
  qwen: { hat: "#ffc77a", sym: "#fff2a8", grid: [ // cat ears, spark, tail
    "......S......", ".....SSS.....", "......S......", "..H.......H..", "..HH.....HH..",
    "..BBBBBBBBB..", "..BEBBBBBEB..", "..BBBBWBBBB..", "..BBBBBBBBB.B", ".BBBBBBBBBBB.",
    "..BBBBBBBBB..", "..B.B...B.B..", "..B.B...B.B.."] },
  gemini: { hat: "#a8c7ff", sym: "#ffe9a8", grid: [ // twin star tips, tall two-tone body
    "..S.......S..", ".SSS.....SSS.", "..S.......S..", "..A.......A..", "...HHHHHHH...",
    "...BBBBBBB...", "...BEBBBEB...", "...BBBBBBB...", "...BBBDDDD...", "..BBBBDDDDD..",
    "...BBBDDDD...", "...BBBDDDD...", "....B...D....", "...BB...DD..."] },
  gpt4omini: { hat: "#8ef0be", sym: "#ffffff", grid: [ // small, one antenna ball
    "......S......", "......A......", "....HHHHH....", "....BBBBB....", "....BEBEB....",
    "...BBBBBBB...", "....BBBBB....", "....B...B...."] },
};
const FALLBACK = SPRITES.kimi;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `rgb(${c.join(",")})`;
}
export function palette(w) {
  const s = SPRITES[w.id] || FALLBACK;
  return { B: w.color, D: shade(w.color, 0.7), H: s.hat, E: "#0b0e14", A: "#9aa0ab", S: s.sym, W: "#f5f5f5" };
}
export function grid(w) {
  const g = (SPRITES[w.id] || FALLBACK).grid, cols = Math.max(...g.map((r) => r.length));
  return g.map((r) => r.padEnd(cols, "."));
}
export function pixelSVG(w, size = 44, toneColor = "#5d606b") {
  const g = grid(w), p = palette(w), rows = g.length, cols = g[0].length, dim = Math.max(rows, cols) + 2;
  const ox = (dim - cols) / 2, oy = (dim - rows) / 2;
  let rects = "";
  g.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch !== ".") rects += `<rect x="${x + ox}" y="${y + oy}" width="1.02" height="1.02" fill="${p[ch]}"${ch === "S" ? ' class="sym"' : ch === "E" ? ' class="eye"' : ""}/>`;
  }));
  return `<svg class="px" width="${size}" height="${size}" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges" aria-label="${w.name}">
    <rect x="0" y="0" width="${dim}" height="${dim}" rx="2" fill="#0b0e14" stroke="${toneColor}" stroke-width=".5"/><g class="bob">${rects}</g></svg>`;
}
export function pixelCanvas(w, scale = 12) {
  const g = grid(w), p = palette(w), c = document.createElement("canvas");
  c.width = g[0].length * scale; c.height = g.length * scale; const x = c.getContext("2d");
  g.forEach((r, yy) => [...r].forEach((ch, xx) => { if (ch !== ".") { x.fillStyle = p[ch]; x.fillRect(xx * scale, yy * scale, scale, scale); } }));
  return c;
}
