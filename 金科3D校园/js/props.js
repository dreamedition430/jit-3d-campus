/* 环境与景观：卫星反演绿化种树、路灯、校门、望山亭、喷泉、湖面生态、OSM 周边建筑与方山 */
(function (J) {
  'use strict';
  const PI = Math.PI, D = window.CAMPUS_DATA, M = window.CAMPUS_META, O = window.CAMPUS_OSM;
  const rnd = J.rng(20260901);
  J.fireflies = null;

  // ================= 景观小品的占位圆（同时供漫游碰撞使用） =================
  const DEC = M.DECOR || {};
  const decorCircles = [];
  if (DEC.pavilion) decorCircles.push({ x: DEC.pavilion.x, z: DEC.pavilion.z, r: 5.2 });
  if (DEC.stele) decorCircles.push({ x: DEC.stele.x, z: DEC.stele.z, r: 4.6 });
  if (DEC.fountain) decorCircles.push({ x: DEC.fountain.x, z: DEC.fountain.z, r: 7.6 });
  for (const f of (DEC.flags || [])) decorCircles.push({ x: f[0], z: f[1], r: 0.7 });
  for (const u of (DEC.umbrellas || [])) decorCircles.push({ x: u[0], z: u[1], r: 2.3 });
  J.decorCircles = decorCircles;

  // ================= 占位判定 =================
  let OCC = null;
  function withBB(rings) { return rings.map(r => ({ ring: r, bb: J.bbox(r) })); }
  function buildOcc() {
    const rings = [], osmRings = [];
    for (const b of D.buildings) {
      const m = M.B[b.id]; if (!m || m.style === 'gatehouse') continue;
      if (b.id === 59) continue; // 图书馆使用专属碰撞体
      rings.push(b.rings[0]);
    }
    for (const r of (J.customBlockRings || [])) rings.push(r);
    for (const b of O.buildings) {
      const c = J.centroid(b.ring);
      if (J.pointInPoly(c[0], c[1], O.campus)) continue;
      osmRings.push(b.ring);
    }
    const sports = [];
    for (const k in M.SPORTS) {
      const s = M.SPORTS[k]; sports.push({ cx: s.cx, cz: s.cz, L: s.L, W: s.W, rot: s.rot });
      if (s.circle) sports.push({ cx: s.circle.x, cz: s.circle.z, L: s.circle.r * 2 + 3, W: s.circle.r * 2 + 3, rot: 0 });
    }
    OCC = {
      rings: withBB(rings), osmRings: withBB(osmRings), waters: withBB((J.waterRings || []).filter(r => r[0][0] > -700 && r[0][0] < 900)),
      sports, parkings: withBB(J.parkingRings || []), circles: decorCircles, campusBB: J.bbox(O.campus)
    };
  }
  function distSeg(x, z, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / l2; t = J.clamp(t, 0, 1);
    return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
  }
  J.distSeg = distSeg;
  function distPolyline(x, z, pts) {
    let best = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distSeg(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < best) best = d;
    }
    return best;
  }
  J.distPolyline = distPolyline;
  function inOBB(x, z, s, margin) {
    const cx = x - s.cx, cz = z - s.cz, a = s.rot * J.DEG;
    const lx = cx * Math.cos(a) + cz * Math.sin(a), lz = -cx * Math.sin(a) + cz * Math.cos(a);
    return Math.abs(lx) < s.L / 2 + margin && Math.abs(lz) < s.W / 2 + margin;
  }
  function ringHit(list, x, z, clear, pad) {
    for (const o of list) {
      const bb = o.bb;
      if (x < bb[0] - clear - pad || x > bb[2] + clear + pad || z < bb[1] - clear - pad || z > bb[3] + clear + pad) continue;
      if (J.pointInPoly(x, z, o.ring) || J.distToPoly(x, z, o.ring) < clear + pad) return true;
    }
    return false;
  }
  function envBlocked(x, z, clear, opts) {
    opts = opts || {};
    if (ringHit(OCC.rings, x, z, clear, 0.7)) return true;
    if (opts.osm !== false && ringHit(OCC.osmRings, x, z, clear, 0.5)) return true;
    if (ringHit(OCC.waters, x, z, clear, 0.9)) return true;
    if (ringHit(OCC.parkings, x, z, clear, 0.4)) return true;
    for (const s of OCC.sports) if (inOBB(x, z, s, clear + 1.3)) return true;
    for (const c of OCC.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + clear) return true;
    return false;
  }
  function roadBlocked(x, z, clear) {
    for (const r of J.roadSamples) {
      const bb = r.bb, m = r.halfPaved + clear + 2.5;
      if (x < bb[0] - m || x > bb[2] + m || z < bb[1] - m || z > bb[3] + m) continue;
      if (distPolyline(x, z, r.samples) < r.halfPaved + clear) return true;
    }
    return false;
  }

  // ================= 树木 =================
  const TREE = {
    round:   { colors: ['#55a04f', '#66b258', '#4a9453', '#74bd60', '#3f8850'], r: [2.4, 3.2], h: [3.0, 3.8], sy: [0.95, 1.15] },
    conifer: { colors: ['#3c8054', '#478e5d', '#347652'], r: [1.9, 2.5], h: [1.8, 2.4], sy: [1, 1] },
    cherry:  { colors: ['#f4a3be', '#f8bbd0', '#ef8db1', '#fbcbd9'], r: [2.1, 2.8], h: [2.8, 3.4], sy: [0.9, 1.05] },
    golden:  { colors: ['#eebf4b', '#f2cc66', '#e6ad3c'], r: [2.2, 2.9], h: [3.0, 3.8], sy: [0.95, 1.15] },
    willow:  { colors: ['#a3c964', '#b3d474', '#94bf59'], r: [2.7, 3.5], h: [2.6, 3.2], sy: [1.1, 1.3] }
  };
  function buildTrees(placed) {
    const scene = J.scene;
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x7b5539 });
    const trunkGeo = new THREE.CylinderGeometry(0.19, 0.3, 1, 6); trunkGeo.translate(0, 0.5, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, placed.length);
    trunks.castShadow = true; trunks.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const buckets = {};
    placed.forEach((t, i) => {
      const def = TREE[t.type];
      const trunkH = t.type === 'conifer' ? 1.6 * t.s : def.h[0] * 0.9 * t.s + 0.5;
      m4.compose(v.set(t.x, 0, t.z), q.setFromEuler(e.set(0, t.rot, 0)), sc.set(t.s, trunkH, t.s));
      trunks.setMatrixAt(i, m4);
      const key = t.type + '|' + def.colors[t.ci];
      if (!buckets[key]) buckets[key] = [];
      buckets[key].push(t);
    });
    scene.add(trunks);
    const geoRound = new THREE.DodecahedronGeometry(1, 0);
    const geoCone = new THREE.ConeGeometry(1, 1, 7);
    for (const key in buckets) {
      const idx = key.indexOf('|'); const type = key.slice(0, idx), color = key.slice(idx + 1);
      const list = buckets[key], def = TREE[type];
      const im = new THREE.InstancedMesh(type === 'conifer' ? geoCone : geoRound, new THREE.MeshLambertMaterial({ color }), list.length);
      im.castShadow = true; im.receiveShadow = true;
      list.forEach((t, i) => {
        const rr = (def.r[0] + (def.r[1] - def.r[0]) * t.r1) * t.s;
        const sy = def.sy[0] + (def.sy[1] - def.sy[0]) * t.r2;
        if (type === 'conifer') {
          const ch = (6.2 + t.r2 * 2.2) * t.s;
          m4.compose(v.set(t.x, 1.3 * t.s + ch / 2, t.z), q.setFromEuler(e.set(0, t.rot, 0)), sc.set(rr, ch, rr));
        } else {
          const cy = (def.h[0] + 0.35 + t.r2 * 0.5) * t.s + rr * sy * 0.7;
          m4.compose(v.set(t.x, cy, t.z), q.setFromEuler(e.set(0, t.rot, 0)), sc.set(rr, rr * sy, rr));
        }
        im.setMatrixAt(i, m4);
      });
      scene.add(im);
    }
  }
  function nearWater(x, z, dist) {
    for (const w of OCC.waters) {
      const bb = w.bb;
      if (x < bb[0] - dist || x > bb[2] + dist || z < bb[1] - dist || z > bb[3] + dist) continue;
      if (J.distToPoly(x, z, w.ring) < dist) return true;
    }
    return false;
  }
  function pickType(kind, x, z) {
    const r = rnd();
    if (kind === 'campus') {
      if (nearWater(x, z, 24)) { if (r < 0.24) return 'willow'; if (r < 0.42) return 'cherry'; if (r < 0.92) return 'round'; return 'conifer'; }
      if (r < 0.70) return 'round'; if (r < 0.83) return 'conifer'; if (r < 0.91) return 'cherry'; if (r < 0.96) return 'golden'; return 'willow';
    }
    if (r < 0.76) return 'round'; if (r < 0.89) return 'conifer'; if (r < 0.94) return 'cherry'; if (r < 0.97) return 'golden'; return 'willow';
  }
  function buildVegetation() {
    const placed = [];
    const grid = new Map();
    function canPlace(x, z, minD) {
      const gx = Math.floor(x / 6), gz = Math.floor(z / 6);
      for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iz = gz - 1; iz <= gz + 1; iz++) {
        const arr = grid.get(ix + ',' + iz); if (!arr) continue;
        for (const p of arr) if (Math.hypot(p[0] - x, p[1] - z) < minD) return false;
      }
      return true;
    }
    function add(x, z, kind, scale, minD) {
      const type = pickType(kind, x, z), def = TREE[type];
      placed.push({ x, z, type, ci: Math.floor(rnd() * def.colors.length), r1: rnd(), r2: rnd(), rot: rnd() * PI * 2, s: scale });
      const gx = Math.floor(x / 6), gz = Math.floor(z / 6), k = gx + ',' + gz;
      if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z]);
    }
    // ---- 1) 校园内：按卫星反演的树冠密度种树 ----
    const L = J.LC, campus = O.campus;
    for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
      const v = L.data[r * L.cols + c]; const ts = v >> 4; if (ts < 4) continue;
      const cx = L.x0 + (c + 0.5) * L.cs, cz = L.z0 + (r + 0.5) * L.cs;
      if (!J.pointInPoly(cx, cz, campus)) continue;
      const attempts = ts >= 9 ? 2 : 1;
      const p = ts >= 9 ? 0.29 : ts >= 7 ? 0.22 : ts >= 5 ? 0.15 : 0.08;
      for (let k = 0; k < attempts; k++) {
        if (rnd() > p) continue;
        const x = cx + (rnd() - 0.5) * 4.7, z = cz + (rnd() - 0.5) * 4.7;
        if (!J.pointInPoly(x, z, campus)) continue;
        if (envBlocked(x, z, 1.15, { osm: false })) continue;
        if (roadBlocked(x, z, 0.7)) continue;
        if (!canPlace(x, z, 3.1)) continue;
        add(x, z, 'campus', 0.97 + rnd() * 0.4, 3.1);
      }
    }
    const insideCount = placed.length;
    // ---- 2) 校园外（居住区、公园、道路两侧） contextual trees ----
    let outside = 0;
    for (let r = 0; r < L.rows && outside < 760; r++) for (let c = 0; c < L.cols && outside < 760; c++) {
      const v = L.data[r * L.cols + c]; const ts = v >> 4; if (ts < 6) continue;
      const cx = L.x0 + (c + 0.5) * L.cs, cz = L.z0 + (r + 0.5) * L.cs;
      if (J.pointInPoly(cx, cz, campus)) continue;
      if (rnd() > (ts >= 9 ? 0.34 : ts >= 7 ? 0.26 : 0.16)) continue;
      const x = cx + (rnd() - 0.5) * 4.6, z = cz + (rnd() - 0.5) * 4.6;
      if (J.pointInPoly(x, z, campus) || J.distToPoly(x, z, campus) < 3.5) continue;
      if (envBlocked(x, z, 1.0)) continue;
      if (roadBlocked(x, z, 0.6)) continue;
      if (!canPlace(x, z, 4.4)) continue;
      add(x, z, 'outside', 1.0 + rnd() * 0.42, 4.4); outside++;
    }
    buildTrees(placed);
    J._treeCount = placed.length; J._treeInside = insideCount;

    // ---- 3) 灌木：校园主路两侧 ----
    const bushMat = [
      new THREE.MeshLambertMaterial({ color: 0x5c9c56 }),
      new THREE.MeshLambertMaterial({ color: 0x73b263 }),
      new THREE.MeshLambertMaterial({ color: 0x4b8d54 })
    ];
    const bushList = [[], [], []];
    const flowerCols = ['#ff7b8a', '#ffd34d', '#ff9f43', '#ffffff', '#d68cff', '#ff5c6c'];
    const flowerLists = flowerCols.map(() => []);
    const campusRoads = J.roadSamples.filter(r => r.kind === 'campus' || r.kind === 'arterial');
    for (const rd of campusRoads) {
      let acc = 9 + rnd() * 8, side = rnd() > 0.5 ? 1 : -1;
      for (let i = 1; i < rd.samples.length; i++) {
        const a = rd.samples[i - 1], b = rd.samples[i]; const seg = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += seg;
        if (acc < 17) continue; acc = 0;
        const dx = (b[0] - a[0]) / (seg || 1), dz = (b[1] - a[1]) / (seg || 1);
        const nx = -dz, nz = dx;
        const x = b[0] + nx * (rd.halfPaved + 1.0) * side, z = b[1] + nz * (rd.halfPaved + 1.0) * side;
        side = -side;
        if (!J.pointInPoly(x, z, campus) && J.distToPoly(x, z, campus) > 25) continue;
        if (envBlocked(x, z, 0.45, { osm: false })) continue;
        if (roadBlocked(x, z, 0.5)) continue;
        const r = rnd();
        if (r < 0.46) {
          bushList[Math.floor(rnd() * 3)].push({ x, z, s: 0.65 + rnd() * 0.65, rot: rnd() * 6 });
        } else if (r < 0.62) {
          const c = Math.floor(rnd() * flowerCols.length), num = 5 + Math.floor(rnd() * 7), br = 0.6 + rnd() * 1.0;
          for (let k = 0; k < num; k++) {
            const fx = x + (rnd() - 0.5) * br * 2 + nx * side * 0.8, fz = z + (rnd() - 0.5) * br * 2 + nz * side * 0.8;
            if (!envBlocked(fx, fz, 0.15, { osm: false }) && !roadBlocked(fx, fz, 0.3)) flowerLists[c].push({ x: fx, z: fz, s: 0.16 + rnd() * 0.14 });
          }
        }
      }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    const bushGeo = new THREE.IcosahedronGeometry(1, 1);
    bushList.forEach((list, i) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(bushGeo, bushMat[i], list.length); im.castShadow = true; im.receiveShadow = true;
      list.forEach((b, k) => { m4.compose(v.set(b.x, b.s * 0.6, b.z), q.setFromEuler(e.set(0, b.rot, 0)), sc.set(b.s * 1.15, b.s * 0.8, b.s * 1.15)); im.setMatrixAt(k, m4); });
      J.scene.add(im);
    });
    const flowerGeo = new THREE.IcosahedronGeometry(1, 0);
    const leafList = [];
    flowerLists.forEach((list, i) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(flowerGeo, new THREE.MeshLambertMaterial({ color: flowerCols[i] }), list.length);
      list.forEach((f, k) => { m4.compose(v.set(f.x, f.s * 1.1, f.z), q.identity(), sc.set(f.s, f.s * 0.8, f.s)); im.setMatrixAt(k, m4); leafList.push(f); });
      J.scene.add(im);
    });
    if (leafList.length) {
      const im = new THREE.InstancedMesh(flowerGeo, new THREE.MeshLambertMaterial({ color: 0x4f9a58 }), leafList.length);
      leafList.forEach((f, k) => { m4.compose(v.set(f.x, f.s * 0.35, f.z), q.identity(), sc.set(f.s * 1.5, f.s * 0.55, f.s * 1.5)); im.setMatrixAt(k, m4); });
      J.scene.add(im);
    }
  }

  // ================= 路灯 =================
  function buildStreetLamps() {
    const lamps = [];
    for (const rd of J.roadSamples) {
      if (!rd.lamp) continue;
      const step = rd.kind === 'campus' ? 34 : 46;
      let acc = 12, side = 1;
      for (let i = 1; i < rd.samples.length; i++) {
        const a = rd.samples[i - 1], b = rd.samples[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += seg;
        if (acc < step) continue; acc = 0;
        if (rd.kind === 'campus' && !J.pointInPoly(b[0], b[1], J.campusPoly)) continue;
        const dx = (b[0] - a[0]) / (seg || 1), dz = (b[1] - a[1]) / (seg || 1);
        const off = rd.halfPaved + 0.55;
        for (const s of [side, -side]) {
          const x = b[0] - dz * off * s, z = b[1] + dx * off * s;
          if (x < -660 || x > 760 || z < -880 || z > 800) continue;
          if (envBlocked(x, z, 0.35)) continue;
          if (roadBlocked(x, z, 0.15)) continue;
          lamps.push({ x, z, rot: Math.atan2(-dz * s, dx * s) });
          break;
        }
        side = -side;
      }
    }
    const poleGeo = new THREE.CylinderGeometry(0.075, 0.13, 5.6, 6); poleGeo.translate(0, 2.8, 0);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x4c5866 });
    const headGeo = new THREE.BoxGeometry(0.72, 0.16, 0.32);
    const imPole = new THREE.InstancedMesh(poleGeo, poleMat, lamps.length);
    const imHead = new THREE.InstancedMesh(headGeo, J.lampMat, lamps.length);
    imPole.castShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    lamps.forEach((l, i) => {
      m4.compose(v.set(l.x, 0, l.z), q.setFromEuler(e.set(0, l.rot, 0)), sc.set(1, 1, 1)); imPole.setMatrixAt(i, m4);
      m4.compose(v.set(l.x, 5.64, l.z), q.setFromEuler(e.set(0, l.rot, 0)), sc.set(1, 1, 1)); imHead.setMatrixAt(i, m4);
      J.lampGlowList.push({ x: l.x, y: 5.5, z: l.z, size: 3.8 });
    });
    J.scene.add(imPole, imHead);
    J._lampCount = lamps.length;
  }

  // ================= 校门 =================
  J.buildGates = function () {
    const scene = J.scene;
    const stone = new THREE.MeshLambertMaterial({ color: 0xe9e3d5 });
    const stoneD = new THREE.MeshLambertMaterial({ color: 0xcdc4b2 });
    const beamM = new THREE.MeshLambertMaterial({ color: 0x27536f });
    const gold = new THREE.MeshLambertMaterial({ color: 0xe6b64c, emissive: 0x3a2a08, emissiveIntensity: 0.25 });
    const boothWall = new THREE.MeshLambertMaterial({ color: 0xf3eee3 });
    const boothGlass = new THREE.MeshLambertMaterial({ color: 0x35688f, emissive: 0x123a5a, emissiveIntensity: 0.2 });
    const b = (arr, w, h, d, x, y, z) => arr.push(J.boxGeoAt(w, h, d, x, y, z));
    for (const gt of M.GATES) {
      const grp = new THREE.Group();
      grp.position.set(gt.x, 0, gt.z);
      grp.rotation.y = gt.rot * J.DEG;
      const main = gt.main, hw = gt.w / 2;
      const pierW = main ? 3.0 : 1.8, pierH = main ? 8.8 : 5.6, pierD = main ? 3.6 : 2.2;
      const beamLen = gt.w + pierW, beamH = main ? 1.75 : 1.15, beamD = main ? 2.2 : 1.5, beamY = pierH - beamH / 2 - 0.2;
      const Ls = [], Ld = [], Lb = [], Lw = [], Lg = [];
      for (const s of [-1, 1]) {
        const px = s * (hw + pierW * 0.1);
        b(Ls, pierW, pierH, pierD, px, pierH / 2, 0);
        b(Ld, pierW + 0.5, 0.9, pierD + 0.5, px, 0.45, 0);
        b(Ld, pierW + 0.4, 0.3, pierD + 0.4, px, pierH + 0.15, 0);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(main ? 0.5 : 0.32, 10, 8), gold); ball.position.set(px, pierH + (main ? 1.15 : 0.75), 0); grp.add(ball);
        const wx = s * (hw + pierW * 0.7 + (main ? 2.6 : 1.8));
        b(Ls, main ? 5.2 : 3.6, main ? 2.2 : 1.8, 0.5, wx, main ? 1.1 : 0.9, 0);
        b(Ld, main ? 5.5 : 3.9, 0.2, 0.75, wx, main ? 2.3 : 1.9, 0);
        const bx = s * (hw + (main ? 6.2 : 4.6)), bz = main ? -2.0 : -1.8;
        b(Lw, 2.6, 2.8, 2.4, bx, 1.4, bz);
        b(Lg, 2.0, 1.1, 2.5, bx, 1.65, bz);
        b(Lb, 3.1, 0.24, 2.9, bx, 2.95, bz);
      }
      b(Lb, beamLen, beamH, beamD, 0, beamY, 0);
      b(Ld, beamLen + 0.3, 0.22, beamD + 0.3, 0, beamY + beamH / 2 + 0.1, 0);
      grp.add(new THREE.Mesh(J.mergeGeoms(Ls), stone));
      grp.add(new THREE.Mesh(J.mergeGeoms(Ld), stoneD));
      grp.add(new THREE.Mesh(J.mergeGeoms(Lb), beamM));
      grp.add(new THREE.Mesh(J.mergeGeoms(Lw), boothWall));
      grp.add(new THREE.Mesh(J.mergeGeoms(Lg), boothGlass));
      if (gt.name === '北门' || main) {
        const txt = J.makeTextPlane('金陵科技学院', 1.25, { fill: '#ffe6a3', stroke: 'rgba(30,30,30,0.45)', strokeW: 4, ls: 16 });
        const w0 = txt.geometry.parameters.width;
        if (w0 > beamLen * 0.82) txt.scale.set(beamLen * 0.82 / w0, beamLen * 0.82 / w0, 1);
        txt.position.set(0, beamY + 0.02, beamD / 2 + 0.05); grp.add(txt); J.signMeshes.push(txt);
        const txt2 = txt.clone(); txt2.position.set(0, beamY + 0.02, -beamD / 2 - 0.05); txt2.rotation.y = PI; grp.add(txt2);
      } else {
        const txt = J.makeTextPlane(gt.name, 0.62, { fill: '#ffe6a3', stroke: 'rgba(30,30,30,0.45)', strokeW: 4, ls: 10 });
        txt.position.set(0, beamY + 0.02, beamD / 2 + 0.05); grp.add(txt); J.signMeshes.push(txt);
        const txt2 = txt.clone(); txt2.position.set(0, beamY + 0.02, -beamD / 2 - 0.05); txt2.rotation.y = PI; grp.add(txt2);
      }
      grp.traverse(o => { if (o.isMesh) o.castShadow = false; });
      scene.add(grp);
    }
  };

  // ================= 望山亭 =================
  function buildPavilion() {
    if (!DEC.pavilion) return;
    const P = DEC.pavilion;
    const g = new THREE.Group(); g.position.set(P.x, 0, P.z);
    const stone = J.flatMat({ color: 0xe6dfd0 }), stoneD = J.flatMat({ color: 0xc9c0ad });
    const red = new THREE.MeshLambertMaterial({ color: 0xb8402f });
    const roofM = J.flatMat({ color: 0x2f6f68 }), roofM2 = J.flatMat({ color: 0x3a8076 });
    const gold = new THREE.MeshLambertMaterial({ color: 0xe8b64c });
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 0.45, 6), stone); base1.position.y = 0.22; base1.rotation.y = PI / 6; base1.castShadow = true; base1.receiveShadow = true; g.add(base1);
    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.3, 0.3, 6), stoneD); base2.position.y = 0.58; base2.rotation.y = PI / 6; g.add(base2);
    for (let i = 0; i < 6; i++) {
      const a = i * PI / 3;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 3.3, 8), red); col.position.set(Math.cos(a) * 3.4, 2.38, Math.sin(a) * 3.4); col.castShadow = true; g.add(col);
      if (i % 2 === 0) {
        const a2 = a + PI / 3, mx = (Math.cos(a) + Math.cos(a2)) / 2 * 3.4, mz = (Math.sin(a) + Math.sin(a2)) / 2 * 3.4;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.3), red); rail.position.set(mx, 1.25, mz); rail.rotation.y = -(a + PI / 6) + PI / 2; g.add(rail);
      }
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.55, 0.32, 6, 1, true), new THREE.MeshLambertMaterial({ color: 0x27536f, side: THREE.DoubleSide })); beam.position.y = 4.05; beam.rotation.y = PI / 6; g.add(beam);
    const eave1 = new THREE.Mesh(new THREE.ConeGeometry(5.6, 1.5, 6), roofM); eave1.position.y = 4.7; eave1.rotation.y = PI / 6; eave1.castShadow = true; g.add(eave1);
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.55, 0.16, 6), gold); trim.position.y = 4.12; trim.rotation.y = PI / 6; g.add(trim);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.7, 1.0, 6), red); drum.position.y = 5.75; drum.rotation.y = PI / 6; g.add(drum);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(3.5, 2.2, 6), roofM2); roof2.position.y = 7.15; roof2.rotation.y = PI / 6; roof2.castShadow = true; g.add(roof2);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), gold); finial.position.y = 8.45; g.add(finial);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 6), gold); spire.position.y = 8.95; g.add(spire);
    const plaque = J.makeTextPlane('望山亭', 0.62, { fill: '#ffe5a0', stroke: 'rgba(40,20,10,0.7)', strokeW: 4, ls: 6 }); plaque.position.set(0, 3.95, 3.75); g.add(plaque);
    J.scene.add(g);
    const sp = J.makeLabel('望山亭', { fontSize: 50, scale: 0.052, bg: 'rgba(24,92,124,0.82)', color: '#eafcff' });
    sp.position.set(P.x, P.labelY || 10.5, P.z);
    J.labelGroup.add(sp);
  }

  // ================= 喷泉 =================
  function buildFountain() {
    if (!DEC.fountain) return;
    const F = DEC.fountain;
    const g = new THREE.Group(); g.position.set(F.x, 0, F.z);
    const stone = new THREE.MeshLambertMaterial({ color: 0xded6c6 });
    const stoneD = new THREE.MeshLambertMaterial({ color: 0xbfb5a2 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.7, 0.75, 20), stone); rim.position.y = 0.38; rim.castShadow = true; rim.receiveShadow = true; g.add(rim);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.1, 20), new THREE.MeshLambertMaterial({ color: 0x45b3d6 })); inner.position.y = 0.78; g.add(inner);
    const cap = new THREE.Mesh(new THREE.TorusGeometry(6.55, 0.14, 6, 24), stoneD); cap.rotation.x = PI / 2; cap.position.y = 0.78; g.add(cap);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 1.3, 12), stone); ped.position.y = 1.3; ped.castShadow = true; g.add(ped);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 0.9, 0.35, 14), stoneD); bowl.position.y = 2.05; g.add(bowl);
    const bowlW = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.1, 14), new THREE.MeshLambertMaterial({ color: 0x6fd0ea })); bowlW.position.y = 2.24; g.add(bowlW);
    const jetM = new THREE.MeshLambertMaterial({ color: 0xbfeaf8, transparent: true, opacity: 0.72, emissive: 0x2b7fa6, emissiveIntensity: 0.35 });
    const j0 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 3.4, 8), jetM); j0.position.y = 3.9; g.add(j0);
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4, r = 2.6;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.4 + (i % 2) * 0.5, 6), jetM);
      col.position.set(Math.cos(a) * r, 1.35, Math.sin(a) * r); col.rotation.z = Math.cos(a) * 0.35; col.rotation.x = -Math.sin(a) * 0.35; g.add(col);
    }
    J.scene.add(g);
    const N = 70, pos = new Float32Array(N * 3), seeds = []; const r2 = J.rng(88);
    for (let i = 0; i < N; i++) seeds.push({ a: r2() * PI * 2, r: 0.2 + r2() * 1.6, v: 0.6 + r2() * 0.6, ph: r2() });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const spray = new THREE.Points(geo, new THREE.PointsMaterial({ map: J.glowTex, color: 0xcff2ff, size: 5, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    spray.position.set(F.x, 0, F.z); J.scene.add(spray);
    J.fountainSpray = { spray, seeds, pos };
  }

  // ================= 广场小品：旗杆、校训石、遮阳伞、长椅 =================
  function buildPlazaProps() {
    const poleM = new THREE.MeshLambertMaterial({ color: 0xdfe5ea }), flagM = new THREE.MeshLambertMaterial({ color: 0xd93b2f, side: THREE.DoubleSide });
    (DEC.flags || []).forEach((p, i) => {
      const hh = 12.5 - i * 1.1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, hh, 8), poleM); pole.position.set(p[0], hh / 2, p[1]); pole.castShadow = true; J.scene.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7, 4, 1), flagM);
      const fg = flag.geometry, fp = fg.attributes.position;
      for (let k = 0; k < fp.count; k++) { const x = fp.getX(k); fp.setZ(k, Math.sin((x + 1.3) * 2.2) * 0.18 * ((x + 1.3) / 2.6)); }
      fg.computeVertexNormals();
      flag.position.set(p[0] + 1.35, hh - 1.0, p[1]); flag.castShadow = true; J.scene.add(flag);
      J.flags = J.flags || []; J.flags.push(flag);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.5, 10), new THREE.MeshLambertMaterial({ color: 0xd8d0c0 })); base.position.set(p[0], 0.25, p[1]); J.scene.add(base);
    });
    if (DEC.stele) {
      const S = DEC.stele, stele = new THREE.Group();
      const sRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), J.flatMat({ color: 0x969ca6 }));
      sRock.scale.set(4.3, 2.15, 1.5); sRock.position.y = 1.85; sRock.rotation.y = 0.12; sRock.castShadow = true; sRock.receiveShadow = true; stele.add(sRock);
      const sBase = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.45, 3.4), new THREE.MeshLambertMaterial({ color: 0xcfc7b6 })); sBase.position.y = 0.22; sBase.castShadow = true; sBase.receiveShadow = true; stele.add(sBase);
      const st1 = J.makeTextPlane('厚德兴业', 1.2, { fill: '#ffe6a2', stroke: 'rgba(60,30,10,0.75)', strokeW: 7, ls: 18 }); st1.position.set(0, 2.02, 1.5); stele.add(st1); J.signMeshes.push(st1);
      const st2 = J.makeTextPlane('金陵科技学院', 0.4, { fill: '#fff3d8', stroke: 'rgba(60,30,10,0.65)', strokeW: 4, ls: 7 }); st2.position.set(0, 1.05, 1.42); stele.add(st2); J.signMeshes.push(st2);
      stele.position.set(S.x, 0.06, S.z); stele.rotation.y = S.rot || 0;
      J.scene.add(stele); J._stele = stele;
    }
    const cols = ['#e8553f', '#f4b63f', '#3e8fc9'];
    (DEC.umbrellas || []).forEach((p, i) => {
      const g = new THREE.Group(); g.position.set(p[0], 0, p[1]);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), poleM); pole.position.y = 1.3; g.add(pole);
      const tex = J.canvasTexture(128, 32, (ctx, w, h) => { ctx.fillStyle = '#fff8ec'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = cols[i % 3]; for (let k = 0; k < 8; k += 2) ctx.fillRect(k * w / 8, 0, w / 8, h); }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.0, 0.8, 12, 1, true), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide })); cone.position.y = 2.65; cone.castShadow = true; g.add(cone);
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 12), new THREE.MeshLambertMaterial({ color: 0xf3efe6 })); table.position.y = 0.95; g.add(table);
      const tleg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6), poleM); tleg.position.y = 0.48; g.add(tleg);
      J.scene.add(g);
    });
    const benchM = new THREE.MeshLambertMaterial({ color: 0xb07a4f }), benchL = new THREE.MeshLambertMaterial({ color: 0x5a6470 });
    (DEC.benches || []).forEach(b => {
      const g = new THREE.Group(); g.position.set(b[0], 0.05, b[1]); g.rotation.y = b[2] || 0;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.55), benchM); seat.position.y = 0.5; seat.castShadow = true; g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.1), benchM); back.position.set(0, 0.86, -0.25); back.rotation.x = -0.15; g.add(back);
      for (const sx of [-0.8, 0.8]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), benchL); leg.position.set(sx, 0.25, 0); g.add(leg); }
      J.scene.add(g);
    });
  }

  // ================= 湖面：荷叶、荷花、芦苇、石头、小鸭 =================
  function buildLakeLife() {
    const basePts = [];
    D.waters.forEach(w => {
      if (w.ring.length < 8) return;
      const bb = J.bbox(w.ring); let n = 0, tries = 0;
      while (n < 9 && tries < 110) {
        tries++;
        const x = bb[0] + rnd() * (bb[2] - bb[0]), z = bb[1] + rnd() * (bb[3] - bb[1]);
        if (!J.pointInPoly(x, z, w.ring)) continue;
        const d = J.distToPoly(x, z, w.ring);
        if (d < 1.2 || d > 6.5) continue;
        let onBridge = false; for (const b of (J.bridges || [])) if (distSeg(x, z, b.a[0], b.a[1], b.b[0], b.b[1]) < b.w / 2 + 2.6) onBridge = true;
        if (onBridge) continue;
        basePts.push([x, z, d]); n++;
      }
    });
    const padGeo = new THREE.CircleGeometry(1, 7); padGeo.rotateX(-PI / 2);
    const pads = new THREE.InstancedMesh(padGeo, new THREE.MeshLambertMaterial({ color: 0x4f9e62, side: THREE.DoubleSide }), basePts.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    basePts.forEach((p, i) => {
      const s = 0.35 + rnd() * 0.55;
      m4.compose(v.set(p[0], 0.095, p[1]), q.setFromEuler(e.set(0, rnd() * 6, 0)), sc.set(s, 1, s * (0.85 + rnd() * 0.2))); pads.setMatrixAt(i, m4);
    });
    J.scene.add(pads);
    const lotusCount = Math.floor(basePts.length * 0.35);
    const petals = new THREE.InstancedMesh(new THREE.ConeGeometry(0.14, 0.42, 5), new THREE.MeshLambertMaterial({ color: 0xf78fb0 }), lotusCount * 6);
    const cores = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshLambertMaterial({ color: 0xffd34d }), lotusCount);
    let pi = 0;
    for (let i = 0; i < lotusCount; i++) {
      const p = basePts[(i * 7 + 3) % basePts.length];
      const x = p[0] + (rnd() - 0.5) * 0.5, z = p[1] + (rnd() - 0.5) * 0.5, y = 0.33;
      m4.compose(v.set(x, y + 0.08, z), q.identity(), sc.set(1, 1, 1)); cores.setMatrixAt(i, m4);
      for (let k = 0; k < 6; k++) {
        const a = k * PI / 3 + i, px2 = x + Math.cos(a) * 0.16, pz2 = z + Math.sin(a) * 0.16;
        q.setFromEuler(e.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55));
        m4.compose(v.set(px2, y + 0.08, pz2), q, sc.set(1, 1, 1)); petals.setMatrixAt(pi++, m4);
      }
    }
    J.scene.add(petals, cores);
    // 芦苇
    const reedGeo = new THREE.ConeGeometry(0.05, 1.5, 4); reedGeo.translate(0, 0.75, 0);
    const reeds = [];
    D.waters.forEach(w => {
      if (w.ring.length < 12) return;
      const bb = J.bbox(w.ring); let n = 0, tries = 0;
      while (n < 12 && tries < 140) {
        tries++;
        const x = bb[0] + rnd() * (bb[2] - bb[0]), z = bb[1] + rnd() * (bb[3] - bb[1]);
        if (J.pointInPoly(x, z, w.ring) && J.distToPoly(x, z, w.ring) < 2.2) {
          for (let k = 0; k < 5; k++) reeds.push({ x: x + (rnd() - 0.5) * 1.2, z: z + (rnd() - 0.5) * 1.2, h: 0.8 + rnd() * 0.9, r: rnd() * 0.2 - 0.1 });
          n++;
        }
      }
    });
    if (reeds.length) {
      const im = new THREE.InstancedMesh(reedGeo, new THREE.MeshLambertMaterial({ color: 0x8fb762 }), reeds.length);
      reeds.forEach((r, i) => { m4.compose(v.set(r.x, 0.05, r.z), q.setFromEuler(e.set(r.r, 0, r.r * 0.6)), sc.set(1, r.h, 1)); im.setMatrixAt(i, m4); });
      J.scene.add(im);
    }
    // 石头
    const rocks = [];
    D.waters.forEach(w => {
      if (w.ring.length < 12) return;
      for (let n = 0; n < 3; n++) for (let t = 0; t < 25; t++) {
        const bb = J.bbox(w.ring); const x = bb[0] + rnd() * (bb[2] - bb[0]), z = bb[1] + rnd() * (bb[3] - bb[1]);
        if (J.pointInPoly(x, z, w.ring) && J.distToPoly(x, z, w.ring) < 1.6) { rocks.push({ x, z, s: 0.5 + rnd() * 0.7 }); break; }
      }
    });
    const rk = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), J.flatMat({ color: 0xb9b5aa }), rocks.length);
    rocks.forEach((r, i) => { m4.compose(v.set(r.x, 0.14, r.z), q.setFromEuler(e.set(rnd(), rnd() * 6, rnd())), sc.set(r.s * 1.3, r.s * 0.75, r.s)); rk.setMatrixAt(i, m4); });
    rk.castShadow = true; J.scene.add(rk);
    // 小鸭
    J.ducks = [];
    const duckDefs = [
      { cx: 140, cz: 112, rx: 8, rz: 5, sp: 0.28 }, { cx: 192, cz: 128, rx: 7, rz: 10, sp: 0.22 },
      { cx: 208, cz: 150, rx: 5, rz: 7, sp: 0.25 }, { cx: -48, cz: 162, rx: 6, rz: 4, sp: 0.3 },
      { cx: -22, cz: 170, rx: 4, rz: 3, sp: 0.26 }, { cx: 96, cz: 130, rx: 7, rz: 4, sp: 0.24 }
    ];
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff }), beakMat = new THREE.MeshLambertMaterial({ color: 0xff9a2e });
    duckDefs.slice(0, 4).forEach((d, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), bodyMat); body.scale.set(1.35, 0.72, 0.85); body.position.y = 0.2; g.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 5), bodyMat); tail.rotation.z = 0.9; tail.position.set(-0.52, 0.34, 0); g.add(tail);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.36, 6), bodyMat); neck.position.set(0.34, 0.48, 0); g.add(neck);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), bodyMat); head.position.set(0.4, 0.7, 0); g.add(head);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), beakMat); beak.rotation.z = -PI / 2; beak.position.set(0.63, 0.67, 0); g.add(beak);
      g.position.set(d.cx, 0.1, d.cz); g.scale.setScalar(1.0 + (i % 2) * 0.18);
      J.scene.add(g); J.ducks.push({ g, def: d, ph: i * 1.7 });
    });
  }

  // ================= 周边：OSM 真实建筑、体育场、方山 =================
  function buildSurroundings() {
    const scene = J.scene, campus = O.campus;
    // ---- OSM 建筑（仅校园外） ----
    const roofM = new THREE.MeshLambertMaterial({ color: 0x9da4ab });
    const styleByKind = {
      apartments: ['cityA', 'cityB', 'cityA', 'hotel'], school: ['teach3', 'teach1', 'lab'], college: ['teach4'], university: ['teach4'],
      commercial: ['tech4', 'cityA'], retail: ['canteen2', 'cityB'], industrial: ['utility', 'factory'], house: ['cityB', 'cityA'], detached: ['cityB'],
      terrace: ['cityB'], dormitory: ['dormN'], hospital: ['cityA'], office: ['tech2', 'cityA'], roof: ['utility'], hut: ['utility'], yes: ['cityA', 'cityB', 'utility2', 'teach3']
    };
    let cnt = 0;
    for (const b of O.buildings) {
      const c = J.centroid(b.ring);
      if (J.pointInPoly(c[0], c[1], campus) || J.distToPoly(c[0], c[1], campus) < 4) continue;
      const bb = J.bbox(b.ring);
      if (bb[0] < -950 || bb[2] > 1300 || bb[1] < -1300 || bb[3] > 1150) continue;
      if (b.area < 30) continue;
      const hash = (parseInt(b.id.split('/')[1], 10) || 7) % 97;
      let h, floors, styles = styleByKind[b.kind] || styleByKind.yes;
      if (b.kind === 'apartments') { h = 36 + (hash % 5) * 7; floors = Math.round(h / 3); }
      else if (b.kind === 'school' || b.kind === 'college') { h = 15 + (hash % 3) * 3; floors = Math.round(h / 3.6); }
      else if (b.kind === 'industrial') { h = 9 + (hash % 3) * 2; floors = 2; }
      else if (b.kind === 'house' || b.kind === 'detached') { h = 8 + (hash % 2) * 2; floors = 2; }
      else { h = J.clamp(10 + b.area / 320 + (hash % 3) * 2, 10, 30); floors = Math.max(2, Math.round(h / 3.6)); }
      const style = styles[hash % styles.length];
      const geo = new THREE.ExtrudeGeometry(J.shapeXZ(b.ring), { depth: h, bevelEnabled: false, steps: 1 });
      geo.rotateX(-PI / 2);
      const wall = J.getWallMaterial(style, hash % 3);
      const roof = new THREE.MeshLambertMaterial({ color: J.getRoofColor(style) });
      const mesh = new THREE.Mesh(geo, [roof, wall]);
      mesh.castShadow = (bb[2] > -760 && bb[0] < 760 && bb[3] > -820 && bb[1] < 800);
      mesh.receiveShadow = false;
      scene.add(mesh);
      // 屋顶压顶
      const sg = new THREE.ExtrudeGeometry(J.shapeXZ(J.scaleRing(b.ring, 1.02)), { depth: 0.45, bevelEnabled: false });
      sg.rotateX(-PI / 2); sg.translate(0, h - 0.05, 0);
      const slab = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ color: new THREE.Color(J.getRoofColor(style)).multiplyScalar(0.85) }));
      scene.add(slab);
      cnt++;
    }
    J._osmBldCount = cnt;

    // ---- 江宁体育中心体育场（OSM leisure=stadium） ----
    const stadium = (O.greens || []).find(g => g.leisure === 'stadium');
    if (stadium) {
      const ring = stadium.ring, hS = 19;
      const geo = new THREE.ExtrudeGeometry(J.shapeXZ(ring), { depth: hS, bevelEnabled: false });
      geo.rotateX(-PI / 2);
      const wall = J.getWallMaterial('tech4', 1);
      const mesh = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ color: 0xdfe6ec }), wall]);
      mesh.castShadow = true; scene.add(mesh);
      const rim = new THREE.Mesh(J.flatGeometry(J.scaleRing(ring, 1.025), hS + 0.12), new THREE.MeshLambertMaterial({ color: 0xf2f5f8 })); scene.add(rim);
      const stand = new THREE.Mesh(J.flatGeometry(J.scaleRing(ring, 0.84), hS + 0.2), new THREE.MeshLambertMaterial({ color: 0xcfd7de })); scene.add(stand);
      const track = new THREE.Mesh(J.flatGeometry(J.scaleRing(ring, 0.72), hS + 0.3), new THREE.MeshLambertMaterial({ color: 0xc85a4a })); scene.add(track);
      const field = new THREE.Mesh(J.flatGeometry(J.scaleRing(ring, 0.5), hS + 0.4), new THREE.MeshLambertMaterial({ color: 0x5aa65a })); scene.add(field);
    }

    // ---- 方山（校园西侧，平顶火山地貌）与远山 ----
    const hillMat = J.flatMat({ color: 0x7aa78a }), hillMat2 = J.flatMat({ color: 0x6c9a84 }), hillMat3 = J.flatMat({ color: 0x89b095 });
    function hill(x, z, rTop, rBot, h, mat, seg, sx) {
      const g = new THREE.CylinderGeometry(rTop, rBot, h, seg || 9, 2, false);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        if (Math.abs(y) < h / 2 - 0.1) {
          const k = 1 + Math.sin(p.getX(i) * 0.013 + p.getZ(i) * 0.017) * 0.13;
          p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + Math.sin(p.getX(i) * 0.02) * h * 0.05);
        }
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.position.set(x, h / 2 - 2, z); if (sx) m.scale.x = sx; scene.add(m); return m;
    }
    const fang = hill(-1480, 260, 300, 700, 205, hillMat, 11, 1.15);
    hill(-1330, 1010, 150, 420, 115, hillMat2, 9, 1.1);
    hill(-1760, -480, 190, 480, 155, hillMat3, 9, 1.05);
    hill(-1950, 720, 175, 440, 135, hillMat2, 8, 1.0);
    // 定林寺塔（意向）
    const pag = new THREE.Group(); pag.position.set(-1480, 203, 260);
    const pm1 = J.flatMat({ color: 0x9a5a48 }), pm2 = J.flatMat({ color: 0x6f7d86 });
    for (let i = 0; i < 5; i++) {
      const s = 1 - i * 0.13;
      const body = new THREE.Mesh(new THREE.BoxGeometry(9 * s, 6.5, 9 * s), pm1); body.position.y = 3 + i * 9; pag.add(body);
      const eave = new THREE.Mesh(new THREE.BoxGeometry(14 * s, 1.6, 14 * s), pm2); eave.position.y = 6.9 + i * 9; pag.add(eave);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 11, 6), pm2); spire.position.y = 52; pag.add(spire);
    pag.scale.setScalar(1.6); scene.add(pag);
    const dotMat = J.flatMat({ color: 0x5e8d76 }), blobGeo = new THREE.ConeGeometry(1, 1, 6);
    for (let i = 0; i < 44; i++) {
      const a = rnd() * PI * 2, rad = 340 + rnd() * 280;
      const t = J.clamp((rad - 300) / (700 - 300), 0, 1);
      const hh = 203 * (1 - t) - 6;
      const x = -1480 + Math.cos(a) * rad * 1.15, z = 260 + Math.sin(a) * rad;
      const blob = new THREE.Mesh(blobGeo, dotMat); const s = 14 + rnd() * 16;
      blob.scale.set(s, s * 1.5, s); blob.position.set(x, hh + s * 0.5, z); scene.add(blob);
    }
    J.mountain = fang;
  }

  // ================= 夜间光点 / 萤火虫 =================
  function buildGlowPoints() {
    const list = J.lampGlowList || [];
    const mk = (arr, size, color, opacity) => {
      const pos = new Float32Array(arr.length * 3);
      arr.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.Points(g, new THREE.PointsMaterial({ map: J.glowTex, color, size, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.frustumCulled = false; J.scene.add(m); return m;
    };
    const small = list.filter(p => p.size < 8), big = list.filter(p => p.size >= 8);
    J.glowSmall = mk(small, 15, 0xffd489, 0);
    J.glowBig = mk(big, 34, 0xfff0c8, 0);
    const N = 80, pos = new Float32Array(N * 3), base = [];
    const zones = [[-80, 110, 230, 90], [-100, 300, 120, 150], [40, 620, 80, 120], [-150, 0, 150, 100]];
    for (let i = 0; i < N; i++) {
      const z0 = zones[i % zones.length];
      base.push({ x: z0[0] + (rnd() - 0.5) * z0[2], z: z0[1] + (rnd() - 0.5) * z0[3], y: 0.8 + rnd() * 3.2, ph: rnd() * 10, sp: 0.3 + rnd() * 0.6 });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ff = new THREE.Points(g, new THREE.PointsMaterial({ map: J.glowTex, color: 0xd8ff8a, size: 7, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    ff.frustumCulled = false; J.scene.add(ff);
    J.fireflies = { ff, base, pos };
  }

  J.buildProps = function () {
    buildOcc();
    buildVegetation();
    buildStreetLamps();
    buildPavilion();
    buildFountain();
    buildPlazaProps();
    buildLakeLife();
    buildSurroundings();
    buildGlowPoints();
  };

  // ================= 动画 =================
  J.animateProps = function (dt, t) {
    if (J.ducks) for (const d of J.ducks) {
      const def = d.def, a = t * def.sp + d.ph;
      d.g.position.x = def.cx + Math.cos(a) * def.rx;
      d.g.position.z = def.cz + Math.sin(a * 1.07) * def.rz;
      d.g.position.y = 0.1 + Math.sin(t * 1.8 + d.ph) * 0.025;
      const dx = -Math.sin(a) * def.rx, dz = Math.cos(a * 1.07) * def.rz * 1.07;
      d.g.rotation.y = Math.atan2(-dz, dx); d.g.rotation.z = Math.sin(t * 1.5 + d.ph) * 0.05;
    }
    if (J.flags) for (const f of J.flags) { f.rotation.y = Math.sin(t * 1.6 + f.position.z) * 0.25; }
    if (J.fountainSpray) {
      const s = J.fountainSpray, p = s.pos;
      for (let i = 0; i < s.seeds.length; i++) {
        const sd = s.seeds[i], tt = (t * sd.v + sd.ph * 3) % 1.0, up = tt < 0.5 ? tt * 2 : (1 - tt) * 2;
        p[i * 3] = Math.cos(sd.a) * sd.r * (0.3 + tt * 1.5); p[i * 3 + 1] = 3.2 + up * (2.4 + sd.r * 0.4); p[i * 3 + 2] = Math.sin(sd.a) * sd.r * (0.3 + tt * 1.5);
      }
      s.spray.geometry.attributes.position.needsUpdate = true;
    }
    if (J.fireflies) {
      const f = J.fireflies, p = f.pos;
      for (let i = 0; i < f.base.length; i++) {
        const b = f.base[i];
        p[i * 3] = b.x + Math.sin(t * b.sp + b.ph) * 4.5; p[i * 3 + 1] = b.y + Math.sin(t * b.sp * 1.7 + b.ph * 2) * 0.9; p[i * 3 + 2] = b.z + Math.cos(t * b.sp * 0.8 + b.ph) * 4.5;
      }
      f.ff.geometry.attributes.position.needsUpdate = true;
    }
  };

  J.updatePropsNight = function (st) {
    if (J.glowSmall) J.glowSmall.material.opacity = Math.pow(st.night, 1.2) * 0.9;
    if (J.glowBig) J.glowBig.material.opacity = Math.pow(st.night, 1.1) * 0.85;
    if (J.fireflies) J.fireflies.ff.material.opacity = Math.pow(st.night, 1.5) * 0.95;
  };

})(window.JIT);
