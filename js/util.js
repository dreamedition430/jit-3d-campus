/* 通用工具函数与全局命名空间 */
window.JIT = window.JIT || {};
(function (J) {
  'use strict';
  const PI = Math.PI;
  J.PI = PI;
  J.TAU = PI * 2;
  J.DEG = PI / 180;

  J.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  J.lerp = (a, b, t) => a + (b - a) * t;
  J.smoothstep = (a, b, x) => { const t = J.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  J.easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  J.easeOut = t => 1 - Math.pow(1 - t, 3);
  J.easeInOutSine = t => -(Math.cos(PI * t) - 1) / 2;

  // 可复现随机数
  J.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---------- 多边形几何 ----------
  J.area2 = function (ring) {
    let s = 0;
    for (let i = 0, n = ring.length; i < n; i++) {
      const p = ring[i], q = ring[(i + 1) % n];
      s += p[0] * q[1] - q[0] * p[1];
    }
    return s / 2;
  };
  J.centroid = function (ring) {
    let a = 0, cx = 0, cz = 0;
    for (let i = 0, n = ring.length; i < n; i++) {
      const p = ring[i], q = ring[(i + 1) % n];
      const c = p[0] * q[1] - q[0] * p[1];
      a += c; cx += (p[0] + q[0]) * c; cz += (p[1] + q[1]) * c;
    }
    if (Math.abs(a) < 1e-6) {
      let sx = 0, sz = 0; ring.forEach(p => { sx += p[0]; sz += p[1]; });
      return [sx / ring.length, sz / ring.length];
    }
    return [cx / (3 * a), cz / (3 * a)];
  };
  J.bbox = function (ring) {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    return [x0, z0, x1, z1];
  };
  J.pointInPoly = function (x, z, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) inside = !inside;
    }
    return inside;
  };
  // 点到多边形边界的最短距离（近似：逐边）
  J.distToPoly = function (x, z, ring) {
    let best = 1e9;
    for (let i = 0, n = ring.length; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz || 1;
      let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2;
      t = Math.max(0, Math.min(1, t));
      const px = a[0] + dx * t, pz = a[1] + dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < best) best = d;
    }
    return best;
  };
  J.convexHull = function (pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [];
    for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    const up = [];
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    lo.pop(); up.pop();
    return lo.concat(up);
  };
  // 最小面积外接矩形（旋转卡壳枚举凸包边方向，足够精确）
  J.minAreaRect = function (ring) {
    const h = J.convexHull(ring);
    let best = null;
    for (let i = 0; i < h.length; i++) {
      const a = h[i], b = h[(i + 1) % h.length];
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const ux = Math.cos(ang), uz = Math.sin(ang);
      let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
      for (const p of h) {
        const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux;
        if (u < minU) minU = u; if (u > maxU) maxU = u;
        if (v < minV) minV = v; if (v > maxV) maxV = v;
      }
      const area = (maxU - minU) * (maxV - minV);
      if (!best || area < best.area) {
        const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
        best = { area, L: maxU - minU, W: maxV - minV, cx: cu * ux - cv * uz, cz: cu * uz + cv * ux, angle: ang };
      }
    }
    return best;
  };
  J.scaleRing = function (ring, k) {
    const c = J.centroid(ring);
    return ring.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
  };
  // 在建筑轮廓上寻找朝向 dir([dx,dz]) 的最佳外墙边
  J.findEdge = function (ring, dir, prefer) {
    const dl = Math.hypot(dir[0], dir[1]) || 1;
    const tx = dir[0] / dl, tz = dir[1] / dl;
    const A = J.area2(ring);
    const sgn = A > 0 ? 1 : -1;
    let best = null;
    for (let i = 0, n = ring.length; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 1.5) continue;
      const nx = sgn * dz / len, nz = sgn * (-dx) / len;
      const dot = nx * tx + nz * tz;
      if (dot < 0.35) continue;
      let score = dot * Math.min(len, 46) + len * 0.12;
      if (prefer) {
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        score -= Math.hypot(mx - prefer[0], mz - prefer[1]) * 0.05;
      }
      if (!best || score > best.score) {
        best = { score, a, b, len, nx, nz, mx: (a[0] + b[0]) / 2, mz: (a[1] + b[1]) / 2, dot };
      }
    }
    return best;
  };

  // ---------- Three.js 小工具 ----------
  // 低多边形平面着色材质（Lambert 在 r128 不支持 flatShading，用 Phong 近似）
  J.flatMat = function (opts) { return new THREE.MeshPhongMaterial(Object.assign({ flatShading: true, shininess: 3, specular: 0x111111 }, opts || {})); };

  // 合并多个 BufferGeometry（position / normal / uv / index），减少 draw call
  J.mergeGeoms = function (geos) {
    let vCount = 0, iCount = 0;
    for (const g of geos) { vCount += g.attributes.position.count; iCount += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(vCount * 3), uv = new Float32Array(vCount * 2), nor = new Float32Array(vCount * 3);
    const idx = vCount > 65535 ? new Uint32Array(iCount) : new Uint16Array(iCount);
    let vo = 0, io = 0;
    for (const g of geos) {
      const p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal;
      pos.set(p.array, vo * 3);
      if (u) uv.set(u.array, vo * 2);
      if (n) nor.set(n.array, vo * 3);
      if (g.index) { const ia = g.index.array; for (let k = 0; k < ia.length; k++) idx[io++] = ia[k] + vo; }
      else { for (let k = 0; k < p.count; k++) idx[io++] = k + vo; }
      vo += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  };
  // 轴对齐盒子的几何（已平移），用于合并
  J.boxGeoAt = function (w, h, d, x, y, z) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

  // 由 [x, z] 数组生成 XZ 平面 Shape（Shape 的 y 取 -z，配合 rotateX(-PI/2) 回到世界 z）
  J.shapeXZ = function (pts, holes) {
    const s = new THREE.Shape();
    pts.forEach((p, i) => { if (i === 0) s.moveTo(p[0], -p[1]); else s.lineTo(p[0], -p[1]); });
    s.closePath();
    if (holes) for (const h of holes) {
      const path = new THREE.Path();
      h.forEach((p, i) => { if (i === 0) path.moveTo(p[0], -p[1]); else path.lineTo(p[0], -p[1]); });
      path.closePath(); s.holes.push(path);
    }
    return s;
  };
  // 平面形状（朝上，位于 y）
  J.flatGeometry = function (pts, y, holes) {
    const g = new THREE.ShapeGeometry(J.shapeXZ(pts, holes), 1);
    g.rotateX(-PI / 2);
    g.translate(0, y || 0, 0);
    return g;
  };

  // 沿折线生成带状网格（道路/步道）。pts: [[x,z],...]；y 为高度；返回 BufferGeometry
  J.ribbonGeometry = function (pts, width, y, smooth, closed, uvScale) {
    let curve;
    if (smooth !== false && pts.length > 2) {
      curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), !!closed, 'centripetal', 0.5);
    }
    const samples = [];
    if (curve) {
      const len = curve.getLength();
      const n = Math.max(6, Math.round(len / 3.0));
      const sp = curve.getSpacedPoints(n);
      for (const p of sp) samples.push([p.x, p.z]);
    } else {
      // 折线细分，仅对拐角做小圆角处理（用二次贝塞尔）
      const raw = pts.map(p => [p[0], p[1]]);
      if (raw.length === 2) {
        const n = Math.max(2, Math.round(Math.hypot(raw[1][0] - raw[0][0], raw[1][1] - raw[0][1]) / 3));
        for (let i = 0; i <= n; i++) samples.push([J.lerp(raw[0][0], raw[1][0], i / n), J.lerp(raw[0][1], raw[1][1], i / n)]);
      } else {
        const R = Math.min(width * 1.2, 6);
        samples.push(raw[0]);
        for (let i = 1; i < raw.length - 1; i++) {
          const p0 = raw[i - 1], p1 = raw[i], p2 = raw[i + 1];
          const d1 = [p1[0] - p0[0], p1[1] - p0[1]], d2 = [p2[0] - p1[0], p2[1] - p1[1]];
          const l1 = Math.hypot(d1[0], d1[1]) || 1, l2 = Math.hypot(d2[0], d2[1]) || 1;
          const r = Math.min(R, l1 * 0.45, l2 * 0.45);
          const a = [p1[0] - d1[0] / l1 * r, p1[1] - d1[1] / l1 * r];
          const b = [p1[0] + d2[0] / l2 * r, p1[1] + d2[1] / l2 * r];
          const steps = 4;
          for (let k = 0; k <= steps; k++) {
            const t = k / steps, u = 1 - t;
            samples.push([u * u * a[0] + 2 * u * t * p1[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p1[1] + t * t * b[1]]);
          }
        }
        samples.push(raw[raw.length - 1]);
      }
    }
    const n = samples.length;
    const pos = [], uv = [], idx = [];
    let dist = 0;
    const along = [0];
    for (let i = 1; i < n; i++) { dist += Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]); along.push(dist); }
    const total = dist || 1;
    for (let i = 0; i < n; i++) {
      const p = samples[i];
      const pa = samples[Math.max(0, i - 1)], pb = samples[Math.min(n - 1, i + 1)];
      let tx = pb[0] - pa[0], tz = pb[1] - pa[1];
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const nx = -tz, nz = tx;
      const hw = width / 2;
      pos.push(p[0] + nx * hw, y, p[1] + nz * hw);
      pos.push(p[0] - nx * hw, y, p[1] - nz * hw);
      const v = uvScale ? along[i] / uvScale : along[i];
      uv.push(0, v, 1, v);
      if (i < n - 1) {
        const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
        // 保证朝上（逆时针从上看）
        const ax = pos[a * 3], az = pos[a * 3 + 2], bx = pos[b * 3], bz = pos[b * 3 + 2], cx2 = pos[c * 3], cz2 = pos[c * 3 + 2];
        const cr = (bx - ax) * (cz2 - az) - (bz - az) * (cx2 - ax);
        if (cr > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // 强制法线朝上
    const norm = g.attributes.normal;
    let flip = 0;
    for (let i = 0; i < norm.count; i++) flip += norm.getY(i);
    if (flip < 0) {
      for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
      g.setIndex(idx); g.computeVertexNormals();
    }
    g.userData = { samples, total };
    return g;
  };

  // Canvas 纹理
  J.canvasTexture = function (w, h, draw, opts) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    opts = opts || {};
    t.wrapS = opts.wrapS || THREE.RepeatWrapping;
    t.wrapT = opts.wrapT || THREE.ClampToEdgeWrapping;
    if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    if (opts.offset) t.offset.set(opts.offset[0], opts.offset[1]);
    t.anisotropy = opts.aniso || 4;
    if (opts.encoding) t.encoding = opts.encoding;
    t.needsUpdate = true;
    return t;
  };

  // 文字纹理（透明背景，支持多行、字距、描边）
  J.textTexture = function (text, o) {
    o = o || {};
    const fontSize = o.fontSize || 64;
    const font = (o.weight || '900') + ' ' + fontSize + 'px ' + (o.font || '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif');
    const padX = o.padX == null ? fontSize * 0.25 : o.padX;
    const padY = o.padY == null ? fontSize * 0.15 : o.padY;
    const spacing = o.spacing == null ? (o.ls || 0) : o.spacing;
    const lines = String(text).split('\n');
    const meas = document.createElement('canvas').getContext('2d');
    meas.font = font;
    let maxW = 0;
    for (const ln of lines) {
      let w = 0; for (const ch of ln) w += meas.measureText(ch).width + spacing;
      maxW = Math.max(maxW, w - spacing);
    }
    const lineH = fontSize * 1.18;
    const W = Math.ceil(maxW + padX * 2);
    const H = Math.ceil(lineH * lines.length + padY * 2);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.font = font; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    if (o.shadow) { ctx.shadowColor = o.shadow; ctx.shadowBlur = fontSize * 0.12; ctx.shadowOffsetY = fontSize * 0.05; }
    lines.forEach((ln, li) => {
      let total = 0; for (const ch of ln) total += ctx.measureText(ch).width + spacing;
      total -= spacing;
      let x = (W - total) / 2;
      const y = padY + lineH * (li + 0.5);
      for (const ch of ln) {
        if (o.stroke) { ctx.lineWidth = o.strokeW || fontSize * 0.12; ctx.strokeStyle = o.stroke; ctx.lineJoin = 'round'; ctx.strokeText(ch, x, y); }
        ctx.fillStyle = o.fill || '#ffffff';
        ctx.fillText(ch, x, y);
        x += ctx.measureText(ch).width + spacing;
      }
    });
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8; t.needsUpdate = true;
    if (o.encoding) t.encoding = o.encoding;
    return { texture: t, w: W, h: H, aspect: W / H };
  };

  // 文字标识平面（贴在建筑立面）
  J.makeTextPlane = function (text, heightMeters, o) {
    o = o || {};
    const tt = J.textTexture(text, Object.assign({ fill: '#ffffff', stroke: 'rgba(0,0,0,0.35)', strokeW: 6 }, o));
    const mat = new THREE.MeshBasicMaterial({ map: tt.texture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    if (o.opacity != null) { mat.opacity = o.opacity; }
    const w = heightMeters * tt.aspect, h = heightMeters;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.renderOrder = 3;
    mesh.userData.isSign = true;
    return mesh;
  };

  // 建筑名称浮动标签（Sprite）
  J.makeLabel = function (text, o) {
    o = o || {};
    const fs = o.fontSize || 44;
    const tt = J.textTexture(text, { fontSize: fs, fill: o.color || '#ffffff', stroke: o.stroke || null, strokeW: 0, padX: fs * 0.55, padY: fs * 0.34, weight: o.weight || '700' });
    const W = tt.w + 4, H = tt.h + 4;
    const tex = J.canvasTexture(W, H, (ctx) => {
      const r = H / 2;
      ctx.clearRect(0, 0, W, H);
      if (o.bg !== null) {
        ctx.fillStyle = o.bg || 'rgba(22,34,52,0.78)';
        ctx.beginPath();
        ctx.moveTo(r, 2); ctx.lineTo(W - r, 2); ctx.arc(W - r, H / 2, r - 2, -PI / 2, PI / 2);
        ctx.lineTo(r, H - 2); ctx.arc(r, H / 2, r - 2, PI / 2, -PI / 2); ctx.closePath(); ctx.fill();
      }
      if (o.border) { ctx.strokeStyle = o.border; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.drawImage(tt.texture.image, 0, 0);
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, aniso: 4 });
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: o.depthTest !== false, depthWrite: false, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    const k = o.scale || 0.085;
    sp.scale.set(W * k, H * k, 1);
    sp.center.set(0.5, 0);
    sp.userData = { isLabel: true, baseW: W * k, baseH: H * k, baseOpacity: 1 };
    if (o.renderOrder != null) sp.renderOrder = o.renderOrder;
    return sp;
  };

  // 简单圆角矩形描点
  J.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
  };

  // 事件
  J.on = function (el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); };

  // 方位向量
  J.DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0], NE: [0.7071, -0.7071], NW: [-0.7071, -0.7071], SE: [0.7071, 0.7071], SW: [-0.7071, 0.7071], SE2: [0.55, 0.84], NW2: [-0.55, -0.84], ENE: [0.92, -0.38], WNW: [-0.92, -0.38], ESE: [0.92, 0.38], WSW: [-0.92, 0.38] };

})(window.JIT);
