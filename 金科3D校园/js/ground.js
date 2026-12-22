/* 地面（卫星反演地被）、水系、OSM 真实道路/步道/桥、停车场 */
(function (J) {
  'use strict';
  const PI = Math.PI, D = window.CAMPUS_DATA, M = window.CAMPUS_META, O = window.CAMPUS_OSM;
  J.roadSamples = [];
  J.waterRings = [];

  // ================= 卫星反演地被 =================
  function initLC() {
    const L = window.CAMPUS_LANDCOVER;
    const bin = atob(L.b);
    const data = new Uint8Array(L.cols * L.rows);
    for (let i = 0; i < data.length; i++) data[i] = bin.charCodeAt(i);
    J.LC = { x0: L.x0, z0: L.z0, cs: L.cs, cols: L.cols, rows: L.rows, data };
  }
  J.lcAt = function (x, z) {
    const L = J.LC; const c = Math.floor((x - L.x0) / L.cs), r = Math.floor((z - L.z0) / L.cs);
    if (c < 0 || r < 0 || c >= L.cols || r >= L.rows) return null;
    const v = L.data[r * L.cols + c];
    return { ts: v >> 4, cover: v & 15 };
  };
  function makeLandcoverTexture() {
    const L = J.LC, cols = L.cols, rows = L.rows, CS = L.cs, PX = 8;
    const CW = cols * PX, CH = rows * PX, mpp = CS / PX;
    const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(CW, CH), data = img.data;
    function h2(a, b, s) { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s || 1, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
    const mix = (a, b, t) => a + (b - a) * t;
    const clampB = v => v < 0 ? 0 : v > 255 ? 255 : v;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const v = L.data[r * cols + c]; const ts = (v >> 4) / 15, cover = v & 15;
      const kTree = J.clamp(ts * 1.06, 0, 1);
      const patch = h2(c >> 1, r >> 1, 7);
      for (let yy = 0; yy < PX; yy++) {
        const py = r * PX + yy, wz = L.z0 + py * mpp;
        let o = (py * CW + c * PX) * 4;
        for (let xx = 0; xx < PX; xx++, o += 4) {
          const px = c * PX + xx, wx = L.x0 + px * mpp;
          let R, G, B;
          if (cover === 0) {
            // 铺装：约 3.2m 石板 + 勾缝（卫星判定的广场 / 人行道 / 硬地）
            const tx = Math.floor(wx / 3.2), tz = Math.floor(wz / 3.2);
            const fx = wx / 3.2 - tx, fz = wz / 3.2 - tz;
            let base = 149 + h2(tx, tz, 11) * 10;
            if (fx < 0.06 || fz < 0.06) base -= 22;
            const n = (h2(px, py, 3) - 0.5) * 7;
            R = base + 4 + n; G = base + 1 + n; B = base - 5 + n * 0.8;
          } else if (cover === 1) {
            // 草坪
            R = mix(132, 147, patch); G = mix(184, 195, patch); B = mix(102, 107, patch);
            const n = (h2(px, py, 5) - 0.5) * 14; R += n; G += n * 1.1; B += n * 0.6;
          } else if (cover === 3) {
            // 枯草 / 稀疏草地（橄榄绿，不再像黄土）
            R = mix(158, 177, patch); G = mix(181, 190, patch); B = mix(108, 123, patch);
            const n = (h2(px, py, 6) - 0.5) * 14; R += n; G += n; B += n * 0.6;
          } else if (cover === 4) {
            // 裸土（仅卫星判定为红棕 / 黄褐土的位置）
            R = mix(176, 190, patch); G = mix(146, 159, patch); B = mix(108, 120, patch);
            const n = (h2(px, py, 8) - 0.5) * 18; R += n; G += n * 0.9; B += n * 0.7;
          } else {
            // cover 2：树冠下的草地
            R = mix(120, 134, patch); G = mix(168, 182, patch); B = mix(95, 103, patch);
            const n = (h2(px, py, 9) - 0.5) * 13; R += n; G += n; B += n * 0.6;
          }
          if (kTree > 0.02) { R += (84 - R) * kTree; G += (134 - G) * kTree; B += (78 - B) * kTree; }
          data[o] = clampB(R); data[o + 1] = clampB(G); data[o + 2] = clampB(B); data[o + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const W = cols * L.cs, H = rows * L.cs;
    tex.repeat.set(1 / W, 1 / H);
    tex.offset.set(-L.x0 / W, (L.z0 + H) / H);
    tex.anisotropy = 8;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  // ================= 纹理 =================
  function makeGrassTex() {
    return J.canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#8ebd6d'; ctx.fillRect(0, 0, w, h);
      const r = J.rng(11);
      for (let i = 0; i < 380; i++) {
        const x = r() * w, y = r() * h, s = 1 + r() * 2.6;
        ctx.fillStyle = ['rgba(126,176,98,0.5)', 'rgba(108,158,86,0.4)', 'rgba(158,198,122,0.46)', 'rgba(98,148,82,0.28)'][Math.floor(r() * 4)];
        ctx.beginPath(); ctx.ellipse(x, y, s * 1.8, s, r() * PI, 0, PI * 2); ctx.fill();
      }
    }, { repeat: [6000 / 26, 6000 / 26], aniso: 8 });
  }
  function makeAsphaltTex(centerDash) {
    return J.canvasTexture(128, 1024, (ctx, w, h) => {
      ctx.fillStyle = '#515b6c'; ctx.fillRect(0, 0, w, h);
      const r = J.rng(5);
      for (let i = 0; i < 520; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)'; ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 2 + r() * 3); }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(w * 0.055, 0, w * 0.018, h); ctx.fillRect(w * 0.927, 0, w * 0.018, h);
      if (centerDash) {
        ctx.fillStyle = 'rgba(255,236,190,0.78)';
        // 20m 一个循环：2.6m 线 + 7.4m 空
        ctx.fillRect(w * 0.487, h * 0.03, w * 0.016, h * 0.125);
      }
    }, { repeat: [1, 1], aniso: 8 });
  }
  function makeSidewalkTex() {
    return J.canvasTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#c7c1b4'; ctx.fillRect(0, 0, w, h);
      const r = J.rng(6);
      for (let i = 0; i < 50; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.05)'; ctx.fillRect(r() * w, r() * h, 3, 3); }
      ctx.strokeStyle = 'rgba(90,86,78,0.22)'; ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, w / 2, h); ctx.strokeRect(w / 2, 0, w / 2, h);
      ctx.strokeRect(0, 0, w, h / 2); ctx.strokeRect(0, h / 2, w, h / 2);
    }, { repeat: [1, 1], aniso: 8 });
  }
  function makePaverTex() {
    return J.canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#e6d8bf'; ctx.fillRect(0, 0, w, h);
      const cols = 4, rows = 8, cw = w / cols, ch = h / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c * cw + (r % 2 ? cw / 2 : 0);
        ctx.fillStyle = (r + c) % 2 ? '#dccbaa' : '#e6d8bf';
        ctx.fillRect(x, r * ch, cw, ch); if (x + cw > w) ctx.fillRect(x - w, r * ch, cw, ch);
        ctx.strokeStyle = 'rgba(140,120,90,0.3)'; ctx.lineWidth = 3;
        ctx.strokeRect(x, r * ch, cw, ch); if (x + cw > w) ctx.strokeRect(x - w, r * ch, cw, ch);
      }
    }, { aniso: 8 });
  }
  function makeParkingTex() {
    return J.canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5e6878'; ctx.fillRect(0, 0, w, h);
      const r = J.rng(17);
      for (let i = 0; i < 260; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; ctx.fillRect(r() * w, r() * h, 2, 2); }
      ctx.strokeStyle = 'rgba(255,255,255,0.82)'; ctx.lineWidth = 3.5;
      // 上下两排车位线 + 中间行车道
      for (let k = 0; k <= 7; k++) {
        const x = 14 + k * (w - 28) / 7;
        ctx.beginPath(); ctx.moveTo(x, 16); ctx.lineTo(x, 96); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, 160); ctx.lineTo(x, 240); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(14, 96); ctx.lineTo(w - 14, 96); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, 160); ctx.lineTo(w - 14, 160); ctx.stroke();
      ctx.fillStyle = 'rgba(255,236,190,0.8)';
      ctx.fillRect(w * 0.08, h * 0.5 - 3, w * 0.36, 6); ctx.fillRect(w * 0.56, h * 0.5 - 3, w * 0.36, 6);
    }, { aniso: 8 });
  }
  function makeRippleTex() {
    return J.canvasTexture(256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const r = J.rng(31);
      for (let i = 0; i < 50; i++) {
        const x = r() * w, y = r() * h, len = 14 + r() * 26;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.2 + r() * 0.3).toFixed(2) + ')';
        ctx.lineWidth = 2.5 + r() * 3; ctx.lineCap = 'round';
        for (let ox = -w; ox <= w; ox += w) for (let oy = -h; oy <= h; oy += h) {
          ctx.beginPath(); ctx.moveTo(x + ox - len / 2, y + oy); ctx.quadraticCurveTo(x + ox, y + oy - 4, x + ox + len / 2, y + oy); ctx.stroke();
        }
      }
    }, { aniso: 4 });
  }

  // ================= 道路分类 =================
  function classifyRoad(r) {
    const hw = r.hw, name = r.name || '';
    if (hw === 'primary') return { cls: 'arterial', w: 22, sw: 2.4, main: true, lamp: true };
    if (hw === 'secondary') return { cls: 'arterial', w: 16, sw: 2.0, main: true, lamp: true };
    if (hw === 'tertiary') return { cls: 'arterial', w: 12.5, sw: 1.6, main: true, lamp: true };
    if (hw === 'tertiary_link') return { cls: 'arterial', w: 8, sw: 1.0, main: true, lamp: false };
    if (hw === 'residential') return { cls: 'street', w: 7.5, sw: 1.0, main: true, lamp: false };
    if (hw === 'living_street') {
      if (name === '校园道路') return { cls: 'campus', w: 5.8, sw: 1.0, main: false, lamp: true, campus: true };
      return { cls: 'street', w: 7.5, sw: 1.0, main: true, lamp: false };
    }
    if (hw === 'service') {
      if (name === '校园道路' || r.lanes === '2' || r.len >= 70) return { cls: 'campus', w: 6.4, sw: 1.1, main: true, lamp: true, campus: true };
      return { cls: 'minor', w: 4.6, sw: 0, main: false, lamp: false, campus: true };
    }
    if (hw === 'footway' || hw === 'path' || hw === 'steps' || hw === 'pedestrian' || hw === 'cycleway') {
      return { cls: 'foot', w: hw === 'steps' ? 3.8 : 3.2, sw: 0, main: false, lamp: false };
    }
    return null;
  }
  J.classifyRoad = classifyRoad;
  function isClosedLoop(pts) {
    if (pts.length < 6) return false;
    const a = pts[0], b = pts[pts.length - 1];
    return Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.2;
  }
  function bboxPts(pts) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return [x0, z0, x1, z1];
  }

  // ================= 主构建 =================
  J.buildGround = function () {
    const scene = J.scene;
    initLC();
    J.campusPoly = O.campus;

    // ---------- 大地 ----------
    const grassTex = makeGrassTex();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshLambertMaterial({ map: grassTex }));
    ground.rotation.x = -PI / 2; ground.position.set(0, -0.07, -40); ground.receiveShadow = true;
    scene.add(ground); J.ground = ground;

    // ---------- 校园地被 / 铺装（卫星反演，高分辨率贴图，仅铺在校园多边形内） ----------
    const lcTex = makeLandcoverTexture();
    const campusMesh = new THREE.Mesh(J.flatGeometry(O.campus, 0.022), new THREE.MeshLambertMaterial({ map: lcTex }));
    campusMesh.receiveShadow = true; scene.add(campusMesh);
    // 校园边界淡描边
    const edgeGeo = new THREE.BufferGeometry();
    const ep = [];
    for (let i = 0; i < O.campus.length; i++) { const p = O.campus[i], q = O.campus[(i + 1) % O.campus.length]; ep.push(p[0], 0.06, p[1], q[0], 0.06, q[1]); }
    edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
    scene.add(new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0x6f9a5a, transparent: true, opacity: 0.35 })));

    // ---------- 水系 ----------
    const rippleTex = makeRippleTex();
    rippleTex.repeat.set(1 / 46, 1 / 46);
    J.rippleTex = rippleTex;
    const waterMat = new THREE.MeshLambertMaterial({ color: 0x3ca7cf, emissive: 0x0a2d42, emissiveIntensity: 0.22 });
    const rippleMat = new THREE.MeshBasicMaterial({ map: rippleTex, transparent: true, opacity: 0.9, depthWrite: false, color: 0xffffff });
    const bankMat = new THREE.MeshLambertMaterial({ color: 0xdfd3b6 });
    const bankOuterMat = new THREE.MeshLambertMaterial({ color: 0xc9c19f });

    const waterList = [];
    D.waters.forEach(w => waterList.push({ ring: w.ring, official: true }));
    // 湖心水道：连接 1_2 与 1_3，让湖心桥真正跨过水面（据卫星影像补充）
    waterList.push({ ring: [[20.2, 141.1], [28.6, 137.8], [37.4, 164.4], [29.8, 166.8], [25.7, 157.4], [23.9, 151.8], [22.6, 148.2], [21.6, 144.9]], official: false, filler: true });
    // 校外 OSM 水体（丰富周边环境）
    const outsideWaterIds = ['way/405292571', 'way/884201547', 'way/884201543', 'way/1525415052', 'way/995879638', 'way/1525415054'];
    for (const w of O.waters) if (outsideWaterIds.indexOf(w.id) >= 0) waterList.push({ ring: w.ring, outside: true });

    J.waterRings = [];
    // 先合并驳岸，再合并水面/涟漪，避免相邻/补充水道遮住彼此，同时减少绘制调用
    const wBO = [], wB = [], wW = [], wR = [];
    waterList.forEach((w) => {
      const ring = w.ring; if (!ring || ring.length < 3) return;
      if (!w.outside) {
        wBO.push(J.flatGeometry(J.scaleRing(ring, 1.14), 0.034));
        wB.push(J.flatGeometry(J.scaleRing(ring, 1.06), 0.044));
      } else {
        wB.push(J.flatGeometry(J.scaleRing(ring, 1.012), 0.04));
      }
      wW.push(J.flatGeometry(ring, 0.068));
      wR.push(J.flatGeometry(ring, 0.082));
      J.waterRings.push(ring);
    });
    if (wBO.length) { const m = new THREE.Mesh(J.mergeGeoms(wBO), bankOuterMat); m.receiveShadow = true; scene.add(m); }
    if (wB.length) { const m = new THREE.Mesh(J.mergeGeoms(wB), bankMat); m.receiveShadow = true; scene.add(m); }
    if (wW.length) { const m = new THREE.Mesh(J.mergeGeoms(wW), waterMat); m.receiveShadow = true; scene.add(m); }
    if (wR.length) { scene.add(new THREE.Mesh(J.mergeGeoms(wR), rippleMat)); }
    J.waterList = waterList;

    // ---------- 停车场 ----------
    const parkTex = makeParkingTex();
    parkTex.repeat.set(1 / 15, 1 / 15);
    const parkMat = new THREE.MeshLambertMaterial({ map: parkTex });
    J.parkingRings = [];
    for (const pk of O.parkings) {
      const bb = bboxPts(pk.ring);
      if (bb[0] > 700 || bb[1] > 950) continue;
      const m = new THREE.Mesh(J.flatGeometry(pk.ring, 0.05), parkMat); m.receiveShadow = true; scene.add(m);
      J.parkingRings.push(pk.ring);
    }

    // ---------- 道路 / 步道 ----------
    const asphaltMain = makeAsphaltTex(true);
    const asphaltMinor = makeAsphaltTex(false);
    const matRoadMain = new THREE.MeshLambertMaterial({ map: asphaltMain });
    const matRoadMinor = new THREE.MeshLambertMaterial({ map: asphaltMinor });
    const matSw = new THREE.MeshLambertMaterial({ map: makeSidewalkTex() });
    const matPaver = new THREE.MeshLambertMaterial({ map: makePaverTex() });
    const sampleGeoY = (cls) => cls === 'arterial' ? 0.046 : cls === 'street' ? 0.062 : cls === 'campus' ? 0.092 : cls === 'minor' ? 0.078 : 0.12;
    function smoothSamples(pts, spacing) {
      const v = pts.map(p => new THREE.Vector3(p[0], 0, p[1]));
      const curve = new THREE.CatmullRomCurve3(v, false, 'centripetal', 0.5);
      const n = Math.max(4, Math.round(curve.getLength() / (spacing || 3.5)));
      const sp = curve.getSpacedPoints(n);
      const out = []; for (const p of sp) out.push([p.x, p.z]);
      return out;
    }
    let ri = 0;
    J.bridgeDefs = [];
    const rGeos = { main: [], minor: [], sw: [], paver: [] };
    for (const r of O.roads) {
      if (r.id === 'way/551671162') continue; // 北苑操场外圈环线（非道路）
      if ((r.hw === 'service' || r.hw === 'living_street') && isClosedLoop(r.pts)) continue;
      const st = classifyRoad(r); if (!st) continue;
      const bb = bboxPts(r.pts);
      if (bb[2] < -760 || bb[0] > 1250 || bb[3] < -1260 || bb[1] > 1120) continue;
      const eps = (ri++ % 23) * 0.0022;
      const y = sampleGeoY(st.cls) + eps;
      const uvScale = st.cls === 'foot' ? 4 : 20;
      if (st.cls !== 'foot') {
        // 车行道
        const g = J.ribbonGeometry(r.pts, st.w, y, r.pts.length > 2, false, uvScale);
        if (st.cls === 'arterial' || st.cls === 'campus' || st.cls === 'street') rGeos.main.push(g); else rGeos.minor.push(g);
        // 人行道
        if (st.sw > 0) {
          const gs = J.ribbonGeometry(r.pts, st.w + st.sw * 2, y - 0.022, r.pts.length > 2, false, 2.4);
          rGeos.sw.push(gs);
        }
        J.roadSamples.push({ w: st.w / 2, halfPaved: st.w / 2 + st.sw, samples: g.userData.samples, bb: bb, kind: st.cls, lamp: st.lamp, name: r.name, id: r.id });
      } else {
        const g = J.ribbonGeometry(r.pts, st.w, y, r.pts.length > 2, false, uvScale);
        rGeos.paver.push(g);
        J.roadSamples.push({ w: st.w / 2, halfPaved: st.w / 2, samples: g.userData.samples, bb: bb, kind: 'foot', lamp: false, name: '步道', id: r.id });
      }
      // 桥
      if (r.bridge && bb[0] > -270 && bb[2] < 310 && bb[1] > -120 && bb[3] < 400) {
        const a = r.pts[0], b = r.pts[r.pts.length - 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len > 6) {
          J.bridgeDefs.push({ name: r.name || '校园桥', kind: 'road', a: [a[0], a[1]], b: [b[0], b[1]], w: st.w + 1.3, base: 0.155, arch: len > 40 ? 0.62 : (len > 24 ? 0.5 : 0.32), id: r.id });
        }
      }
    }
    // 合并道路 / 步道网格，减少绘制调用
    const addMerged = (geos, mat) => { if (!geos.length) return; const m = new THREE.Mesh(J.mergeGeoms(geos), mat); m.receiveShadow = true; scene.add(m); };
    addMerged(rGeos.main, matRoadMain); addMerged(rGeos.minor, matRoadMinor); addMerged(rGeos.sw, matSw); addMerged(rGeos.paver, matPaver);
    // 卫星影像中图书馆南侧—教学区之间的跨湖步行桥
    for (const fb of (M.DECOR.footbridges || [])) J.bridgeDefs.push(Object.assign({}, fb));

    // ---------- 桥体（合并几何，控制绘制调用数） ----------
    J.bridges = [];
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0xe4dccb, side: THREE.DoubleSide });
    const stoneDark = new THREE.MeshLambertMaterial({ color: 0xc7bca5, side: THREE.DoubleSide });
    function deckY(s, arch, base) { return (base == null ? 0.14 : base) + arch * Math.sin(PI * J.clamp(s, 0, 1)); }
    J.deckY = deckY;

    for (const b of J.bridgeDefs) {
      const ax = b.a[0], az = b.a[1], bx = b.b[0], bz = b.b[1];
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len, dz = (bz - az) / len, px = -dz, pz = dx;
      const N = 10, hw = b.w / 2, base = b.base == null ? 0.14 : b.base;
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const s = i / N, cx = ax + dx * len * s, cz = az + dz * len * s, y = deckY(s, b.arch, base);
        pos.push(cx + px * hw, y, cz + pz * hw, cx - px * hw, y, cz - pz * hw);
        uv.push(0, s * len / 20, 1, s * len / 20);
        if (i < N) { const a = i * 2, b2 = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b2, b2, c, d); }
      }
      const deckGeo = new THREE.BufferGeometry();
      deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      deckGeo.setIndex(idx); deckGeo.computeVertexNormals();
      { const nrm = deckGeo.attributes.normal; let f = 0; for (let i = 0; i < nrm.count; i++) f += nrm.getY(i);
        if (f < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } deckGeo.setIndex(idx); deckGeo.computeVertexNormals(); } }
      const deckMat = b.kind === 'road' ? matRoadMinor : stoneMat;
      const deck = new THREE.Mesh(deckGeo, deckMat); deck.castShadow = true; deck.receiveShadow = true; scene.add(deck);

      // 两侧栏板（竖直面合并）+ 压顶（顶面条带合并）
      const wp = [], wi = [], cp = [], ci = [];
      for (const side of [-1, 1]) {
        const off = hw * side;
        const wBase = wp.length / 3, cBase = cp.length / 3;
        for (let i = 0; i <= N; i++) {
          const s = i / N, cx = ax + dx * len * s + px * off, cz = az + dz * len * s + pz * off, y = deckY(s, b.arch, base);
          wp.push(cx, y - 0.42, cz, cx, y + 0.74, cz);
          cp.push(cx + px * 0.19, y + 0.8, cz + pz * 0.19, cx - px * 0.19, y + 0.8, cz - pz * 0.19);
          if (i < N) {
            const a = wBase + i * 2; wi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            const c = cBase + i * 2; ci.push(c, c + 1, c + 2, c + 1, c + 3, c + 2);
          }
        }
      }
      const wallGeo = new THREE.BufferGeometry(); wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wallGeo.setIndex(wi); wallGeo.computeVertexNormals();
      const wallMesh = new THREE.Mesh(wallGeo, stoneMat); wallMesh.castShadow = true; scene.add(wallMesh);
      const capGeo = new THREE.BufferGeometry(); capGeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); capGeo.setIndex(ci); capGeo.computeVertexNormals();
      scene.add(new THREE.Mesh(capGeo, stoneDark));
      // 桥头石柱（4 根）
      for (const s of [0, 1]) for (const side of [-1, 1]) {
        const cx = ax + dx * len * s + px * hw * side, cz = az + dz * len * s + pz * hw * side, y = deckY(s, b.arch, base);
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.5, 0.56), stoneMat); pil.position.set(cx, y + 0.62, cz); scene.add(pil);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.7), stoneDark); cap.position.set(cx, y + 1.44, cz); scene.add(cap);
      }
      J.bridges.push({ a: [ax, az], b: [bx, bz], w: b.w, len, dx, dz, px, pz, arch: b.arch, base, name: b.name, kind: b.kind });
    }
  };

  // 水面动画
  J.animateWater = function (dt, t) {
    if (J.rippleTex) { J.rippleTex.offset.x = (t * 0.007) % 1; J.rippleTex.offset.y = (t * 0.0045) % 1; }
  };

})(window.JIT);
