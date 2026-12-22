/* 运动场地：操场、篮球场（红绿 / 红蓝）、网球场、球场广场（顶视程序化贴图 + 立体球架/球网/灯杆） */
(function (J) {
  'use strict';
  const PI = Math.PI, D = window.CAMPUS_DATA, M = window.CAMPUS_META;
  J.sportMeshes = [];
  J.lampGlowList = J.lampGlowList || [];

  function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function lambert(c) { return new THREE.MeshLambertMaterial({ color: c }); }
  function addBox(parent, w, h, d, mat, x, y, z, cast) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
    if (cast) { m.castShadow = true; m.receiveShadow = true; }
    parent.add(m); return m;
  }

  // ---------- 操场贴图 ----------
  function trackTexture() {
    const L = 186, W = 98, S = 2048 / L, CW = 2048, CH = Math.round(W * S);
    const px = x => CW / 2 + x * S, py = y => CH / 2 + y * S;
    return J.canvasTexture(CW, CH, (ctx) => {
      ctx.clearRect(0, 0, CW, CH);
      const stadium = (hs, r) => {
        ctx.beginPath(); ctx.moveTo(px(-hs), py(-r)); ctx.lineTo(px(hs), py(-r));
        ctx.arc(px(hs), py(0), r * S, -PI / 2, PI / 2); ctx.lineTo(px(-hs), py(r));
        ctx.arc(px(-hs), py(0), r * S, PI / 2, PI * 1.5); ctx.closePath();
      };
      stadium(42, 48.4); ctx.fillStyle = '#d8dee3'; ctx.fill();
      stadium(42, 48.4); ctx.strokeStyle = 'rgba(90,105,120,0.35)'; ctx.lineWidth = 6; ctx.stroke();
      stadium(42, 46); ctx.fillStyle = '#d1604b'; ctx.fill();
      for (let k = 1; k <= 7; k++) { const r = 36.2 + k * 1.225; stadium(42, r); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3.2; ctx.stroke(); }
      stadium(42, 45.9); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 5; ctx.stroke();
      stadium(42, 36.2); ctx.fillStyle = '#68b862'; ctx.fill();
      ctx.save(); stadium(42, 36.2); ctx.clip();
      for (let i = 0; i < 10; i++) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'; ctx.fillRect(px(-90 + i * 18), py(-40), 18 * S, 80 * S); }
      ctx.restore();
      stadium(42, 36.2); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.stroke();
      // 足球场标线
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      const fw = 49, fh = 30.5;
      ctx.strokeRect(px(-fw), py(-fh), fw * 2 * S, fh * 2 * S);
      line(ctx, px(0), py(-fh), px(0), py(fh));
      ctx.beginPath(); ctx.arc(px(0), py(0), 8.8 * S, 0, PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(px(0), py(0), 3, 0, PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.strokeRect(px(-fw), py(-19), 16 * S, 38 * S); ctx.strokeRect(px(fw - 16), py(-19), 16 * S, 38 * S);
      ctx.strokeRect(px(-fw), py(-8.5), 6.5 * S, 17 * S); ctx.strokeRect(px(fw - 6.5), py(-8.5), 6.5 * S, 17 * S);
      for (const s of [-1, 1]) {
        const spotX = s * (fw - 11), boxX = s * (fw - 16);
        ctx.beginPath(); ctx.arc(px(spotX), py(0), 3.5, 0, PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.save();
        if (s > 0) { ctx.beginPath(); ctx.rect(px(-100), py(-40), (boxX + 100) * S, 80 * S); ctx.clip(); }
        else { ctx.beginPath(); ctx.rect(px(boxX), py(-40), (60 - boxX) * S, 80 * S); ctx.clip(); }
        ctx.beginPath(); ctx.arc(px(spotX), py(0), 8.8 * S, 0, PI * 2); ctx.stroke();
        ctx.restore();
      }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) { ctx.beginPath(); ctx.arc(px(sx * fw), py(sy * fh), 1.2 * S, 0, PI * 2); ctx.stroke(); }
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
      line(ctx, px(22), py(-45.8), px(22), py(-36.4)); line(ctx, px(22), py(36.4), px(22), py(45.8));
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(px(-fw - 2.2), py(-3.66), 2.2 * S, 7.32 * S); ctx.fillRect(px(fw), py(-3.66), 2.2 * S, 7.32 * S);
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 8 });
  }

  // ---------- 篮球场贴图（red=赤红底墨绿场；blue=珊瑚红底浅蓝场） ----------
  function bballTexture(cols, rows, L, W, mode, walkway) {
    const CW = 2048, S = CW / L, CH = Math.round(W * S);
    const px = x => CW / 2 + x * S, py = y => CH / 2 + y * S;
    const redPal = { base: '#b2554a', edge: ['#a84e44', '#ab5147', '#a34a41'], cells: ['#3f7a61', '#3a745c', '#447f64', '#376f58', '#427c62'] };
    const bluePal = { base: '#c66a5c', edge: ['#bb6053', '#c06457', '#b55a4e'], cells: ['#7ba7bd', '#709fb7', '#86b1c5', '#76a3ba'] };
    const pal = mode === 'blue' ? bluePal : redPal;
    const cw = L / cols, ch = W / rows;
    return J.canvasTexture(CW, CH, (ctx) => {
      ctx.fillStyle = pal.base; ctx.fillRect(0, 0, CW, CH);
      const rnd = J.rng(cols * 17 + rows * 3 + (mode === 'blue' ? 5 : 0));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cx = -L / 2 + (c + 0.5) * cw, cy = -W / 2 + (r + 0.5) * ch;
        J.roundRect(ctx, px(cx - cw / 2 + 0.7), py(cy - ch / 2 + 0.7), (cw - 1.4) * S, (ch - 1.4) * S, 0.9 * S);
        ctx.fillStyle = pal.edge[Math.floor(rnd() * pal.edge.length)]; ctx.fill();
        // 比赛区
        ctx.fillStyle = pal.cells[Math.floor(rnd() * pal.cells.length)];
        ctx.fillRect(px(cx - 14), py(cy - 7.5), 28 * S, 15 * S);
        ctx.strokeStyle = 'rgba(255,255,255,0.94)'; ctx.lineWidth = 2.3; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
        ctx.strokeRect(px(cx - 14), py(cy - 7.5), 28 * S, 15 * S);
        line(ctx, px(cx), py(cy - 7.5), px(cx), py(cy + 7.5));
        ctx.beginPath(); ctx.arc(px(cx), py(cy), 1.8 * S, 0, PI * 2); ctx.stroke();
        for (const s of [-1, 1]) {
          const hx = cx + s * 12.425, hz = cy;
          const keyX = s > 0 ? cx + 8.2 : cx - 14;
          ctx.strokeRect(px(keyX), py(cy - 2.45), 5.8 * S, 4.9 * S);
          ctx.beginPath(); ctx.arc(px(cx + s * 8.2), py(cy), 1.8 * S, 0, PI * 2); ctx.stroke();
          ctx.beginPath();
          if (s > 0) ctx.arc(px(hx), py(hz), 6.75 * S, 1.36, PI * 2 - 1.36); else ctx.arc(px(hx), py(hz), 6.75 * S, -1.36, 1.36);
          ctx.stroke();
          line(ctx, px(cx + s * 14), py(cy - 6.6), px(cx + 11.01 * s), py(cy - 6.6));
          line(ctx, px(cx + s * 14), py(cy + 6.6), px(cx + 11.01 * s), py(cy + 6.6));
          ctx.beginPath();
          if (s > 0) ctx.arc(px(hx), py(hz), 1.25 * S, PI / 2, PI * 1.5); else ctx.arc(px(hx), py(hz), 1.25 * S, -PI / 2, PI / 2);
          ctx.stroke();
          ctx.lineWidth = 4; line(ctx, px(cx + s * 12.8), py(cy - 0.9), px(cx + s * 12.8), py(cy + 0.9)); ctx.lineWidth = 2.3;
        }
      }
      // 贯穿球场的白色步道
      if (walkway) {
        const wx = -L / 2 + Math.floor(cols / 2) * cw;
        const x0 = px(wx - 1.7), wpx = 3.4 * S;
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x0 - 4, 0, wpx + 8, CH);
        ctx.fillStyle = '#e7dfce'; ctx.fillRect(x0, 0, wpx, CH);
        ctx.strokeStyle = 'rgba(120,105,85,0.35)'; ctx.lineWidth = 2;
        for (let y = 0; y < CH; y += 30) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + wpx, y); ctx.stroke(); }
      }
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 8 });
  }

  // ---------- 网球场贴图 ----------
  function tennisTexture(cols, rows, L, W) {
    const CW = 2048, S = CW / L, CH = Math.round(W * S);
    const px = x => CW / 2 + x * S, py = y => CH / 2 + y * S;
    const cw = L / cols, ch = W / rows;
    return J.canvasTexture(CW, CH, (ctx) => {
      ctx.fillStyle = '#4b8e63'; ctx.fillRect(0, 0, CW, CH);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cx = -L / 2 + (c + 0.5) * cw, cy = -W / 2 + (r + 0.5) * ch;
        J.roundRect(ctx, px(cx - 16.6), py(cy - 9.8), 33.2 * S, 19.6 * S, 1.2 * S); ctx.fillStyle = '#56a06d'; ctx.fill();
        const CL = 23.77, CWd = 10.97;
        ctx.fillStyle = '#4f8fc4'; ctx.fillRect(px(cx - CL / 2), py(cy - CWd / 2), CL * S, CWd * S);
        ctx.fillStyle = '#5fa4d4'; ctx.fillRect(px(cx - 6.4), py(cy - 4.115), 12.8 * S, 8.23 * S);
        ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2.6;
        ctx.strokeRect(px(cx - CL / 2), py(cy - CWd / 2), CL * S, CWd * S);
        line(ctx, px(cx - CL / 2), py(cy - 4.115), px(cx + CL / 2), py(cy - 4.115));
        line(ctx, px(cx - CL / 2), py(cy + 4.115), px(cx + CL / 2), py(cy + 4.115));
        line(ctx, px(cx - 6.4), py(cy - 4.115), px(cx - 6.4), py(cy + 4.115));
        line(ctx, px(cx + 6.4), py(cy - 4.115), px(cx + 6.4), py(cy + 4.115));
        line(ctx, px(cx - 6.4), py(cy), px(cx + 6.4), py(cy));
        line(ctx, px(cx - CL / 2), py(cy), px(cx - CL / 2 + 0.3), py(cy));
        line(ctx, px(cx + CL / 2), py(cy), px(cx + CL / 2 - 0.3), py(cy));
        ctx.lineWidth = 5; line(ctx, px(cx), py(cy - 5.8), px(cx), py(cy + 5.8));
      }
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 8 });
  }

  // ---------- 圆形广场贴图 ----------
  function circlePlazaTexture() {
    const C = 512;
    return J.canvasTexture(C, C, (ctx) => {
      const c = C / 2;
      ctx.clearRect(0, 0, C, C);
      const disc = (r, col) => { ctx.beginPath(); ctx.arc(c, c, r, 0, PI * 2); ctx.fillStyle = col; ctx.fill(); };
      disc(250, '#ddd5c4'); disc(236, '#d3cab7');
      // 环形铺装线
      ctx.strokeStyle = 'rgba(120,105,85,0.28)'; ctx.lineWidth = 2;
      for (const r of [218, 186]) { ctx.beginPath(); ctx.arc(c, c, r, 0, PI * 2); ctx.stroke(); }
      disc(170, '#c25a4d'); disc(158, '#b55043');
      disc(120, '#dcd3c0');
      disc(104, '#4d8a62'); disc(92, '#467f5b');
      disc(44, '#c25a4d'); disc(34, '#4d8a62'); disc(14, '#e2d8c4');
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 8 });
  }

  // ---------- 立体附件 ----------
  // 所有球场灯杆收集后一次性用 InstancedMesh 生成
  const FLOOD = { poles: [], bars: [], heads: [], lamps: [] };
  function addFloodlight(grp, x, z, h, heads, worldFn) {
    const ry = worldFn.ry || 0;
    const wp = worldFn(x, 0, z); FLOOD.poles.push({ x: wp.x, z: wp.z, h: h });
    const wb = worldFn(x, h + 0.1, z); FLOOD.bars.push({ x: wb.x, y: wb.y, z: wb.z, ry: ry });
    for (let i = 0; i < heads; i++) {
      const ox = (i - (heads - 1) / 2) * 0.78;
      const wh = worldFn(x + ox, h - 0.15, z); FLOOD.heads.push({ x: wh.x, y: wh.y, z: wh.z, ry: ry });
      const wl = worldFn(x + ox, h - 0.18, z + (z > 0 ? -0.18 : 0.18)); FLOOD.lamps.push({ x: wl.x, y: wl.y, z: wl.z, ry: ry });
    }
    const w = worldFn(x, h - 0.3, z);
    J.lampGlowList.push({ x: w.x, y: w.y, z: w.z, size: 5.5 });
  }
  function addSoccerGoals(grp, halfL) {
    const postMat = lambert(0xffffff);
    for (const s of [-1, 1]) {
      const x = s * halfL, gw = 3.66, gh = 2.44;
      for (const sz of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, gh, 6), postMat); post.position.set(x, gh / 2, sz * gw); grp.add(post); }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, gw * 2, 6), postMat); bar.rotation.x = PI / 2; bar.position.set(x, gh, 0); grp.add(bar);
    }
  }

  J.buildSports = function () {
    const scene = J.scene;
    J.lampMat = J.lampMat || new THREE.MeshLambertMaterial({ color: 0xf4f7fa, emissive: 0xffe9b0, emissiveIntensity: 0 });
    J.nightEmissive.push({ mat: J.lampMat, max: 2.2 });

    for (const key in M.SPORTS) {
      const sp = M.SPORTS[key], id = +key;
      const grp = new THREE.Group();
      grp.position.set(sp.cx, 0, sp.cz); grp.rotation.y = -sp.rot * J.DEG;
      const cs = Math.cos(sp.rot * J.DEG), sn = Math.sin(sp.rot * J.DEG);
      const worldFn = (x, y, z) => ({ x: sp.cx + x * cs - z * sn, y: y, z: sp.cz + x * sn + z * cs });
      worldFn.ry = -sp.rot * J.DEG;
      const L = sp.L, W = sp.W;

      if (sp.type === 'track') {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(L, W), new THREE.MeshLambertMaterial({ map: trackTexture(), transparent: true, alphaTest: 0.4 }));
        plane.rotation.x = -PI / 2; plane.position.y = 0.07; plane.receiveShadow = true; plane.userData.poiId = id; J.pickables.push(plane); grp.add(plane);
        const goals = new THREE.Group(); addSoccerGoals(goals, 49); goals.position.y = 0.09; grp.add(goals);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          addBox(grp, 0.06, 1.3, 0.06, lambert(0xffffff), sx * 49, 0.72, sz * 30.5, false);
          addBox(grp, 0.55, 0.34, 0.04, lambert(sx > 0 ? 0xffd23f : 0xff6b5a), sx * 49 + 0.3, 1.22, sz * 30.5, false);
        }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) addFloodlight(grp, sx * 86, sz * 43.5, 18, 3, worldFn);
      } else if (sp.type === 'bballRed' || sp.type === 'bballBlue') {
        const mode = sp.type === 'bballBlue' ? 'blue' : 'red';
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(L, W), new THREE.MeshLambertMaterial({ map: bballTexture(sp.cols, sp.rows, L, W, mode, !!sp.walkway) }));
        plane.rotation.x = -PI / 2; plane.position.y = 0.07; plane.receiveShadow = true; plane.userData.poiId = id; J.pickables.push(plane); grp.add(plane);
        // 围网立柱（外围）
        const postMat = lambert(0x52616f);
        const per = Math.max(4, Math.round(L / 12));
        for (let i = 0; i <= per; i++) for (const sz of [-1, 1]) {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 5), postMat); p.position.set(-L / 2 + i * L / per, 1.6, sz * (W / 2 - 0.3)); grp.add(p);
        }
        // 篮架（实例化）
        const cw = L / sp.cols, ch = W / sp.rows, hoops = [];
        for (let r = 0; r < sp.rows; r++) for (let c = 0; c < sp.cols; c++) {
          const cx = -L / 2 + (c + 0.5) * cw, cy = -W / 2 + (r + 0.5) * ch;
          hoops.push({ x: cx + 14.7, z: cy, s: 1 }, { x: cx - 14.7, z: cy, s: -1 });
        }
        const n = hoops.length;
        const postM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 3.4, 0.16), lambert(0x3e4a56), n);
        const armM = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.1, 0.1), lambert(0x3e4a56), n);
        const bbM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.05, 1.8), lambert(0xffffff), n);
        const rimM = new THREE.InstancedMesh(new THREE.TorusGeometry(0.235, 0.035, 6, 14), lambert(0xff7a2f), n);
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
        hoops.forEach((hp, i) => {
          const s = hp.s;
          m4.compose(v.set(hp.x, 1.7, hp.z), q.identity(), sc.set(1, 1, 1)); postM.setMatrixAt(i, m4);
          m4.compose(v.set(hp.x - s * 0.75, 3.35, hp.z), q.identity(), sc.set(1, 1, 1)); armM.setMatrixAt(i, m4);
          m4.compose(v.set(hp.x - s * 1.4, 3.15, hp.z), q.identity(), sc.set(1, 1, 1)); bbM.setMatrixAt(i, m4);
          q.setFromEuler(e.set(PI / 2, 0, 0));
          m4.compose(v.set(hp.x - s * 1.75, 3.05, hp.z), q, sc.set(1, 1, 1)); rimM.setMatrixAt(i, m4);
        });
        postM.castShadow = true; bbM.castShadow = true; grp.add(postM, armM, bbM, rimM);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) addFloodlight(grp, sx * (L / 2 - 2), sz * (W / 2 - 1.5), 11, 2, worldFn);
      } else if (sp.type === 'tennis') {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(L, W), new THREE.MeshLambertMaterial({ map: tennisTexture(sp.cols, sp.rows, L, W) }));
        plane.rotation.x = -PI / 2; plane.position.y = 0.07; plane.receiveShadow = true; plane.userData.poiId = id; J.pickables.push(plane); grp.add(plane);
        const cw = L / sp.cols, ch = W / sp.rows;
        const postMat = lambert(0x3f4a55), netMat = lambert(0x2f3a45), bandMat = lambert(0xffffff);
        for (let r = 0; r < sp.rows; r++) for (let c = 0; c < sp.cols; c++) {
          const cx = -L / 2 + (c + 0.5) * cw, cy = -W / 2 + (r + 0.5) * ch;
          addBox(grp, 0.05, 0.86, 12.2, netMat, cx, 0.6, cy, false); addBox(grp, 0.07, 0.09, 12.4, bandMat, cx, 1.05, cy, false);
          for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), postMat); post.position.set(cx, 0.56, cy + s * 6.2); grp.add(post); }
        }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) addFloodlight(grp, sx * (L / 2 - 1), sz * (W / 2 - 1), 9, 2, worldFn);
      }
      scene.add(grp); J.sportMeshes.push(grp); sp._grp = grp;

      // 圆形广场（南苑球类区西侧）
      if (sp.circle) {
        const cc = sp.circle, d = cc.r * 2 + 2;
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(d, d), new THREE.MeshLambertMaterial({ map: circlePlazaTexture(), transparent: true, alphaTest: 0.5 }));
        plane.rotation.x = -PI / 2; plane.position.set(cc.x, 0.065, cc.z); plane.receiveShadow = true; scene.add(plane);
      }
    }

    // ---- 球场灯杆（实例化） ----
    if (FLOOD.poles.length) {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
      const poleM = lambert(0x8a96a4), darkM = lambert(0x59636e);
      const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 1, 8), poleM, FLOOD.poles.length);
      FLOOD.poles.forEach((p, i) => { m4.compose(v.set(p.x, p.h / 2, p.z), q.identity(), sc.set(1, p.h, 1)); pole.setMatrixAt(i, m4); });
      pole.castShadow = true; scene.add(pole);
      const bar = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.18, 0.18), poleM, FLOOD.bars.length);
      FLOOD.bars.forEach((b, i) => { m4.compose(v.set(b.x, b.y, b.z), q.setFromEuler(e.set(0, b.ry || 0, 0)), sc.set(1, 1, 1)); bar.setMatrixAt(i, m4); });
      scene.add(bar);
      const hd = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.5, 0.32), darkM, FLOOD.heads.length);
      FLOOD.heads.forEach((b, i) => { m4.compose(v.set(b.x, b.y, b.z), q.setFromEuler(e.set(0, b.ry || 0, 0)), sc.set(1, 1, 1)); hd.setMatrixAt(i, m4); });
      scene.add(hd);
      const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.34, 0.08), J.lampMat, FLOOD.lamps.length);
      FLOOD.lamps.forEach((b, i) => { m4.compose(v.set(b.x, b.y, b.z), q.setFromEuler(e.set(0, b.ry || 0, 0)), sc.set(1, 1, 1)); lm.setMatrixAt(i, m4); });
      scene.add(lm);
    }
  };
})(window.JIT);
