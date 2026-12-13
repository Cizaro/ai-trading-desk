// three.js arena: one glowing pod per AI writer; pod height = its average R on unseen data.
import * as THREE from "three";
import { pixelCanvas } from "./sprites.js";

function label(text, sub, color) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 96; const g = c.getContext("2d");
  g.fillStyle = "rgba(19,23,34,.85)"; g.beginPath(); g.roundRect(8, 8, 240, 80, 14); g.fill();
  g.strokeStyle = color; g.lineWidth = 3; g.stroke();
  g.fillStyle = "#fff"; g.font = "bold 30px Segoe UI, sans-serif"; g.textAlign = "center"; g.fillText(text, 128, 46);
  g.fillStyle = sub.startsWith("+") ? "#26a69a" : sub.startsWith("-") ? "#ef5350" : "#9aa0ab"; g.font = "24px Segoe UI, sans-serif"; g.fillText(sub, 128, 76);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(2.4, 0.9, 1); return s;
}

export function arena(canvas, writers, onPick) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x0b0e14, 14, 34);
  const cam = new THREE.PerspectiveCamera(45, 2, 0.1, 100);
  scene.add(new THREE.AmbientLight(0x8890a0, 0.7));
  const key = new THREE.PointLight(0xf2b632, 60, 30); key.position.set(0, 8, 0); scene.add(key);
  const grid = new THREE.GridHelper(40, 40, 0x2a2e39, 0x161a24); scene.add(grid);

  // background: slowly scrolling field of candlesticks
  const candles = new THREE.Group(); scene.add(candles);
  for (let i = 0; i < 140; i++) {
    const up = Math.random() > 0.47, h = 0.3 + Math.random() * 1.8;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, h, 0.18), new THREE.MeshBasicMaterial({ color: up ? 0x26a69a : 0xef5350, transparent: true, opacity: 0.35 }));
    const a = Math.random() * Math.PI * 2, d = 11 + Math.random() * 9; m.position.set(Math.cos(a) * d, h / 2 + Math.random() * 2, Math.sin(a) * d);
    m.userData.v = 0.2 + Math.random() * 0.6; candles.add(m);
  }

  // pods
  const pods = [], n = writers.length, rad = Math.max(3, n * 0.75);
  writers.forEach((w, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const v = w.check?.avgR, hgt = v == null ? 0.25 : Math.max(0.25, 1.2 + v * 12), col = new THREE.Color(w.color);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.15, 40), new THREE.MeshStandardMaterial({ color: 0x1a1f2b, metalness: 0.6, roughness: 0.4 }));
    base.position.set(x, 0.075, z); scene.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.03, 8, 60), new THREE.MeshBasicMaterial({ color: v == null ? 0x5d606b : v > 0 ? 0x26a69a : 0xef5350 }));
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.16, z); scene.add(ring);
    const col3 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, hgt, 32), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, transparent: true, opacity: 0.85 }));
    col3.position.set(x, 0.15 + hgt / 2, z); col3.scale.y = 0.01; scene.add(col3);
    const pc = pixelCanvas(w), tex = new THREE.CanvasTexture(pc); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter;
    const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex })); orb.scale.set(1.5, 1.5 * pc.height / pc.width, 1);
    orb.position.set(x, 0.15 + hgt + 0.85, z); scene.add(orb);
    const lab = label(w.name, v == null ? w.status : (v > 0 ? "+" : "") + v.toFixed(3) + "R", w.color);
    lab.position.set(x, 0.15 + hgt + 2.1, z); scene.add(lab);
    for (const o of [base, col3, orb]) o.userData.id = w.id;
    pods.push({ col3, orb, lab, hgt, phase: i });
  });

  // camera orbit (auto + drag)
  let ang = 0.6, elev = 0.42, dist = rad * 2.3 + 6, dragging = null, auto = true;
  canvas.onpointerdown = (e) => (dragging = { x: e.clientX, y: e.clientY, a: ang, e: elev, moved: false });
  canvas.onpointermove = (e) => { if (!dragging) return; const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) { dragging.moved = true; auto = false; }
    ang = dragging.a - dx * 0.008; elev = Math.min(1.2, Math.max(0.12, dragging.e + dy * 0.005)); };
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  canvas.onpointerup = (e) => { const was = dragging; dragging = null; if (was && was.moved) return;
    const b = canvas.getBoundingClientRect(); ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ptr, cam); const hit = ray.intersectObjects(scene.children.filter((o) => o.userData.id)).find((h) => h.object.userData.id); if (hit) onPick(hit.object.userData.id); };
  canvas.onwheel = (e) => { e.preventDefault(); dist = Math.min(40, Math.max(6, dist * (e.deltaY > 0 ? 1.08 : 0.92))); };

  const clock = new THREE.Clock(); let alive = true;
  function frame() {
    if (!alive || !canvas.isConnected) { r.dispose(); return; }
    const t = clock.getElapsedTime(), b = canvas.getBoundingClientRect();
    if (canvas.width !== Math.floor(b.width * devicePixelRatio)) { r.setPixelRatio(devicePixelRatio); r.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); }
    if (auto) ang += 0.0025;
    cam.position.set(Math.cos(ang) * dist * Math.cos(elev), dist * Math.sin(elev) + 1, Math.sin(ang) * dist * Math.cos(elev)); cam.lookAt(0, 1.4, 0);
    for (const p of pods) {
      p.col3.scale.y += (1 - p.col3.scale.y) * 0.04;
      p.orb.position.y = 0.15 + p.hgt + 0.85 + Math.sin(t * 1.6 + p.phase) * 0.12;
    }
    candles.rotation.y = t * 0.02;
    for (const m of candles.children) { m.position.y += m.userData.v * 0.004; if (m.position.y > 5) m.position.y = 0; }
    key.intensity = 55 + Math.sin(t * 2) * 8;
    r.render(scene, cam); requestAnimationFrame(frame);
  }
  frame();
  return () => (alive = false);
}
