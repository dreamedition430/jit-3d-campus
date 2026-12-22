/* 相机与交互：鸟瞰轨道、第一人称漫游、自动导览、选中高亮、小地图 */
(function (J) {
  'use strict';
  const PI = Math.PI, D = window.CAMPUS_DATA, M = window.CAMPUS_META;

  J.state = { mode: 'orbit', selectedId: null, hoverId: null, labels: true, autoRotate: true, tour: null, pointerLocked: false, started: false, dragging: false };
  J.keys = {};
  J._camTween = null;
  J._tour = null;
  const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);

  // ============ 初始化 ============
  J.initControls = function () {
    const cam = J.camera, dom = J.renderer.domElement;
    const controls = new THREE.OrbitControls(cam, dom);
    controls.enableDamping = true; controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.55; controls.zoomSpeed = 0.9; controls.panSpeed = 0.8;
    controls.minDistance = 16; controls.maxDistance = 1700;
    controls.maxPolarAngle = PI / 2 - 0.045;
    controls.minPolarAngle = 0.12;
    controls.screenSpacePanning = false;
    controls.autoRotate = true; controls.autoRotateSpeed = 0.28;
    controls.target.set(-42, 10, -50);
    cam.position.set(248, 200, 470);
    cam.lookAt(controls.target);
    controls.update();
    J.controls = controls;
    J.camHome = { pos: [248, 200, 470], tgt: [-42, 10, -50] };

    // 自动旋转：用户交互暂停，停手 9 秒后恢复
    let idleT = 0;
    controls.addEventListener('start', () => {
      J.state.dragging = true; idleT = 0;
      if (J.state.autoRotate && J.state.mode === 'orbit') controls.autoRotate = false;
      if (J._introVisible && J.hideIntro) J.hideIntro();
    });
    controls.addEventListener('end', () => { J.state.dragging = false; idleT = 0; });

    // 碰撞数据（官方轮廓建筑 + 图书馆专属建模的碰撞体）
    J._colRings = [];
    for (const b of D.buildings) {
      const m = M.B[b.id]; if (!m || m.style === 'gatehouse') continue;
      if (b.id === 59) continue; // 图书馆使用专属碰撞体
      J._colRings.push({ ring: b.rings[0], bb: J.bbox(b.rings[0]), name: m.short });
    }
    for (const ring of (J.customBlockRings || [])) J._colRings.push({ ring: ring, bb: J.bbox(ring), name: '图书馆' });
    J._colCircles = (J.decorCircles || []).slice();

    J.player = { x: M.START.x, z: M.START.z, yaw: M.START.yaw, pitch: 0.0, h: 0, vy: 0, grounded: true, vx: 0, vz: 0, started: false };

    bindInput();
    buildMinimapStatic();
  };

  // ============ 拾取 ============
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(clientX, clientY) {
    const r = J.renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, J.camera);
    const hits = raycaster.intersectObjects(J.pickables || [], false);
    if (hits.length) return hits[0].object.userData.poiId;
    return null;
  }
  J.pickAt = pick;

  // ============ POI 信息与选中 ============
  J.getPOI = function (id) {
    const key = '' + id;
    if (M.SPORTS[key]) {
      const s = M.SPORTS[key], a = s.rot * J.DEG;
      const ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux;
      const L = s.L / 2 + 4, W = s.W / 2 + 4;
      const corners = [[-L, -W], [L, -W], [L, W], [-L, W]].map(c => [s.cx + c[0] * ux + c[1] * vx, s.cz + c[0] * uz + c[1] * vz]);
      return { id: +key, name: s.short, rawName: s.short, cat: 'sport', catName: '运动场地', cx: s.cx, cz: s.cz, h: 4, w: s.L, d: s.W, floors: '—', height: '—', blurb: s.blurb, desc: '', corners, isSport: true, labelY: 6 };
    }
    const b = J.buildingsById[key], m = M.B[key];
    if (!b || !m) return null;
    const rect = J.minAreaRect(b.rings[0]);
    const ux = Math.cos(rect.angle), uz = Math.sin(rect.angle), vx = -uz, vz = ux;
    const L = rect.L / 2 + 3.6, W = rect.W / 2 + 3.6;
    const corners = [[-L, -W], [L, -W], [L, W], [-L, W]].map(c => [rect.cx + c[0] * ux + c[1] * vx, rect.cz + c[0] * uz + c[1] * vz]);
    const catName = (M.CATS[m.cat] || {}).name || '建筑';
    if (+key === 59 && J.libGeo) {
      const lg = J.libGeo;
      return { id: 59, name: b.name, short: m.short, cat: m.cat, catName, cx: lg.center[0], cz: lg.center[1], h: m.h, w: 142, d: 132, floors: m.floors, height: m.h, blurb: m.blurb, desc: b.desc || b.description || '', corners: lg.corners, isSport: false, area: b.area, labelY: m.h };
    }
    return {
      id: +key, name: b.name, short: m.short, cat: m.cat, catName, cx: b.cx, cz: b.cz, h: m.h, w: rect.L, d: rect.W,
      floors: m.floors, height: m.h, blurb: m.blurb, desc: b.desc || b.description || '', corners, isSport: false,
      area: b.area, labelY: m.h
    };
  };

  function makeHighlight(poi, color) {
    if (J._hl) { J.scene.remove(J._hl.group); J._hl = null; }
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: color || 0xffd34d, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
    const c = poi.corners;
    const y = 0.75, thick = 0.55, hgt = 0.35;
    const nc = c.length;
    for (let i = 0; i < nc; i++) {
      const a = c[i], b = c[(i + 1) % nc];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len + thick, hgt, thick), mat);
      m.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2);
      m.rotation.y = Math.atan2(-dz, dx);
      g.add(m);
    }
    // 四角小立标
    for (const p of c) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.4, 6), mat);
      post.position.set(p[0], 1.2, p[1]); g.add(post);
    }
    J.scene.add(g);
    J._hl = { group: g, mat, t: 0 };
  }
  function clearHighlight() { if (J._hl) { J.scene.remove(J._hl.group); J._hl = null; } }

  // 相机飞往某点
  J.flyTo = function (camPos, target, dur, onDone) {
    const p0 = J.camera.position.clone(), t0 = J.controls.target.clone();
    J._camTween = { p0, p1: camPos.clone(), t0: t0.clone(), t1: target.clone(), t: 0, dur: dur || 1.5, onDone };
    J.controls.autoRotate = false; J.controls.enabled = false;
  };
  J.flyHome = function () {
    if (J.state.mode === 'walk') J.exitWalk();
    if (J._tour) J.stopTour();
    J.clearSelection();
    J.flyTo(v3(J.camHome.pos), v3(J.camHome.tgt), 1.7, () => { J.controls.enabled = true; if (J.state.autoRotate) J.controls.autoRotate = true; });
  };

  function poiView(poi) {
    const target = new THREE.Vector3(poi.cx, Math.min(poi.h * 0.34, 22), poi.cz);
    let dir = new THREE.Vector3(J.camera.position.x - target.x, 0, J.camera.position.z - target.z);
    if (dir.length() < 12) dir.set(0.42, 0, 0.9);
    dir.normalize();
    // 与默认东南视角混合，保证每次都有好构图
    const pref = new THREE.Vector3(0.42, 0, 0.9);
    dir.lerp(pref, 0.55).normalize();
    // 避免从正北看图书馆（图书馆正门在西侧、湖在南侧）
    if (poi.id === 59) { dir.set(-0.35, 0, 0.94).normalize(); }
    if (poi.id === 62) { dir.set(-0.25, 0, 0.97).normalize(); }
    const ext = Math.max(poi.w, poi.d, 34);
    const dist = J.clamp(ext * 2.0 + poi.h * 1.55 + 26, 58, 300);
    const height = dist * (poi.h > 60 ? 0.40 : 0.46);
    const camPos = target.clone().addScaledVector(dir, dist); camPos.y = height + target.y * 0.4;
    return { camPos, target };
  }

  J.selectPOI = function (id, opts) {
    opts = opts || {};
    const poi = J.getPOI(id); if (!poi) return;
    J.state.selectedId = poi.id;
    makeHighlight(poi, poi.cat === 'landmark' ? 0xffd34d : 0xffe28a);
    if (J.onSelect) J.onSelect(poi);
    if (J.state.mode === 'walk') {
      if (opts.teleport) {
        const p = findWalkSpot(poi);
        J.player.x = p.x; J.player.z = p.z;
        J.player.yaw = Math.atan2(poi.cx - p.x, -(poi.cz - p.z));
        J.player.pitch = -0.05; J.player.h = 0; J.player.vy = 0;
      }
    } else if (opts.fly !== false) {
      if (J._tour) J.stopTour();
      const v = poiView(poi);
      J.flyTo(v.camPos, v.target, opts.dur || 1.5, () => {
        J.controls.enabled = true;
        if (J.state.autoRotate) { J.controls.autoRotate = true; J.controls.autoRotateSpeed = 0.22; }
      });
    }
  };
  J.clearSelection = function () {
    J.state.selectedId = null; clearHighlight();
    if (J.onSelect) J.onSelect(null);
  };

  // 在建筑旁找一处可站立的空位
  function findWalkSpot(poi) {
    const ext = Math.max(poi.w, poi.d) * 0.5;
    for (let ring = 0; ring < 6; ring++) {
      const rad = ext + 8 + ring * 7;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * PI * 2 + ring * 0.4;
        const x = poi.cx + Math.cos(a) * rad, z = poi.cz + Math.sin(a) * rad;
        if (!walkBlocked(x, z)) return { x, z };
      }
    }
    return { x: poi.cx, z: poi.cz + ext + 14 };
  }

  // ============ 鸟瞰 / 漫游 / 导览 切换 ============
  J.enterWalk = function (opts) {
    if (J.state.mode === 'walk') return;
    if (J._tour) J.stopTour();
    if (J._camTween) { J._camTween = null; }
    J.clearSelection();
    J.state.mode = 'walk';
    J.controls.enabled = false; J.controls.autoRotate = false;
    const cam = J.camera; cam.rotation.order = 'YXZ';
    const pl = J.player;
    if (!pl.started) {
      pl.x = M.START.x; pl.z = M.START.z; pl.yaw = M.START.yaw; pl.pitch = 0; pl.started = true;
    }
    applyWalkCamera(true);
    if (J.onModeChange) J.onModeChange('walk');
    if (!opts || opts.lock !== false) requestLock();
  };
  J.exitWalk = function () {
    if (J.state.mode !== 'walk') return;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
    J.state.pointerLocked = false; J.state.mode = 'orbit';
    J.camera.rotation.order = 'YXZ';
    // 回到鸟瞰：从当前位置平滑飞回
    J.controls.enabled = true;
    const dir = new THREE.Vector3(); J.camera.getWorldDirection(dir);
    const p = J.camera.position.clone();
    J.controls.target.set(p.x + dir.x * 60, 2, p.z + dir.z * 60);
    J.controls.update();
    J.flyTo(v3(J.camHome.pos), v3(J.camHome.tgt), 1.8, () => {
      J.controls.enabled = true; if (J.state.autoRotate) { J.controls.autoRotate = true; J.controls.autoRotateSpeed = 0.28; }
    });
    if (J.onModeChange) J.onModeChange('orbit');
  };
  function requestLock() {
    const dom = J.renderer.domElement;
    if (!dom.requestPointerLock) { J.state.pointerLocked = false; return; }
    try {
      const p = dom.requestPointerLock();
      if (p && p.catch) p.catch(() => { });
    } catch (e) { }
  }

  // ============ 漫游碰撞 ============
  function onBridge(x, z) {
    const bs = J.bridges || [];
    for (const b of bs) {
      const vx = x - b.a[0], vz = z - b.a[1];
      const s = (vx * b.dx + vz * b.dz) / b.len;
      if (s < -0.03 || s > 1.03) continue;
      const perp = Math.abs(vx * b.px + vz * b.pz);
      if (perp <= b.w / 2 - 0.18) return { b, s: J.clamp(s, 0, 1) };
    }
    return null;
  }
  function groundHeightAt(x, z) {
    const ob = onBridge(x, z);
    if (ob) return J.deckY(ob.s, ob.b.arch, ob.b.base) + 0.02;
    return 0;
  }
  function walkBlocked(x, z, ignoreWater) {
    // 活动范围：校园边界（OSM 校园多边形）向外 14m
    const cp = J.campusPoly;
    if (cp && !J.pointInPoly(x, z, cp) && J.distToPoly(x, z, cp) > 14) return true;
    if (!cp && (x < -548 || x > 558 || z < -834 || z > 686)) return true;
    // 建筑（膨胀 0.55m）
    for (const c of J._colRings) {
      const bb = c.bb;
      if (x < bb[0] - 1.2 || x > bb[2] + 1.2 || z < bb[1] - 1.2 || z > bb[3] + 1.2) continue;
      if (J.pointInPoly(x, z, c.ring) || J.distToPoly(x, z, c.ring) < 0.55) return true;
    }
    for (const c of J._colCircles) if (Math.hypot(x - c.x, z - c.z) < c.r + 0.35) return true;
    // 水面
    if (!ignoreWater) {
      for (const w of J.waterRings) {
        const bb = w._bb || (w._bb = J.bbox(w));
        if (x < bb[0] - 1 || x > bb[2] + 1 || z < bb[1] - 1 || z > bb[3] + 1) continue;
        if (J.pointInPoly(x, z, w) || J.distToPoly(x, z, w) < 0.35) {
          if (!onBridge(x, z)) return true;
        }
      }
    }
    return false;
  }
  J.walkBlocked = walkBlocked;

  function applyWalkCamera(snap) {
    const pl = J.player, cam = J.camera;
    const gy = groundHeightAt(pl.x, pl.z);
    cam.position.set(pl.x, gy + 1.72 + pl.h, pl.z);
    cam.rotation.set(pl.pitch, -pl.yaw, 0);
  }
  function updateWalk(dt) {
    const pl = J.player, k = J.keys;
    const f = ((k.KeyW || k.ArrowUp) ? 1 : 0) - ((k.KeyS || k.ArrowDown) ? 1 : 0);
    const s = ((k.KeyD || k.ArrowRight) ? 1 : 0) - ((k.KeyA || k.ArrowLeft) ? 1 : 0);
    const sprint = k.ShiftLeft || k.ShiftRight;
    const speed = sprint ? 11 : 5.4;
    const fx = Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    const rx = Math.cos(pl.yaw), rz = Math.sin(pl.yaw);
    let wx = fx * f + rx * s, wz = fz * f + rz * s;
    const wl = Math.hypot(wx, wz);
    if (wl > 0.01) { wx = wx / wl * speed; wz = wz / wl * speed; } else { wx = 0; wz = 0; }
    const lerpK = 1 - Math.exp(-dt * 11);
    pl.vx += (wx - pl.vx) * lerpK; pl.vz += (wz - pl.vz) * lerpK;
    if (Math.abs(pl.vx) + Math.abs(pl.vz) < 0.01) { pl.vx = 0; pl.vz = 0; }
    let nx = pl.x + pl.vx * dt, nz = pl.z + pl.vz * dt;
    // 水边/桥面：若在桥上，限制横向滑出（把桥栏杆当作边界）
    const obNow = onBridge(pl.x, pl.z);
    if (obNow) {
      // 允许沿桥移动，但不允许掉进水里：如果新位置水中且不在新桥位，则取消
    }
    if (!walkBlocked(nx, nz)) { pl.x = nx; pl.z = nz; }
    else if (!walkBlocked(nx, pl.z)) { pl.x = nx; pl.vz = 0; }
    else if (!walkBlocked(pl.x, nz)) { pl.z = nz; pl.vx = 0; }
    else { pl.vx = 0; pl.vz = 0; }
    // 跳跃
    if (k.Space && pl.grounded) { pl.vy = 5.8; pl.grounded = false; }
    if (!pl.grounded) {
      pl.h += pl.vy * dt; pl.vy -= 15.5 * dt;
      if (pl.h <= 0) { pl.h = 0; pl.vy = 0; pl.grounded = true; }
    }
    // 轻微行走起伏
    const moving = Math.hypot(pl.vx, pl.vz) > 0.5;
    J._bob = (J._bob || 0) + dt * (sprint ? 13 : 9) * (moving ? 1 : 0);
    if (moving) J._bobAmp = J.lerp(J._bobAmp || 0, 1, 1 - Math.exp(-dt * 8)); else J._bobAmp = J.lerp(J._bobAmp || 0, 0, 1 - Math.exp(-dt * 8));
    const bob = Math.sin(J._bob) * 0.035 * (J._bobAmp || 0);
    const gy = groundHeightAt(pl.x, pl.z);
    J.camera.position.set(pl.x, gy + 1.72 + pl.h + bob, pl.z);
    J.camera.rotation.set(pl.pitch, -pl.yaw, 0);
  }

  // ============ 自动导览 ============
  J.startTour = function (index) {
    if (J.state.mode === 'walk') { J.exitWalk(); }
    if (J._camTween) J._camTween = null;
    J.clearSelection();
    J.state.mode = 'tour';
    J.controls.enabled = false; J.controls.autoRotate = false;
    if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
    J._tour = { index: index || 0, timer: 0, phase: 'move', hold: 0 };
    J.tourGo(J._tour.index);
    if (J.onModeChange) J.onModeChange('tour');
    if (J.onTour) J.onTour(J._tour.index, M.TOUR[J._tour.index]);
  };
  J.tourGo = function (i) {
    const n = M.TOUR.length; i = ((i % n) + n) % n;
    const t = M.TOUR[i], tour = J._tour;
    tour.index = i; tour.timer = 0; tour.phase = 'move'; tour.hold = 0;
    const cam = v3(t.cam), tgt = v3(t.tgt);
    const p0 = J.camera.position.clone(), t0 = J.controls.target.clone();
    J._camTween = {
      p0, p1: cam, t0, t1: tgt, t: 0, dur: 2.8,
      onDone: () => { if (J._tour) { J._tour.phase = 'hold'; J.controls.target.copy(tgt); J.camera.lookAt(tgt); } }
    };
    if (J.onTour) J.onTour(i, t);
  };
  J.stopTour = function () {
    if (!J._tour) return;
    J._tour = null; J._camTween = null;
    J.state.mode = 'orbit'; J.controls.enabled = true;
    J.controls.target.copy(new THREE.Vector3(-10, 8, -95)); // 保持当前朝向附近
    // 重新根据当前位置设定 target（从相机沿当前视线取地面点）
    const dir = new THREE.Vector3(); J.camera.getWorldDirection(dir);
    const cam = J.camera.position;
    if (dir.y < -0.05) {
      const k = (cam.y - 10) / -dir.y;
      J.controls.target.set(cam.x + dir.x * k, 8, cam.z + dir.z * k);
      if (Math.hypot(J.controls.target.x, J.controls.target.z) > 900) J.controls.target.set(-10, 8, -95);
    }
    J.controls.update();
    if (J.state.autoRotate) { J.controls.autoRotate = true; J.controls.autoRotateSpeed = 0.28; }
    if (J.onModeChange) J.onModeChange('orbit');
  };

  // ============ 输入事件 ============
  function bindInput() {
    const dom = J.renderer.domElement;
    let downX = 0, downY = 0, downT = 0, dragBtn = false, downOnCanvas = false;

    dom.addEventListener('pointerdown', (e) => {
      downX = e.clientX; downY = e.clientY; downT = performance.now(); dragBtn = true; downOnCanvas = true;
      if (J.state.mode === 'walk' && !J.state.pointerLocked) {
        // 漫游模式下未锁定时，拖动画面转视角
        J.state.dragging = true;
      }
    });
    window.addEventListener('pointerup', (e) => {
      dragBtn = false;
      if (!downOnCanvas) return;
      downOnCanvas = false;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (J.state.mode === 'orbit' && moved < 6 && performance.now() - downT < 600) {
        // 点击拾取（忽略 UI 上的点击，canvas 事件只在画布上触发）
        const id = pick(e.clientX, e.clientY);
        if (id != null) {
          J.selectPOI(id, { fly: true });
        } else if (J.state.selectedId != null) {
          J.clearSelection();
        }
      }
      if (J.state.mode === 'walk' && !J.state.pointerLocked && performance.now() - downT < 400 && moved < 6) {
        requestLock();
      }
      J.state.dragging = false;
    });

    dom.addEventListener('pointermove', (e) => {
      if (J.state.mode === 'orbit') {
        if (!dragBtn) {
          const now = performance.now();
          if (now - (J._lastHoverPick || 0) < 48) { if (J.state.hoverId != null && J.onHoverMove) J.onHoverMove(e.clientX, e.clientY); return; }
          J._lastHoverPick = now;
          const id = pick(e.clientX, e.clientY);
          if (id !== J.state.hoverId) {
            J.state.hoverId = id;
            dom.style.cursor = id != null ? 'pointer' : 'grab';
            if (J.onHover) J.onHover(id, e.clientX, e.clientY);
          } else if (id != null && J.onHoverMove) J.onHoverMove(e.clientX, e.clientY);
        }
      } else if (J.state.mode === 'walk') {
        if (J.state.pointerLocked) {
          J.player.yaw += e.movementX * 0.0023;
          J.player.pitch = J.clamp(J.player.pitch - e.movementY * 0.0023, -1.15, 1.2);
        } else if (J.state.dragging) {
          J.player.yaw += e.movementX * 0.004;
          J.player.pitch = J.clamp(J.player.pitch - e.movementY * 0.004, -1.15, 1.2);
        }
      }
    });

    dom.addEventListener('pointerleave', () => {
      if (J.state.hoverId != null) { J.state.hoverId = null; if (J.onHover) J.onHover(null); }
    });

    document.addEventListener('pointerlockchange', () => {
      J.state.pointerLocked = document.pointerLockElement === dom;
      if (J.onLockChange) J.onLockChange(J.state.pointerLocked);
    });
    document.addEventListener('pointerlockerror', () => { J.state.pointerLocked = false; if (J.onLockChange) J.onLockChange(false); });

    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') { if (e.code === 'Escape') e.target.blur(); return; }
      if (J._introVisible && ['KeyF', 'KeyL', 'KeyH', 'KeyG', 'KeyR'].indexOf(e.code) >= 0) return;
      J.keys[e.code] = true;
      if (e.code === 'Space' && J.state.mode === 'walk') e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyF') { if (J.state.mode === 'walk') J.exitWalk(); else J.enterWalk(); }
      else if (e.code === 'KeyL') { if (J.toggleLabels) J.toggleLabels(); }
      else if (e.code === 'KeyH') { if (J.toggleUI) J.toggleUI(); }
      else if (e.code === 'KeyG') { if (J.state.mode === 'tour') J.stopTour(); else J.startTour(0); }
      else if (e.code === 'KeyR') { if (J.toggleAutoRotate) J.toggleAutoRotate(); }
      else if (e.code === 'Escape') { if (J._tour) J.stopTour(); }
    });
    window.addEventListener('keyup', (e) => { J.keys[e.code] = false; });
    window.addEventListener('blur', () => { J.keys = {}; });
  }

  // ============ 小地图 ============
  let mmStatic = null;
  const MM = { x0: -565, z0: -845, x1: 575, z1: 695, w: 380, h: 500 };
  function mmX(x) { return (x - MM.x0) / (MM.x1 - MM.x0) * MM.w; }
  function mmZ(z) { return (z - MM.z0) / (MM.z1 - MM.z0) * MM.h; }
  function buildMinimapStatic() {
    const c = document.createElement('canvas'); c.width = MM.w; c.height = MM.h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8f1e0'; ctx.fillRect(0, 0, MM.w, MM.h);
    // 校园边界（OSM 校园多边形）
    const O = window.CAMPUS_OSM;
    ctx.fillStyle = '#bfe0a4';
    ctx.beginPath(); (O.campus || []).forEach((p, i) => i ? ctx.lineTo(mmX(p[0]), mmZ(p[1])) : ctx.moveTo(mmX(p[0]), mmZ(p[1]))); ctx.closePath(); ctx.fill();
    // 水
    ctx.fillStyle = '#7fcbe4';
    const wl = (J.waterList || D.waters.map(w => ({ ring: w.ring })));
    for (const w of wl) {
      const ring = w.ring; if (!ring || ring.length < 3) continue;
      const bb = J.bbox(ring); if (bb[2] < MM.x0 || bb[0] > MM.x1 || bb[3] < MM.z0 || bb[1] > MM.z1) continue;
      ctx.beginPath(); ring.forEach((p, i) => i ? ctx.lineTo(mmX(p[0]), mmZ(p[1])) : ctx.moveTo(mmX(p[0]), mmZ(p[1]))); ctx.closePath(); ctx.fill();
    }
    // 道路（OSM）
    ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const r of (O.roads || [])) {
      const wMap = { primary: 5, secondary: 4, tertiary: 3.2, residential: 2.3, living_street: 2.3, service: 2.1 };
      if (!wMap[r.hw]) continue;
      const bb = J.bbox(r.pts); if (bb[2] < MM.x0 || bb[0] > MM.x1 || bb[3] < MM.z0 || bb[1] > MM.z1) continue;
      if (r.id === 'way/551671162') continue;
      ctx.lineWidth = wMap[r.hw];
      ctx.beginPath(); r.pts.forEach((p, i) => i ? ctx.lineTo(mmX(p[0]), mmZ(p[1])) : ctx.moveTo(mmX(p[0]), mmZ(p[1]))); ctx.stroke();
    }
    // 运动场地
    for (const k in M.SPORTS) {
      const s = M.SPORTS[k];
      ctx.save(); ctx.translate(mmX(s.cx), mmZ(s.cz)); ctx.rotate(s.rot * PI / 180);
      const sc = (MM.w / (MM.x1 - MM.x0));
      ctx.fillStyle = s.type === 'track' ? '#d98a6a' : (s.type.indexOf('bball') === 0 ? '#5f9bb0' : '#6fa98f');
      ctx.fillRect(-s.L / 2 * sc, -s.W / 2 * sc, s.L * sc, s.W * sc); ctx.restore();
    }
    // 建筑
    for (const b of D.buildings) {
      const m = M.B[b.id]; if (!m || m.style === 'gatehouse') continue;
      ctx.fillStyle = (M.CATS[m.cat] || {}).color || '#999';
      ctx.beginPath(); b.rings[0].forEach((p, i) => i ? ctx.lineTo(mmX(p[0]), mmZ(p[1])) : ctx.moveTo(mmX(p[0]), mmZ(p[1]))); ctx.closePath(); ctx.fill();
    }
    // 指北针和比例
    ctx.fillStyle = 'rgba(20,35,55,0.75)'; ctx.font = 'bold 22px "Microsoft YaHei",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('N', 26, 32);
    ctx.beginPath(); ctx.moveTo(26, 40); ctx.lineTo(20, 56); ctx.lineTo(26, 51); ctx.lineTo(32, 56); ctx.closePath(); ctx.fill();
    mmStatic = c;
  }
  function drawMinimap() {
    const cv = document.getElementById('minimap'); if (!cv || !mmStatic) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.scale(W / MM.w, H / MM.h);
    ctx.drawImage(mmStatic, 0, 0);
    // 选中 POI 高亮
    if (J.state.selectedId != null) {
      const poi = J.getPOI(J.state.selectedId);
      if (poi) { ctx.fillStyle = 'rgba(255,210,60,0.9)'; ctx.beginPath(); ctx.arc(mmX(poi.cx), mmZ(poi.cz), 6, 0, PI * 2); ctx.fill(); }
    }
    // 玩家
    const pl = J.player, px = mmX(pl.x), pz = mmZ(pl.z);
    ctx.save(); ctx.translate(px, pz); ctx.rotate(pl.yaw);
    // 视野扇形
    const grd = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
    grd.addColorStop(0, 'rgba(255,120,60,0.5)'); grd.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = grd; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 46, -PI / 2 - 0.55, -PI / 2 + 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5a36'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7.5, 8); ctx.lineTo(0, 4); ctx.lineTo(-7.5, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // ============ 每帧更新 ============
  J.updateControls = function (dt, t) {
    const st = J.state;
    // 相机补间
    if (J._camTween) {
      const tw = J._camTween; tw.t += dt;
      const k = J.easeInOut(J.clamp(tw.t / tw.dur, 0, 1));
      J.camera.position.lerpVectors(tw.p0, tw.p1, k);
      J.controls.target.lerpVectors(tw.t0, tw.t1, k);
      if (st.mode !== 'walk') J.camera.lookAt(J.controls.target);
      if (tw.t >= tw.dur) { J._camTween = null; if (tw.onDone) tw.onDone(); }
    } else if (st.mode === 'orbit') {
      // 空闲一段时间自动恢复旋转
      if (st.autoRotate && !J.controls.autoRotate && !st.dragging) {
        J._idle = (J._idle || 0) + dt;
        if (J._idle > 9) { J.controls.autoRotate = true; J.controls.autoRotateSpeed = 0.28; J._idle = 0; }
      } else J._idle = 0;
      J.controls.update();
    } else if (st.mode === 'walk') {
      updateWalk(dt);
    } else if (st.mode === 'tour' && J._tour) {
      const tour = J._tour;
      if (!J._camTween && !tour.paused) {
        tour.timer += dt;
        if (tour.phase === 'hold') {
          // 缓慢环绕
          const tgt = J.controls.target;
          const v = J.camera.position.clone().sub(tgt);
          const a = dt * 0.035;
          const nx = v.x * Math.cos(a) - v.z * Math.sin(a), nz = v.x * Math.sin(a) + v.z * Math.cos(a);
          J.camera.position.set(tgt.x + nx, J.camera.position.y, tgt.z + nz);
          J.camera.lookAt(tgt);
        }
        const dur = (M.TOUR[tour.index] && M.TOUR[tour.index].dur) || 11;
        if (tour.timer > dur) {
          if (tour.index >= M.TOUR.length - 1) { J.stopTour(); return; }
          J.tourGo(tour.index + 1);
        }
      }
    }
    // 高亮呼吸
    if (J._hl) {
      J._hl.t += dt;
      J._hl.mat.opacity = 0.72 + Math.sin(J._hl.t * 4.2) * 0.24;
    }
    // 小地图
    if (st.mode === 'walk') {
      J._mmT = (J._mmT || 0) + dt;
      if (J._mmT > 0.05) { J._mmT = 0; drawMinimap(); }
    }
  };

})(window.JIT);
