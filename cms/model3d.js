/* The 3D viewer on a bridge's page (cms/store.js opens it when someone presses "View in 3D"): a GLB model turned with the
   mouse or a finger, zoomed with the wheel or a pinch. Served by the site as store/model3d.js next to store/three.module.min.js
   (Three.js r160, MIT). It reads plain GLB files itself (one mesh, base colour and normal map), so it needs no Draco or
   meshopt decoder: the site's security policy allows no WebAssembly. Draws only while something moves or the model turns
   by itself, stops off screen, and holds still for visitors who ask for reduced motion. */
import * as THREE from "./three.module.min.js";

const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function parseGlb(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("not a GLB file");
  let at = 12, json = null, bin = null;
  while (at < buf.byteLength) {
    const len = dv.getUint32(at, true), type = dv.getUint32(at + 4, true);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, at + 8, len)));
    else if (type === 0x004e4942) bin = buf.slice(at + 8, at + 8 + len);
    at += 8 + len;
  }
  return { json, bin };
}

function accessor(g, i) {
  const a = g.json.accessors[i], v = g.json.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZES[a.type];
  const off = (v.byteOffset || 0) + (a.byteOffset || 0);
  if (v.byteStride && v.byteStride !== n * T.BYTES_PER_ELEMENT) {   // interleaved: copy out
    const out = new T(a.count * n), src = new DataView(g.bin), get = "get" + T.name.replace("Array", "");
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = src[get](off + k * v.byteStride + c * T.BYTES_PER_ELEMENT, true);
    return { array: out, size: n };
  }
  return { array: new T(g.bin, off, a.count * n), size: n };
}

async function texture(g, ref, srgb) {
  if (!ref) return null;
  const img = g.json.images[g.json.textures[ref.index].source], v = g.json.bufferViews[img.bufferView];
  const blob = new Blob([new Uint8Array(g.bin, v.byteOffset || 0, v.byteLength)], { type: img.mimeType || "image/jpeg" });
  const bmp = await createImageBitmap(blob);
  const t = new THREE.Texture(bmp);
  t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

async function build(g) {
  const group = new THREE.Group();
  for (const mesh of g.json.meshes) for (const p of mesh.primitives) {
    const geo = new THREE.BufferGeometry();
    for (const [name, attr] of [["POSITION", "position"], ["NORMAL", "normal"], ["TEXCOORD_0", "uv"]]) {
      if (p.attributes[name] === undefined) continue;
      const a = accessor(g, p.attributes[name]); geo.setAttribute(attr, new THREE.BufferAttribute(a.array, a.size));
    }
    if (p.indices !== undefined) geo.setIndex(new THREE.BufferAttribute(accessor(g, p.indices).array, 1));
    if (!geo.getAttribute("normal")) geo.computeVertexNormals();
    const m = g.json.materials ? g.json.materials[p.material || 0] : {}, pbr = (m && m.pbrMetallicRoughness) || {};
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, side: m && m.doubleSided ? THREE.DoubleSide : THREE.FrontSide });
    mat.map = await texture(g, pbr.baseColorTexture, true);
    mat.normalMap = await texture(g, m && m.normalTexture, false);
    if (pbr.baseColorFactor) mat.color.setRGB(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2]);
    group.add(new THREE.Mesh(geo, mat));
  }
  return group;
}

export async function mount(stage, url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("model " + res.status);
  const total = +res.headers.get("content-length") || 0, reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (onProgress && total) onProgress(got / total); }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  const model = await build(parseGlb(buf.buffer));

  const box = new THREE.Box3().setFromObject(model), ctr = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  model.position.sub(ctr);
  const radius = size.length() / 2;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10151f);
  scene.add(new THREE.HemisphereLight(0xf2f4ff, 0x2a2f3a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(2, 3, 2.5); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbfd4ff, 0.7); fill.position.set(-3, 1, -2); scene.add(fill);
  scene.add(model);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = "ob-3d-canvas";
  renderer.domElement.setAttribute("aria-label", "3D model: drag to turn, scroll or pinch to zoom");
  stage.appendChild(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(35, 1, radius / 50, radius * 50);

  const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const st = { az: -0.55, el: 0.32, dist: radius * 2.15, spin: !still, dirty: true, visible: true };
  const MIN = radius * 0.9, MAX = radius * 5;
  function place() {
    st.el = Math.max(-0.15, Math.min(1.35, st.el)); st.dist = Math.max(MIN, Math.min(MAX, st.dist));
    camera.position.set(st.dist * Math.cos(st.el) * Math.sin(st.az), st.dist * Math.sin(st.el), st.dist * Math.cos(st.el) * Math.cos(st.az));
    camera.lookAt(0, 0, 0);
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); st.dirty = true;
  }
  new ResizeObserver(resize).observe(stage); resize();
  new IntersectionObserver((e) => { st.visible = e[0].isIntersecting; }).observe(stage);

  const ptrs = new Map(); let pinch = 0;
  const el = renderer.domElement;
  el.style.touchAction = "none";
  el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); st.spin = false; });
  el.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    const [x, y] = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) { st.az -= (e.clientX - x) * 0.008; st.el += (e.clientY - y) * 0.006; }
    else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) st.dist *= pinch / d; pinch = d;
    }
    st.dirty = true;
  });
  const up = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = 0; };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  el.addEventListener("wheel", (e) => { e.preventDefault(); st.dist *= Math.exp(e.deltaY * 0.001); st.spin = false; st.dirty = true; }, { passive: false });
  el.addEventListener("dblclick", () => { st.az = -0.55; st.el = 0.32; st.dist = radius * 2.15; st.dirty = true; });

  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!st.visible) return;
    if (st.spin) { st.az += dt * 0.25; st.dirty = true; }
    if (!st.dirty) return;
    st.dirty = false; place(); renderer.render(scene, camera);
  });
  return { stop: () => renderer.setAnimationLoop(null) };
}
