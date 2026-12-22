/* 建筑生成：按真实轮廓挤出 + 程序化立面 + 屋顶细节 + 标识 + 重点建筑定制 */
(function (J) {
  'use strict';
  const PI = Math.PI, D = window.CAMPUS_DATA, M = window.CAMPUS_META;
  J.buildingMeshes = [];
  J.pickables = J.pickables || [];
  J.buildingsById = {};
  J.labelSprites = [];
  J.signMeshes = [];

  function lambert(color) { return new THREE.MeshLambertMaterial({ color }); }
  function addBox(parent, w, h, d, mat, x, y, z, cast) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); if (cast) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m); return m;
  }
  function addCyl(parent, rt, rb, h, seg, mat, x, y, z, cast) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z); if (cast) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m); return m;
  }
  // 立面局部坐标组：原点位于墙面中点，+Z 朝外，+X 沿墙
  function facadeGroup(ring, dir, offset) {
    const dv = Array.isArray(dir) ? dir : J.DIRS[dir];
    const edge = dv ? J.findEdge(ring, dv) : null;
    if (!edge) return null;
    const n = [edge.nx, edge.nz];
    const g = new THREE.Group();
    g.position.set(edge.mx + n[0] * (offset || 0), 0, edge.mz + n[1] * (offset || 0));
    g.rotation.y = Math.atan2(n[0], n[1]);
    g.userData.edge = edge;
    return g;
  }

  // ---------- 通用入口雨棚 ----------
  function addEntrance(scene, b, h, dir, o) {
    o = o || {};
    const g = facadeGroup(b.rings[0], dir, 0);
    if (!g) return;
    const edge = g.userData.edge;
    const w = Math.min(o.w || 12, edge.len * 0.75);
    const depth = o.depth || 4.6, y = o.y || 4.6, thick = o.thick || 0.55;
    const color = o.color || '#f7f3ea';
    const mat = lambert(color), dark = lambert(o.accent || '#4b5563');
    if (o.terrace) {
      // 台基
      addBox(g, w + 8, 0.45, depth + 1.6, mat, 0, 0.225, depth / 2 + 0.4, true);
    }
    // 雨棚
    const roof = addBox(g, w, thick, depth, mat, 0, y, depth / 2, true);
    addBox(g, w + 0.5, thick * 0.35, depth + 0.5, dark, 0, y - thick * 0.45, depth / 2, false);
    // 立柱
    if (o.cols !== 0) {
      const n = o.cols || 2;
      for (let i = 0; i < n; i++) {
        const x = n === 1 ? 0 : (-w / 2 + 0.9) + i * (w - 1.8) / (n - 1);
        addCyl(g, 0.3, 0.34, y, 10, mat, x, y / 2, depth - 0.5, true);
      }
    }
    // 玻璃门
    const dw = Math.min(w * 0.55, 8.5), dh = Math.min(4.2, y - 0.7);
    addBox(g, dw, dh, 0.25, lambert('#2c5c82'), 0, dh / 2 + 0.2, 0.12, false);
    addBox(g, dw + 0.5, 0.3, 0.35, dark, 0, dh + 0.35, 0.15, false);
    // 台阶
    if (o.steps !== 0) {
      const ns = o.steps || 3, startZ = o.terrace ? depth + 1.2 : depth;
      for (let i = 0; i < ns; i++) {
        const sh = 0.2 * (ns - i);
        addBox(g, w * 0.86, sh, 0.62, lambert('#e3dccd'), 0, sh / 2, startZ + 0.31 + i * 0.62, false);
      }
    }
    // 标识
    let sign = null;
    if (o.sign) {
      sign = J.makeTextPlane(o.sign, o.signH || 2.2, { fill: o.signColor || '#ffffff', stroke: o.signStroke || 'rgba(0,0,0,0.35)', strokeW: 5 });
      sign.position.set(0, (o.signY != null ? o.signY : y + thick / 2 + (o.signH || 2.2) / 2 + 0.5), 0.6);
      g.add(sign);
      J.signMeshes.push(sign);
    }
    scene.add(g);
    return g;
  }

  // ---------- 图书馆：按卫星影像与官方轮廓重做的“回”字形红顶主楼 + 白色附楼 ----------
  // 本地坐标：A=(-54.8,56.4) 为西北角，u 沿东北侧长边 (A→B)，v 垂直向东南
  const LIB = { ax: -54.8, az: 56.4, ux: 0.946, uz: -0.324, vx: 0.324, vz: 0.946, ry: 0.329 };
  function libW(u, v, y) { return [LIB.ax + u * LIB.ux + v * LIB.vx, y || 0, LIB.az + u * LIB.uz + v * LIB.vz]; }
  function buildLibrary(scene) {
    const wallLib = J.getWallMaterial('library', 1);
    const wallWhite = J.getWallMaterial('libWhite', 2);
    const roofRed = new THREE.MeshLambertMaterial({ color: 0xc0553a });
    const roofRedD = new THREE.MeshLambertMaterial({ color: 0x9e4230 });
    const roofWhite = new THREE.MeshLambertMaterial({ color: 0xece6da });
    const roofWhiteD = new THREE.MeshLambertMaterial({ color: 0xcfc6b6 });
    const cream = new THREE.MeshLambertMaterial({ color: 0xf3ead8 });
    const glassM = new THREE.MeshLambertMaterial({ color: 0x2d5d83, emissive: 0x123a5c, emissiveIntensity: 0.25 });
    const tileRed = new THREE.MeshLambertMaterial({ color: 0xb64e37 });
    const wood = new THREE.MeshLambertMaterial({ color: 0x9a6a4a });
    const greenM = new THREE.MeshLambertMaterial({ color: 0x5e9f58 });
    J.customBlockRings = [];

    function toWorld(local) { return local.map(c => { const w = libW(c[0], c[1]); return [w[0], w[2]]; }); }
    function lbox(u, v, yb, w, h, d, mat, cast) {
      const p = libW(u, v, yb + h / 2);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(p[0], p[1], p[2]); m.rotation.y = LIB.ry;
      if (cast) { m.castShadow = true; m.receiveShadow = true; }
      scene.add(m); return m;
    }
    function lcyl(u, v, yb, h, r, mat, cast) {
      const p = libW(u, v, yb + h / 2);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 10), mat);
      m.position.set(p[0], p[1], p[2]);
      if (cast) { m.castShadow = true; m.receiveShadow = true; }
      scene.add(m); return m;
    }
    function block(outerLocal, holeLocal, h, wallMat, roofMat, slabMat, poi, cast) {
      const outer = toWorld(outerLocal), hole = holeLocal ? toWorld(holeLocal) : null;
      const geo = new THREE.ExtrudeGeometry(J.shapeXZ(outer, hole ? [hole] : null), { depth: h, bevelEnabled: false, steps: 1 });
      geo.rotateX(-PI / 2);
      const mesh = new THREE.Mesh(geo, [roofMat, wallMat]);
      mesh.castShadow = cast !== false; mesh.receiveShadow = true;
      mesh.userData.poiId = poi; mesh.userData.buildingId = poi;
      scene.add(mesh); J.buildingMeshes.push(mesh); J.pickables.push(mesh);
      const slabGeo = new THREE.ExtrudeGeometry(J.shapeXZ(outer, hole ? [hole] : null), { depth: 0.5, bevelEnabled: false });
      slabGeo.rotateX(-PI / 2); slabGeo.translate(0, h - 0.05, 0);
      const slab = new THREE.Mesh(slabGeo, slabMat || roofRedD);
      slab.castShadow = false; slab.receiveShadow = true; slab.userData.poiId = poi; slab.userData.buildingId = poi;
      scene.add(slab); J.buildingMeshes.push(slab); J.pickables.push(slab);
      J.customBlockRings.push(outer);
      return mesh;
    }
    function facadeText(text, u, v, y, hM, facing, opts) {
      const ang = { W: LIB.ry - PI / 2, S: LIB.ry, E: LIB.ry + PI / 2, N: LIB.ry + PI }[facing];
      const mesh = J.makeTextPlane(text, hM, opts);
      const p = libW(u, v, y);
      mesh.position.set(p[0], p[1], p[2]); mesh.rotation.y = ang;
      scene.add(mesh); J.signMeshes.push(mesh); return mesh;
    }

    // 1) “回”字形红顶主楼：外轮廓包含主环 + 东翼 + 南侧中厅，中庭天井为洞
    const H1 = 33.5;
    const ringOuter = [[0, -0.5], [85.2, -0.5], [85.2, 90.2], [64.2, 90.2], [64.2, 71.5], [32.6, 71.5], [32.6, 61.2], [0, 61.2]];
    const ringHole = [[23, 15], [65.5, 15], [65.5, 45.5], [23, 45.5]];
    block(ringOuter, ringHole, H1, wallLib, roofRed, roofRedD, 59, true);
    // 中庭玻璃采光顶（蓝玻璃 + 白色网格）
    const skyTex = J.canvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5f9fd4'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { ctx.fillStyle = (i + j) % 2 ? '#72b3e4' : '#568fc6'; ctx.fillRect(i * w / 8 + 2, j * h / 8 + 2, w / 8 - 4, h / 8 - 4); }
      ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 4;
      for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(i * w / 8, 0); ctx.lineTo(i * w / 8, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * h / 8); ctx.lineTo(w, i * h / 8); ctx.stroke(); }
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const skyGeo = new THREE.PlaneGeometry(39, 27); skyGeo.rotateX(-PI / 2);
    const skyMat = new THREE.MeshLambertMaterial({ map: skyTex, emissive: 0x2d5f8f, emissiveIntensity: 0.22 });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    { const p = libW(44.2, 30.2, 15.6); sky.position.set(p[0], p[1], p[2]); sky.rotation.y = LIB.ry; scene.add(sky); }
    J.nightEmissive.push({ mat: skyMat, max: 0.55 });
    // 中庭四壁（内侧浅色墙裙，避免从上方看到空心）
    const courtWall = new THREE.MeshLambertMaterial({ color: 0xe9dfcd, side: THREE.DoubleSide });
    for (const e of [[23, 15, 65.5, 15], [65.5, 15, 65.5, 45.5], [65.5, 45.5, 23, 45.5], [23, 45.5, 23, 15]]) {
      const a = libW(e[0], e[1], 15.4), b2 = libW(e[2], e[3], 15.4);
      const len = Math.hypot(b2[0] - a[0], b2[2] - a[2]);
      const cm = new THREE.Mesh(new THREE.PlaneGeometry(len, 15.6), courtWall);
      cm.position.set((a[0] + b2[0]) / 2, 7.7, (a[2] + b2[2]) / 2); cm.rotation.y = Math.atan2(b2[0] - a[0], b2[2] - a[2]) + PI / 2;
      scene.add(cm);
    }

    // 2) 南侧白色附楼（u 0..32.6, v 61..114.5, 高 24.5）
    block([[0, 61.0], [32.6, 61.0], [32.6, 114.5], [0, 114.5]], null, 24.5, wallWhite, roofWhite, roofWhiteD, 59, true);
    for (const vv of [72, 86, 100]) lbox(16.3, vv, 24.58, 22, 0.22, 3.4, new THREE.MeshLambertMaterial({ color: 0x6aa9dc, emissive: 0x235a8c, emissiveIntensity: 0.25 }), false);
    // 3) 东侧白色附楼（u 85.2..128.8, v 60.2..78, 高 20）+ 南侧屋顶露台（高 6.2）
    block([[85.2, 60.2], [128.8, 60.2], [128.8, 78.0], [85.2, 78.0]], null, 20, wallWhite, roofWhite, roofWhiteD, 59, true);
    for (const vv of [65.4, 72.4]) lbox(107, vv, 20.15, 32, 0.32, 3.0, new THREE.MeshLambertMaterial({ color: 0x6aa9dc, emissive: 0x235a8c, emissiveIntensity: 0.25 }), false);
    block([[85.2, 78.0], [128.8, 78.0], [128.8, 90.2], [85.2, 90.2]], null, 6.2, wallWhite, roofWhite, roofWhiteD, 59, false);
    // 露台廊架（棕色木格栅）+ 花池绿篱
    for (const uu of [90, 96, 102, 108, 114, 120, 126]) {
      lbox(uu, 84, 7.6, 0.3, 0.24, 11, wood, false);
      lbox(uu, 79.6, 6.4, 0.26, 3.1, 0.26, wood, false); lbox(uu, 88.4, 6.4, 0.26, 3.1, 0.26, wood, false);
    }
    lbox(107.5, 79.6, 9.35, 41, 0.22, 0.3, wood, false); lbox(107.5, 88.4, 9.35, 41, 0.22, 0.3, wood, false);
    for (const vv of [80.3, 87.6]) {
      lbox(111, vv, 6.3, 26, 0.5, 1.3, cream, false);
      lbox(111, vv, 6.8, 25, 0.62, 0.95, greenM, false);
    }

    // 4) 西侧主入口（面向方山 / 西桥广场）：玻璃门 + 橙红雨棚 + 立柱 + 台阶 + 标识
    for (let i = 0; i < 3; i++) lbox(-0.55 - i * 0.78, 38.5, 0, 0.95, 0.46 - i * 0.15, 17 + i * 1.0, i % 2 ? cream : roofWhiteD, false);
    lbox(-0.15, 38.5, 0.3, 0.45, 6.6, 10.8, glassM, false);
    for (const vv of [36.3, 38.5, 40.7]) lbox(-0.4, vv, 0.3, 0.5, 6.6, 0.22, cream, false);
    lbox(-0.45, 38.5, 7.0, 0.55, 0.25, 11.6, cream, false);
    lbox(-3.1, 38.5, 9.35, 6.6, 0.62, 18.2, tileRed, true);
    lbox(-3.1, 38.5, 9.05, 5.8, 0.32, 16.8, cream, false);
    for (const vv of [30.9, 35.8, 41.2, 46.1]) lcyl(-5.5, vv, 0, 9.4, 0.4, cream, true);
    facadeText('图 书 馆', -0.4, 38.5, H1 - 6.2, 3.5, 'W', { fill: '#fff6e0', stroke: 'rgba(70,30,12,0.6)', strokeW: 7 });
    facadeText('图书馆', -6.45, 38.5, 10.9, 2.5, 'W', { fill: '#fff6e2', stroke: 'rgba(110,45,22,0.7)', strokeW: 6, ls: 10 });
    // 南侧中厅入口（面向望山湖与湖心桥）：门 + 雨棚 + 台阶 + 标识
    lbox(48.4, 71.85, 0.2, 11, 5.8, 0.5, glassM, false);
    lbox(48.4, 74.3, 6.6, 15.5, 0.55, 5.2, tileRed, true);
    lbox(48.4, 74.3, 6.32, 14.2, 0.3, 4.4, cream, false);
    lcyl(42.2, 76.3, 0, 6.6, 0.34, cream, true); lcyl(54.6, 76.3, 0, 6.6, 0.34, cream, true);
    for (let i = 0; i < 3; i++) lbox(48.4, 72.2 + i * 0.8, 0, 18 + i * 1.0, 0.46 - i * 0.15, 1.0, i % 2 ? cream : roofWhiteD, false);
    facadeText('图书馆', 48.4, 71.9, 27.2, 3.2, 'S', { fill: '#fff6e0', stroke: 'rgba(70,30,12,0.6)', strokeW: 7, ls: 8 });
    // 东侧附楼标识
    facadeText('南京动漫图书馆', 129.0, 69.1, 12.5, 2.6, 'E', { fill: '#fff5df', stroke: 'rgba(40,40,50,0.55)', strokeW: 6 });

    // 5) 屋顶设备（不投射阴影）
    lbox(12, 7.5, H1 + 0.2, 8, 2.6, 5.2, cream, false);
    lbox(74, 76, H1 + 0.2, 7.5, 2.6, 5.5, cream, false);
    lbox(48, 6, H1 + 0.2, 9, 1.5, 4.4, roofWhite, false);
    lbox(18, 53, H1 + 0.2, 8, 1.4, 4.2, roofWhite, false);
    lbox(55, 53, H1 + 0.2, 6.5, 1.5, 4.0, roofWhite, false);

    // 6) 碰撞 / 高亮 / 中心信息
    // 入口门廊台阶与柱子区域
    J.customBlockRings.push(toWorld([[-7.4, 29.2], [0.3, 29.2], [0.3, 47.8], [-7.4, 47.8]]));
    J.customBlockRings.push(toWorld([[38.5, 71.5], [58.3, 71.5], [58.3, 78.0], [38.5, 78.0]]));
    const cw = libW(54, 50);
    J.libGeo = {
      center: [cw[0], cw[2]], height: H1,
      corners: toWorld([[-5, -5], [88, -5], [132.5, 58], [132.5, 93], [66, 93], [66, 118.5], [-5, 118.5]])
    };
  }

  // ---------- 体育馆：弧形屋顶 ----------
  function buildGymRoof(scene, b, h) {
    const rect = J.minAreaRect(b.rings[0]);
    const L = 63, W = 55, rise = 10.5, base = h;
    const grp = new THREE.Group();
    grp.position.set(rect.cx, 0, rect.cz);
    grp.rotation.y = -rect.angle;
    const N = 14, M2 = 6;
    const pos = [], idx = [];
    for (let i = 0; i <= M2; i++) {
      const x = -L / 2 + L * i / M2;
      for (let k = 0; k <= N; k++) {
        const th = -PI / 2 + PI * k / N;
        const z = (W / 2) * Math.sin(th);
        const y = base - 0.5 + rise * Math.cos(th);
        pos.push(x, y, z);
      }
    }
    for (let i = 0; i < M2; i++) for (let k = 0; k < N; k++) {
      const a = i * (N + 1) + k, b2 = a + 1, c = a + (N + 1), d = c + 1;
      idx.push(a, c, b2, b2, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const roofMat = J.flatMat({ color: 0xdde7f0, flatShading: true, side: THREE.DoubleSide });
    const roof = new THREE.Mesh(geo, roofMat); roof.castShadow = true; roof.receiveShadow = true;
    grp.add(roof);
    // 屋顶采光带
    const stripMat = new THREE.MeshLambertMaterial({ color: 0x6fb3e6, emissive: 0x1f4f7a, emissiveIntensity: 0.25 });
    for (const x of [-13, 0, 13]) {
      const pts = [];
      const w = 2.4;
      for (let k = 0; k <= N; k++) {
        const th = -PI / 2 + PI * k / N;
        const z = (W / 2) * Math.sin(th), y = base - 0.5 + rise * Math.cos(th) + 0.18;
        pts.push([x - w / 2, y, z], [x + w / 2, y, z]);
      }
      const p = [], ix = [];
      for (let k = 0; k < pts.length; k++) p.push(pts[k][0], pts[k][1], pts[k][2]);
      for (let k = 0; k < N; k++) { const a = k * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sg.setIndex(ix); sg.computeVertexNormals();
      grp.add(new THREE.Mesh(sg, stripMat));
    }
    // 两端玻璃山墙
    const gableMat = new THREE.MeshLambertMaterial({ color: 0x4d8ec9, emissive: 0x1a4a7a, emissiveIntensity: 0.2 });
    for (const sx of [-1, 1]) {
      const shape = new THREE.Shape();
      shape.moveTo(-W / 2, 0);
      for (let k = 0; k <= N; k++) { const th = -PI / 2 + PI * k / N; shape.lineTo((W / 2) * Math.sin(th), rise * Math.cos(th) - 0.5); }
      shape.lineTo(W / 2, 0); shape.closePath();
      const gm = new THREE.Mesh(new THREE.ShapeGeometry(shape), gableMat);
      gm.rotation.y = sx * PI / 2; gm.position.set(sx * (L / 2 - 0.15), base, 0);
      grp.add(gm);
      // 山墙竖框
      const fm = lambert('#ffffff');
      for (const zz of [-14, 0, 14]) addBox(grp, 0.5, 1, 0.6, fm, sx * (L / 2 + 0.05), base + 4, zz, false).scale.set(0.5, 8, 1);
    }
    // 屋顶标识：竖立在东南端山墙上方，面向南苑生活区
    const sign = J.makeTextPlane('体育馆', 4.2, { fill: '#ffffff', stroke: 'rgba(20,50,80,0.6)', strokeW: 7, ls: 8 });
    const signHolder = new THREE.Group();
    signHolder.add(sign);
    signHolder.position.set(L / 2 + 1.4, base + rise + 2.2, 0);
    signHolder.rotation.y = PI / 2; // 平面法线指向本地 +X
    grp.add(signHolder); J.signMeshes.push(sign);
    // 支架
    addBox(grp, 0.3, 3.2, 9, lambert('#8fa0b0'), L / 2 + 0.6, base + rise - 0.2, 0, false);
    scene.add(grp);
  }

  // ---------- 行政楼：门廊 + 钟 ----------
  function buildAdminExtras(scene, b, h) {
    const g = addEntrance(scene, b, h, 'W', { w: 13, depth: 5.2, y: 8.2, thick: 0.6, color: '#fff7ea', accent: '#9d4a3c', cols: 4, steps: 4, terrace: true, sign: '行政楼', signH: 2.6, signColor: '#fff3da', signStroke: 'rgba(110,45,30,0.65)' });
    if (g) {
      // 山花（三角楣）
      const shape = new THREE.Shape(); shape.moveTo(-7, 0); shape.lineTo(7, 0); shape.lineTo(0, 3.2); shape.closePath();
      const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: false }), lambert('#f7ead7'));
      ped.position.set(0, 8.5, 0.4); ped.castShadow = true; g.add(ped);
      // 圆钟
      const clock = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), lambert('#fffaf0'));
      clock.position.set(0, 9.7, 1.16); g.add(clock);
      const rim = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.4, 24), lambert('#9d4a3c')); rim.position.set(0, 9.7, 1.17); g.add(rim);
      const hh = addBox(g, 0.14, 0.8, 0.05, lambert('#3f3a36'), 0.22, 10.05, 1.2, false); hh.rotation.z = -0.9;
      const mh = addBox(g, 0.1, 1.05, 0.05, lambert('#3f3a36'), -0.14, 9.45, 1.2, false); mh.rotation.z = 0.35;
    }
  }

  // ---------- 科技楼1：楼冠与天线 ----------
  function buildTechTowerExtras(scene, b, h) {
    const rect = J.minAreaRect(b.rings[0]);
    const grp = new THREE.Group(); grp.position.set(rect.cx, 0, rect.cz); grp.rotation.y = -rect.angle;
    const crownMat = new THREE.MeshLambertMaterial({ color: 0x5d9ad6, emissive: 0x2a5f9e, emissiveIntensity: 0 });
    J.nightEmissive.push({ mat: crownMat, max: 0.55 });
    const frame = lambert('#eef3f8');
    // 楼冠竖向玻璃格栅
    const cw = rect.L * 0.80, cd = rect.W * 0.76;
    addBox(grp, cw, 6.5, cd, lambert('#dfe8f1'), 0, h + 3.25, 0, true);
    const cn = 7, cn2 = 4;
    for (let i = 0; i <= cn; i++) {
      const x = -cw / 2 + cw * i / cn;
      addBox(grp, 0.65, 6.2, cd + 0.3, crownMat, x, h + 3.25, 0, false);
    }
    for (const sz of [-1, 1]) addBox(grp, cw + 0.3, 6.2, 0.6, crownMat, 0, h + 3.25, sz * (cd / 2), false);
    // 白色边框
    addBox(grp, rect.L * 0.84, 0.8, rect.W * 0.80, frame, 0, h + 0.4, 0, true);
    addBox(grp, rect.L * 0.84, 0.7, rect.W * 0.80, frame, 0, h + 6.8, 0, true);
    // 发光灯带（夜间亮起）
    const stripMat = new THREE.MeshLambertMaterial({ color: 0x9fd8ff, emissive: 0x7fc8ff, emissiveIntensity: 0, transparent: true, opacity: 0.95 });
    J.nightEmissive.push({ mat: stripMat, max: 1.5 });
    for (const sx of [-1, 1]) addBox(grp, 0.5, 5.2, rect.W * 0.78, stripMat, sx * rect.L * 0.41, h + 3.3, 0, false);
    for (const sz of [-1, 1]) addBox(grp, rect.L * 0.82, 5.2, 0.5, stripMat, 0, h + 3.3, sz * rect.W * 0.39, false);
    // 天线桅杆
    addCyl(grp, 0.35, 0.7, 14, 8, frame, 0, h + 6.8 + 7, 0, false);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5a4a, toneMapped: false }));
    beacon.position.set(0, h + 21.3, 0); grp.add(beacon);
    J.beacons.push(beacon);
    scene.add(grp);
  }

  // ---------- 屋顶细节 ----------
  const solarMats = {
    panel: new THREE.MeshLambertMaterial({ color: 0x2e5fa8, emissive: 0x0a2145, emissiveIntensity: 0.25 }),
    tank: new THREE.MeshLambertMaterial({ color: 0xf1f3f5 }),
    leg: new THREE.MeshLambertMaterial({ color: 0x8d949c })
  };
  function addSolarHeater(parent, x, y, z, rot) {
    // 记录位置，全部建筑完成后再以 InstancedMesh 一次性生成
    if (!J._solarUnits) J._solarUnits = [];
    J._solarUnits.push({ x: x, y: y, z: z, rot: rot });
  }
  function buildSolarHeaters(scene) {
    const units = J._solarUnits || []; if (!units.length) return;
    const tankG = new THREE.CylinderGeometry(0.34, 0.34, 2.0, 8); tankG.rotateZ(PI / 2); tankG.translate(0, 1.0, 0.3);
    const panelG = new THREE.BoxGeometry(2.2, 0.09, 1.75); panelG.rotateX(0.5); panelG.translate(0, 0.86, -0.55);
    const frameG = new THREE.BoxGeometry(1.9, 0.62, 1.5); frameG.translate(0, 0.31, -0.32);
    const mk = (geo, mat) => {
      const im = new THREE.InstancedMesh(geo, mat, units.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
      units.forEach((u, i) => { m4.compose(v.set(u.x, u.y, u.z), q.setFromEuler(e.set(0, u.rot, 0)), sc); im.setMatrixAt(i, m4); });
      scene.add(im); return im;
    };
    mk(tankG, solarMats.tank); mk(panelG, solarMats.panel); mk(frameG, solarMats.leg);
  }
  function addRoofDetails(scene, b, m, def) {
    const ring = b.rings[0], h = m.h;
    const inside = (x, z, margin) => J.pointInPoly(x, z, ring) && J.distToPoly(x, z, ring) > margin;
    const rect = J.minAreaRect(ring);
    const grp = new THREE.Group();
    const roofCol = new THREE.Color(def.roof);
    const capLight = new THREE.Color(m.style.indexOf('dorm') === 0 || m.style === 'canteen' || m.style === 'teach' ? '#f3ede2' : '#e7ebef');
    const matLight = lambert(capLight.getHex()), matGrey = lambert(0xc6ccd3), matDark = lambert(0x9aa4b0);
    const ang = -rect.angle, cx = rect.cx, cz = rect.cz;

    if (m.style === 'dormS' || m.style === 'dormN') {
      // 太阳能热水器 2 组
      for (const t of [-0.26, 0.24]) {
        const lx = t * rect.L, lz = (t < 0 ? -0.08 : 0.08) * rect.W;
        const wx = cx + Math.cos(rect.angle) * lx - Math.sin(rect.angle) * lz;
        const wz = cz + Math.sin(rect.angle) * lx + Math.cos(rect.angle) * lz;
        if (inside(wx, wz, 2.2)) addSolarHeater(grp, wx, h, wz, ang + PI); // 面板朝南
      }
      // 楼梯间小房
      const sOff = [0.40 * rect.L, 0];
      const sx = cx + Math.cos(rect.angle) * sOff[0], sz = cz + Math.sin(rect.angle) * sOff[0];
      if (inside(sx, sz, 3)) {
        const bulk = addBox(grp, 5.2, 2.5, 4.2, matLight, sx, h + 1.25, sz, true); bulk.rotation.y = ang;
        const cap = addBox(grp, 5.8, 0.28, 4.8, lambert(roofCol.clone().multiplyScalar(0.85).getHex()), sx, h + 2.64, sz, true); cap.rotation.y = ang;
      }
    } else if (m.style === 'shop' || m.style === 'kiosk') {
      // 小店屋顶：小烟囱/招牌
      addBox(grp, 1.4, 1.2, 1.4, matLight, cx + 4, h + 0.6, cz, true);
      addCyl(grp, 0.42, 0.46, 2.0, 8, lambert(roofCol.clone().multiplyScalar(0.8).getHex()), cx - rect.L * 0.28, h + 1.0, cz + 1, false);
    } else if (m.style === 'tech1') {
      // 已由专属函数处理
    } else if (m.style === 'library' || m.style === 'gym' || m.style === 'tech3') {
      // 各自有专属屋顶，仅加少量设备
      if (m.style === 'library') {
        // 屋顶采光中庭
        const skyMat = new THREE.MeshLambertMaterial({ color: 0x5d9fd6, emissive: 0x2a6aa6, emissiveIntensity: 0.25 });
        const dome = addBox(grp, 26, 3.4, 15, skyMat, cx, h + 0.55 + 1.7, cz - 2, true); dome.rotation.y = ang;
        const rim = addBox(grp, 28, 0.5, 17, lambert('#e9dcc4'), cx, h + 0.75, cz - 2, true); rim.rotation.y = ang;
        const rim2 = addBox(grp, 27.2, 0.4, 16.2, lambert('#d65a3d'), cx, h + 4.0, cz - 2, true); rim2.rotation.y = ang;
        // 设备层
        addBox(grp, 7, 2.2, 6, matLight, cx + 26, h + 1.65, cz - 22, true);
      }
    } else if (m.style === 'tech2' || m.style === 'tech4' || m.style === 'hall' || m.style === 'activity' || m.style === 'canteen' || m.style === 'canteen2' || m.style === 'hotel' || m.style === 'utility2' || m.style === 'admin' || m.style === 'factory') {
      // 楼梯间/设备房
      const bx = cx + Math.cos(rect.angle) * (-rect.L * 0.28), bz = cz + Math.sin(rect.angle) * (-rect.L * 0.28);
      if (inside(bx, bz, 3)) {
        const bulk = addBox(grp, 7, 2.9, 5.5, matLight, bx, h + 1.9, bz, true); bulk.rotation.y = ang;
        const cap = addBox(grp, 7.6, 0.3, 6.1, lambert(roofCol.clone().multiplyScalar(0.88).getHex()), bx, h + 3.5, bz, true); cap.rotation.y = ang;
      }
      // 空调机组
      const ax = cx + Math.cos(rect.angle) * (rect.L * 0.22) - Math.sin(rect.angle) * (rect.W * 0.15);
      const az = cz + Math.sin(rect.angle) * (rect.L * 0.22) + Math.cos(rect.angle) * (rect.W * 0.15);
      if (inside(ax, az, 2.5)) {
        const ac = addBox(grp, 8, 1.6, 5, matGrey, ax, h + 1.35, az, true); ac.rotation.y = ang;
        for (let k = -1; k <= 1; k++) { const fan = addCyl(grp, 1.15, 1.15, 0.35, 10, matDark, ax + Math.cos(rect.angle) * k * 2.4, h + 2.3, az + Math.sin(rect.angle) * k * 2.4, false); }
      }
      if (m.style === 'hotel' || m.style === 'activity') {
        const bx2 = cx + Math.cos(rect.angle) * (rect.L * 0.26), bz2 = cz + Math.sin(rect.angle) * (rect.L * 0.26);
        if (inside(bx2, bz2, 3)) { const bulk2 = addBox(grp, 6, 2.4, 5, matLight, bx2, h + 1.65, bz2, true); bulk2.rotation.y = ang; }
      }
    } else if (m.style === 'teach1' || m.style === 'teach2' || m.style === 'teach3' || m.style === 'teach4' || m.style === 'teach5' || m.style === 'lab') {
      const bx = cx + Math.cos(rect.angle) * (-rect.L * 0.30), bz = cz + Math.sin(rect.angle) * (-rect.L * 0.30);
      if (inside(bx, bz, 2.5)) {
        const bulk = addBox(grp, 5.5, 2.7, 4.6, matLight, bx, h + 1.8, bz, true); bulk.rotation.y = ang;
        const cap = addBox(grp, 6.0, 0.3, 5.1, lambert(roofCol.clone().multiplyScalar(0.86).getHex()), bx, h + 3.3, bz, true); cap.rotation.y = ang;
      }
    } else if (m.style === 'gatehouse' || m.style === 'utility') {
      // 小型屋顶水箱
      if (m.floors > 1 && inside(cx, cz, 4)) addCyl(grp, 1.4, 1.4, 2.2, 10, matGrey, cx + 2, h + 1.55, cz + 1, true);
    }
    // 屋顶小件不参与阴影投射，降低阴影通道绘制开销
    grp.traverse(o => { if (o.isMesh) o.castShadow = false; });
    if (grp.children.length) scene.add(grp);
  }

  // ---------- 单体建筑 ----------
  function buildOne(b) {
    const m = M.B[b.id];
    const def = J.getStyle(m.style);
    if (m.style === 'gatehouse') return; // 门卫与校门统一在 props.js 中定制
    if (b.id === 59) return; // 图书馆由 buildLibrary 专属建模（回字形红顶 + 白色附楼）
    const ring = b.rings[0];
    const h = m.h;
    const variant = (b.id * 7 + b.id % 3) % 3;

    const shape = J.shapeXZ(ring);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 1, steps: 1 });
    geo.rotateX(-PI / 2);

    const wallMat = J.getWallMaterial(m.style, variant);
    const roofMat = new THREE.MeshLambertMaterial({ color: def.roof });
    const mesh = new THREE.Mesh(geo, [roofMat, wallMat]);
    mesh.castShadow = true; mesh.receiveShadow = true;
    mesh.userData.buildingId = b.id; mesh.userData.poiId = b.id;
    mesh.name = 'bld_' + b.id;
    J.scene.add(mesh);
    J.buildingMeshes.push(mesh); J.pickables.push(mesh);

    // 屋顶挑檐
    if (m.style !== 'kiosk' && m.style !== 'shop') {
      const over = 1.035;
      const slabShape = J.shapeXZ(J.scaleRing(ring, over));
      const sg = new THREE.ExtrudeGeometry(slabShape, { depth: 0.55, bevelEnabled: false });
      sg.rotateX(-PI / 2); sg.translate(0, h - 0.05, 0);
      const darkRoof = new THREE.Color(def.roof).multiplyScalar(0.82);
      const slab = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ color: darkRoof }));
      slab.castShadow = true; slab.receiveShadow = true;
      slab.userData.buildingId = b.id; slab.userData.poiId = b.id;
      J.scene.add(slab); J.buildingMeshes.push(slab); J.pickables.push(slab);
    }

    // 屋顶细节
    addRoofDetails(J.scene, b, m, def);

    // 楼体标识（贴在立面上）
    const addFacadeSign = (sign) => {
      const g = facadeGroup(ring, sign.dir, 0.35);
      if (!g) return;
      const edge = g.userData.edge;
      let sh = sign.big ? Math.min(8.5, edge.len * 0.15) : 2.6;
      if (sign.small) sh = 1.4;
      let plane = J.makeTextPlane(sign.text, sh, { fill: sign.color || '#fff7e6', stroke: sign.stroke || 'rgba(20,30,45,0.45)', strokeW: 6, ls: sign.big ? 10 : 3 });
      const maxW = edge.len * 0.86;
      if (plane.geometry.parameters.width > maxW) {
        const k = maxW / plane.geometry.parameters.width;
        plane.scale.set(k, k, 1);
      }
      let sy = sign.y != null ? h * sign.y : h - 2.2;
      if (sign.big) sy = h - Math.max(5.2, h * 0.085);
      plane.position.set(0, sy, 0.25);
      g.add(plane); J.signMeshes.push(plane); J.scene.add(g);
    };
    if (m.sign) addFacadeSign(m.sign);
    if (m.sign2) addFacadeSign(m.sign2);

    // 专属建筑
    if (b.id === 2) buildGymRoof(J.scene, b, h);
    if (b.id === 23) buildAdminExtras(J.scene, b, h);
    if (b.id === 54) buildTechTowerExtras(J.scene, b, h);
    if (b.id === 62) {
      addEntrance(J.scene, b, h, 'W', { w: 14, depth: 5.5, y: 5.2, thick: 0.65, color: '#fff3e4', accent: '#b9573e', cols: 4, steps: 4, terrace: true, sign: '大学生活动中心', signH: 2.4, signColor: '#fff5e6', signStroke: 'rgba(120,50,30,0.65)' });
    }
    if (b.id === 12) {
      addEntrance(J.scene, b, h, 'SW', { w: 12, depth: 4.4, y: 5.0, thick: 0.6, color: '#fff6e6', accent: '#d1603f', cols: 3, steps: 3, sign: '南苑食堂', signH: 2.5, signColor: '#fff7e8', signStroke: 'rgba(120,60,20,0.6)' });
    }
    if (b.id === 42) {
      addEntrance(J.scene, b, h, 'E', { w: 11, depth: 4.2, y: 5.0, thick: 0.6, color: '#fff6e6', accent: '#d1603f', cols: 3, steps: 3, sign: '北苑餐厅', signH: 2.5, signColor: '#fff7e8', signStroke: 'rgba(120,60,20,0.6)' });
    }
    if (b.id === 26 || b.id === 27 || b.id === 28) {
      addEntrance(J.scene, b, h, 'SE2', { w: 8, depth: 3.6, y: 4.4, thick: 0.5, color: '#fbf7f0', accent: '#5f7d8c', cols: 2, steps: 3, sign: null });
    }
    if (b.id === 52) {
      addEntrance(J.scene, b, h, 'N', { w: 10, depth: 4.2, y: 4.8, thick: 0.55, color: '#fff4e2', accent: '#6d5a4d', cols: 3, steps: 3, sign: '学术交流中心', signH: 2.0, signColor: '#fff3da', signStroke: 'rgba(60,40,25,0.6)' });
    }
    if (b.id === 45 || b.id === 57 || b.id === 82) {
      addEntrance(J.scene, b, h, 'E', { w: 12, depth: 4.8, y: 6.0, thick: 0.5, color: '#f2f6fa', accent: '#4a86c8', cols: 3, steps: 3, sign: null });
    }
  }

  J.buildBuildings = function () {
    J.nightEmissive = J.nightEmissive || [];
    J.beacons = J.beacons || [];
    for (const b of D.buildings) {
      if (M.SPORTS[b.id]) continue;
      if (!M.B[b.id]) { console.warn('missing meta for building', b.id, b.name); continue; }
      J.buildingsById[b.id] = b;
      buildOne(b);
    }
    buildLibrary(J.scene);
    // 名称标签
    const labels = new THREE.Group(); labels.name = 'labels';
    J.scene.add(labels);
    J.labelGroup = labels;
    for (const b of D.buildings) {
      const m = M.B[b.id]; if (!m || !m.label) continue;
      const sp = J.makeLabel(m.short || b.name, { fontSize: 58, scale: 0.062, bg: m.cat === 'landmark' ? 'rgba(196,66,48,0.9)' : 'rgba(20,34,54,0.82)', border: m.cat === 'landmark' ? 'rgba(255,230,200,0.85)' : null });
      if (b.id === 59 && J.libGeo) sp.position.set(J.libGeo.center[0], J.libGeo.height + 7.0, J.libGeo.center[1]);
      else sp.position.set(b.cx, m.h + 5.5, b.cz);
      sp.userData.buildingId = b.id;
      labels.add(sp); J.labelSprites.push(sp);
    }
    // 湖名标签
    for (const l of M.LAKE_LABELS) {
      const sp = J.makeLabel(l.text, { fontSize: 52, scale: 0.056, bg: 'rgba(24,92,124,0.78)', color: '#e9fbff' });
      sp.position.set(l.x, 2.0, l.z);
      sp.material.opacity = 0.95;
      labels.add(sp);
    }
    buildSolarHeaters(J.scene);
    J._solarUnits = [];
  };

  J.setLabelsVisible = function (v) {
    if (J.labelGroup) J.labelGroup.visible = v;
  };

  J.updateBuildingLights = function (st) {
    J.updateWindowLights(st);
    for (const e of J.nightEmissive) e.mat.emissiveIntensity = e.max * st.night;
    for (const b of J.beacons) b.material.color.setHex(st.night > 0.4 ? 0xff5a4a : 0xc75a52);
  };

})(window.JIT);
