/* 立面风格：程序化生成墙面砖块纹理（日间）与夜间发光窗纹理 */
(function (J) {
  'use strict';
  const PI = Math.PI;

  // 每套风格：floorH 层高(米)、bayW 开间(米)，纹理块 = 2 开间 × 2 层
  const STYLES = {
    teach1:  { floorH: 3.6, bayW: 3.6, pattern: 'pier',    wall: '#f4ead7', slab: '#ddcfb4', pier: '#eadfc8', glass: '#3f6d9e', glassHi: '#82b6e0', frame: '#fbfaf4', roof: '#c56a4a', winW: 0.54, winH: 0.50, cols: 2, lit: 0.58, glow: '#ffd98c' },
    teach2:  { floorH: 3.7, bayW: 3.7, pattern: 'pier',    wall: '#f1e8d9', slab: '#d6c8b2', pier: '#b85c47', glass: '#39638a', glassHi: '#7fb3dc', frame: '#ffffff', roof: '#8f4a3c', winW: 0.50, winH: 0.52, cols: 2, lit: 0.58, glow: '#ffd98c' },
    teach3:  { floorH: 3.6, bayW: 3.6, pattern: 'classic', wall: '#f5e2ba', slab: '#fdf8ee', pier: '#ecd4a1', glass: '#3a6b9c', glassHi: '#88bbe4', frame: '#ffffff', roof: '#7c8fa6', winW: 0.50, winH: 0.48, cols: 2, lit: 0.55, glow: '#ffd98c' },
    teach4:  { floorH: 3.6, bayW: 3.6, pattern: 'classic', wall: '#f6f1e7', slab: '#d9d0c1', pier: '#ebe4d6', glass: '#33607f', glassHi: '#7db4d4', frame: '#ffffff', roof: '#5f7d8c', winW: 0.52, winH: 0.50, cols: 2, lit: 0.55, glow: '#ffdc95' },
    teach5:  { floorH: 3.6, bayW: 3.6, pattern: 'ribbon',  wall: '#f3e7d3', slab: '#e0d2bc', pier: '#e8d9c0', glass: '#33607f', glassHi: '#7db4d4', frame: '#ffffff', roof: '#b46a4f', lit: 0.6, glow: '#ffdc95', winY: 0.30, winH: 0.46 },
    lab:     { floorH: 3.6, bayW: 3.8, pattern: 'ribbon',  wall: '#e9e6dc', slab: '#cdc7b8', pier: '#dcd8cc', glass: '#3c6a95', glassHi: '#88b8e0', frame: '#f9f8f3', roof: '#6f7f93', lit: 0.5, glow: '#ffd98c', winY: 0.32, winH: 0.42 },
    dormS:   { floorH: 3.5, bayW: 3.6, pattern: 'balcony', wall: '#f7d2a4', slab: '#fff1de', pier: '#fbe0bd', glass: '#3c6a94', glassHi: '#90c1e8', frame: '#fffaf2', roof: '#c96f4a', winW: 0.52, winH: 0.44, cols: 2, lit: 0.5, glow: '#ffd68f' },
    dormN:   { floorH: 3.5, bayW: 3.6, pattern: 'balcony', wall: '#f5df9d', slab: '#fff6dc', pier: '#f9eabd', glass: '#3c6a94', glassHi: '#90c1e8', frame: '#fffaf2', roof: '#d07a4e', winW: 0.52, winH: 0.44, cols: 2, lit: 0.5, glow: '#ffd68f' },
    library: { floorH: 4.8, bayW: 5.0, pattern: 'library', wall: '#f2e4cc', slab: '#e0cfb0', pier: '#eadbc0', fin: '#d65a3d', glass: '#2c5a7b', glassHi: '#74b8de', frame: '#f8efdd', roof: '#8e3f33', winW: 0.64, winH: 0.66, cols: 3, lit: 0.93, glow: '#ffe2a6' },
    libWhite:{ floorH: 4.3, bayW: 5.0, pattern: 'ribbon',  wall: '#f2ebdf', slab: '#fffaf1', pier: '#e6dccb', glass: '#366a9a', glassHi: '#8fc4ee', frame: '#ffffff', roof: '#ece5d8', lit: 0.88, glow: '#ffe2a8', winY: 0.24, winH: 0.54 },
    tech1:   { floorH: 4.2, bayW: 2.7, pattern: 'curtain', wall: '#5f9bd8', tints: ['#3f78bd', '#5592d4', '#74b0e6', '#3a6cae'], frame: '#edf3fa', roof: '#d9e4ef', lit: 0.72, glow: '#cfe6ff' },
    tech2:   { floorH: 4.0, bayW: 3.2, pattern: 'ribbon',  wall: '#e9eef3', slab: '#ccd5de', pier: '#dfe6ed', glass: '#3e79b6', glassHi: '#8bc0ee', frame: '#ffffff', roof: '#8fa3b8', lit: 0.68, glow: '#d6ecff', winY: 0.26, winH: 0.48 },
    tech3:   { floorH: 4.0, bayW: 2.9, pattern: 'curtain', wall: '#5f9fc6', tints: ['#40799b', '#5b99be', '#7fb9d8', '#3c6d8b'], frame: '#f1f6fa', roof: '#d3dfe8', lit: 0.64, glow: '#d0f0ff' },
    tech4:   { floorH: 4.0, bayW: 3.2, pattern: 'ribbon',  wall: '#eef0f2', slab: '#d1d6db', pier: '#e2e5e9', glass: '#3b74ae', glassHi: '#8bbdeb', frame: '#ffffff', roof: '#9aa8b6', lit: 0.66, glow: '#d6ecff', winY: 0.30, winH: 0.44 },
    hall:    { floorH: 4.6, bayW: 4.0, pattern: 'ribbon',  wall: '#efe7da', slab: '#d8cbb6', pier: '#e2d7c4', glass: '#3e6e9e', glassHi: '#8dc0e8', frame: '#ffffff', roof: '#b25a45', lit: 0.82, glow: '#ffe0a0', winY: 0.22, winH: 0.56 },
    canteen: { floorH: 4.9, bayW: 5.2, pattern: 'ribbon',  wall: '#ffdf9e', slab: '#fff1d2', pier: '#f3c869', glass: '#3c6c9b', glassHi: '#93c8ef', frame: '#fffaf0', roof: '#d1603f', lit: 0.88, glow: '#ffe3a3', winY: 0.22, winH: 0.58 },
    canteen2:{ floorH: 4.6, bayW: 4.6, pattern: 'ribbon',  wall: '#ffe3b0', slab: '#fff3d9', pier: '#f5cd83', glass: '#3c6c9b', glassHi: '#93c8ef', frame: '#ffffff', roof: '#4a86c8', lit: 0.85, glow: '#ffe3a3', winY: 0.24, winH: 0.54 },
    admin:   { floorH: 3.9, bayW: 3.4, pattern: 'classic', wall: '#f2dcc6', slab: '#e4c7ab', pier: '#e8c9ac', glass: '#3e5f85', glassHi: '#8ab5db', frame: '#fffaf2', roof: '#9d4a3c', winW: 0.44, winH: 0.58, cols: 2, lit: 0.62, glow: '#ffda92' },
    hotel:   { floorH: 3.8, bayW: 3.6, pattern: 'classic', wall: '#f1e3cb', slab: '#dcc8a9', pier: '#e6d3b4', glass: '#3f6587', glassHi: '#8cb8d8', frame: '#ffffff', roof: '#6d5a4d', winW: 0.52, winH: 0.50, cols: 2, lit: 0.55, glow: '#ffd98c' },
    activity:{ floorH: 4.5, bayW: 5.0, pattern: 'ribbon',  wall: '#f6dcc2', slab: '#fbeeda', pier: '#ecc7a6', glass: '#336a99', glassHi: '#8fc9f0', frame: '#d85c3f', roof: '#b9573e', lit: 0.88, glow: '#ffe0a0', winY: 0.20, winH: 0.60 },
    gym:     { floorH: 4.2, bayW: 4.6, pattern: 'ribbon',  wall: '#eef2f5', slab: '#d3dce4', pier: '#e0e7ed', glass: '#3f7ab8', glassHi: '#90c5ef', frame: '#ffffff', roof: '#c7d2dc', lit: 0.82, glow: '#d9efff', winY: 0.24, winH: 0.56 },
    factory: { floorH: 4.8, bayW: 4.4, pattern: 'factory', wall: '#dcd8cd', slab: '#c3beb0', pier: '#b8614e', glass: '#365f85', glassHi: '#84b7de', frame: '#eeebe2', roof: '#8fa0b0', lit: 0.42, glow: '#ffdb92' },
    utility: { floorH: 3.6, bayW: 3.6, pattern: 'classic', wall: '#e6e1d6', slab: '#cec7b9', pier: '#d9d3c6', glass: '#3f678f', glassHi: '#8ab8de', frame: '#f7f5ef', roof: '#8b8f96', winW: 0.42, winH: 0.42, cols: 2, lit: 0.42, glow: '#ffd98c' },
    utility2:{ floorH: 3.6, bayW: 3.8, pattern: 'ribbon',  wall: '#f0e3c8', slab: '#dccdae', pier: '#e5d5b8', glass: '#3c6a94', glassHi: '#8ab8de', frame: '#ffffff', roof: '#a06a52', lit: 0.58, glow: '#ffd98c', winY: 0.30, winH: 0.44 },
    shop:    { floorH: 4.3, bayW: 4.2, pattern: 'shop',    wall: '#b9584a', slab: '#a34a3e', pier: '#a84c40', glass: '#f7d9a0', glassHi: '#fff3d6', frame: '#f8ead6', roof: '#74403a', awning: '#f2c14e', lit: 0.95, glow: '#ffd98a' },
    gatehouse:{ floorH: 4.2, bayW: 4.0, pattern: 'classic', wall: '#f2ede2', slab: '#d8cfc0', pier: '#e7e0d2', glass: '#3f6d97', glassHi: '#90c1e8', frame: '#ffffff', roof: '#8a4a3c', winW: 0.64, winH: 0.48, cols: 3, lit: 0.85, glow: '#ffe0a0' }
  };
  J.STYLES = STYLES;

  const TILE = 128; // 每个开间/楼层的像素
  const SIZE = TILE * 2;

  function hash(a, b, c, d) {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function rr(ctx, x, y, w, h, r) { J.roundRect(ctx, x, y, w, h, Math.min(r, w / 2, h / 2)); }

  function drawGlass(ctx, x, y, w, h, def, segs, frameW) {
    // 玻璃渐变
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, def.glassHi); g.addColorStop(0.45, def.glass); g.addColorStop(1, def.glass);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    // 斜向反光
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.moveTo(x + w * 0.12, y + h); ctx.lineTo(x + w * 0.48, y); ctx.lineTo(x + w * 0.68, y); ctx.lineTo(x + w * 0.32, y + h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.beginPath(); ctx.moveTo(x + w * 0.70, y + h); ctx.lineTo(x + w * 0.90, y); ctx.lineTo(x + w * 0.98, y); ctx.lineTo(x + w * 0.80, y + h); ctx.closePath(); ctx.fill();
    ctx.restore();
    // 横档
    ctx.fillStyle = def.frame;
    if (h > 34) ctx.fillRect(x, y + h * 0.34, w, Math.max(2, frameW * 0.7));
    // 竖梃
    for (let i = 1; i < segs; i++) ctx.fillRect(x + w * i / segs - frameW / 2, y, frameW, h);
  }

  function nightWindow(ctx, x, y, w, h, def, bright, tint) {
    // 黑色底图上绘制发光窗
    const glow = tint || def.glow || '#ffd98c';
    ctx.save();
    if (!bright) { // 微亮/拉窗帘
      ctx.globalAlpha = 0.42;
    }
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, glow); g.addColorStop(0.55, glow); g.addColorStop(1, '#e9a95b');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    // 更亮的中心
    ctx.globalAlpha *= 0.55;
    ctx.fillStyle = '#fff6dc';
    const ix = w * 0.14, iy = h * 0.14;
    ctx.fillRect(x + ix, y + iy, w - ix * 2, h * 0.42);
    ctx.restore();
  }

  // 绘制一个瓦片（variant 0..2；night=false 日间贴图 / true 夜间自发光贴图）
  function paintTile(ctx, def, variant, night) {
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (night) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, SIZE, SIZE); }
    const pat = def.pattern;
    const frameW = 3;

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const ox = col * TILE, oy = row * TILE;
        const r1 = hash(variant, row, col, 1), r2 = hash(variant, row, col, 2), r3 = hash(variant, row, col, 3);

        if (pat === 'curtain') {
          // 玻璃幕墙：每格 2×2 块玻璃
          const tints = def.tints;
          for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
            const px = ox + i * TILE / 2, py = oy + j * TILE / 2, s = TILE / 2;
            const rr2 = hash(variant, row * 3 + j, col * 3 + i, 9);
            if (!night) {
              ctx.fillStyle = tints[Math.floor(rr2 * tints.length * 0.999)];
              ctx.fillRect(px, py, s, s);
              // 高光斜带
              ctx.save(); ctx.beginPath(); ctx.rect(px, py, s, s); ctx.clip();
              ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + rr2 * 0.10).toFixed(3) + ')';
              ctx.beginPath(); ctx.moveTo(px, py + s); ctx.lineTo(px + s * 0.55, py); ctx.lineTo(px + s * 0.85, py); ctx.lineTo(px + s * 0.3, py + s); ctx.closePath(); ctx.fill();
              ctx.restore();
            } else {
              // 每块玻璃按概率发光
              const lit = hash(variant + 5, row * 4 + j, col * 5 + i, 11) < (def.lit || 0.7);
              if (lit) {
                const bright = hash(variant + 9, row, col, i * 2 + j) < 0.72;
                const c = document.createElement('canvas').getContext('2d'); // 复用函数绘制
                nightWindow(ctx, px + 4, py + 4, s - 8, s - 8, def, bright, def.glow);
              }
            }
          }
          if (!night) {
            // 竖横框
            ctx.strokeStyle = def.frame; ctx.lineWidth = 5;
            ctx.strokeRect(ox + 2.5, oy + 2.5, TILE - 5, TILE - 5);
            ctx.lineWidth = 2.5; ctx.beginPath();
            ctx.moveTo(ox + TILE / 2, oy); ctx.lineTo(ox + TILE / 2, oy + TILE);
            ctx.moveTo(ox, oy + TILE / 2); ctx.lineTo(ox + TILE, oy + TILE / 2); ctx.stroke();
            // 楼层线阴影
            ctx.fillStyle = 'rgba(20,40,70,0.22)'; ctx.fillRect(ox, oy + TILE - 6, TILE, 6);
            ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(ox, oy, TILE, 3);
          } else {
            // 夜间：框线处留黑
          }
        } else if (pat === 'ribbon') {
          const wy = oy + TILE * (def.winY || 0.28), wh = TILE * (def.winH || 0.46);
          if (!night) {
            // 墙面
            ctx.fillStyle = def.wall; ctx.fillRect(ox, oy, TILE, TILE);
            // 竖向壁柱
            ctx.fillStyle = def.pier || def.wall; ctx.fillRect(ox, oy, 10, TILE); ctx.fillRect(ox + TILE - 10, oy, 10, TILE);
            // 楼板带
            ctx.fillStyle = def.slab; ctx.fillRect(ox, oy + TILE - 14, TILE, 14);
            ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(ox, oy + TILE - 16, TILE, 2);
            // 水平长窗：分三格
            ctx.fillStyle = def.frame; ctx.fillRect(ox + 14, wy - 4, TILE - 28, wh + 8);
            drawGlass(ctx, ox + 17, wy, TILE - 34, wh, def, 3, frameW);
            // 窗下阴影线
            ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(ox + 14, wy + wh + 4, TILE - 28, 3);
          } else {
            for (let k = 0; k < 3; k++) {
              if (hash(variant + 3, row, col * 3 + k, 7) < (def.lit || 0.6)) {
                const bright = hash(variant + 4, row, col, k) < 0.7;
                nightWindow(ctx, ox + 18 + k * (TILE - 36) / 3 + 2, wy + 2, (TILE - 36) / 3 - 4, wh - 4, def, bright);
              }
            }
          }
        } else if (pat === 'library') {
          // 图书馆：暖色墙 + 橙红竖向遮阳鳍片 + 高窗
          const finW = 20;
          const winX = ox + TILE * (1 - def.winW) / 2, winW = TILE * def.winW;
          const winY = oy + TILE * 0.12, winH = TILE * def.winH;
          if (!night) {
            ctx.fillStyle = def.wall; ctx.fillRect(ox, oy, TILE, TILE);
            ctx.fillStyle = def.slab; ctx.fillRect(ox, oy + TILE - 13, TILE, 13);
            ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(ox, oy + TILE - 15, TILE, 2);
            ctx.fillStyle = def.frame; ctx.fillRect(winX - 5, winY - 5, winW + 10, winH + 10);
            drawGlass(ctx, winX, winY, winW, winH, def, def.cols || 3, 3.5);
            // 顶部小窗楣
            ctx.fillStyle = def.fin; ctx.fillRect(winX - 6, winY - 12, winW + 12, 6);
            // 竖向鳍片
            ctx.fillStyle = def.fin;
            ctx.fillRect(ox - finW / 2, oy, finW, TILE);
            ctx.fillRect(ox + TILE - finW / 2, oy, finW, TILE);
            ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(ox - finW / 2, oy, 4, TILE);
            ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(ox + finW / 2 - 4, oy, 4, TILE);
          } else {
            const lit = hash(variant, row, col, 3) < (def.lit || 0.9);
            if (lit) {
              nightWindow(ctx, winX + 2, winY + 2, winW - 4, winH - 4, def, true);
              // 竖向窗棂剪影
              ctx.fillStyle = '#000';
              for (let i = 1; i < (def.cols || 3); i++) ctx.fillRect(winX + winW * i / (def.cols || 3) - 1.5, winY, 3, winH);
              ctx.fillRect(winX, winY + winH * 0.34, winW, 2.5);
            }
          }
        } else if (pat === 'balcony') {
          const winW = TILE * def.winW, winX = ox + (TILE - winW) / 2;
          const winY = oy + TILE * 0.12, winH = TILE * def.winH;
          if (!night) {
            ctx.fillStyle = def.wall; ctx.fillRect(ox, oy, TILE, TILE);
            ctx.fillStyle = def.pier || def.wall; ctx.fillRect(ox, oy, 12, TILE); ctx.fillRect(ox + TILE - 12, oy, 12, TILE);
            // 窗户
            ctx.fillStyle = def.frame; ctx.fillRect(winX - 4, winY - 4, winW + 8, winH + 8);
            drawGlass(ctx, winX, winY, winW, winH, def, def.cols || 2, 3.5);
            // 空调位小方块
            if (r3 > 0.45) { ctx.fillStyle = '#d9d6cf'; ctx.fillRect(ox + TILE - 34, winY + winH - 22, 20, 16); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(ox + TILE - 32, winY + winH - 19, 16, 2); }
            // 阳台板与栏杆
            const by = oy + TILE * 0.70, bh = 15;
            ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(ox + 4, by - 4, TILE - 8, 5);
            ctx.fillStyle = def.slab; ctx.fillRect(ox, by, TILE, bh);
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            for (let k = 0; k < 7; k++) ctx.fillRect(ox + 10 + k * (TILE - 20) / 6 - 1.5, by - 16, 3, 16);
            ctx.fillRect(ox, by - 19, TILE, 4);
          } else {
            if (hash(variant, row, col, 5) < (def.lit || 0.5)) {
              nightWindow(ctx, winX + 2, winY + 2, winW - 4, winH - 4, def, hash(variant, row, col, 6) < 0.6);
              ctx.fillStyle = '#000'; ctx.fillRect(winX + winW / 2 - 1.5, winY, 3, winH);
            }
          }
        } else if (pat === 'factory') {
          const wy = oy + TILE * 0.28, wh = TILE * 0.38;
          if (!night) {
            ctx.fillStyle = def.wall; ctx.fillRect(ox, oy, TILE, TILE);
            // 底部红砖墙裙
            ctx.fillStyle = def.pier; ctx.fillRect(ox, oy + TILE * 0.80, TILE, TILE * 0.20);
            ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(ox, oy + TILE * 0.80, TILE, 3);
            // 屋顶檐口
            ctx.fillStyle = '#c6c1b5'; ctx.fillRect(ox, oy, TILE, 8);
            // 带形高窗
            ctx.fillStyle = def.frame; ctx.fillRect(ox + 8, wy - 4, TILE - 16, wh + 8);
            drawGlass(ctx, ox + 11, wy, TILE - 22, wh, def, 4, 3);
            // 窗上小雨棚
            ctx.fillStyle = def.pier; ctx.fillRect(ox + 6, wy - 10, TILE - 12, 5);
          } else {
            for (let k = 0; k < 4; k++) {
              if (hash(variant + 2, row, col, k) < (def.lit || 0.42)) nightWindow(ctx, ox + 12 + k * (TILE - 24) / 4 + 1.5, wy + 2, (TILE - 24) / 4 - 3, wh - 4, def, true);
            }
          }
        } else if (pat === 'shop') {
          if (!night) {
            // 红砖墙
            ctx.fillStyle = def.wall; ctx.fillRect(ox, oy, TILE, TILE);
            ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.5;
            for (let y = 8; y < TILE; y += 13) { ctx.beginPath(); ctx.moveTo(ox, y); ctx.lineTo(ox + TILE, y); ctx.stroke(); }
            for (let y = 8, r = 0; y < TILE; y += 13, r++) for (let x = (r % 2 ? 14 : 0); x < TILE; x += 28) { ctx.beginPath(); ctx.moveTo(ox + x, y); ctx.lineTo(ox + x, y + 13); ctx.stroke(); }
            // 白色檐口线
            ctx.fillStyle = def.frame; ctx.fillRect(ox, oy + TILE * 0.22, TILE, 7);
            // 遮阳棚（条纹）
            const ay = oy + TILE * 0.30, ah = TILE * 0.12;
            for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#fff6e6' : def.awning; ctx.fillRect(ox + k * TILE / 8, ay, TILE / 8 + 0.5, ah); }
            ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(ox, ay + ah, TILE, 4);
            // 橱窗
            const sx = ox + 12, sy = oy + TILE * 0.46, sw = TILE - 24, sh = TILE * 0.40;
            ctx.fillStyle = def.frame; ctx.fillRect(sx - 4, sy - 4, sw + 8, sh + 8);
            const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
            g.addColorStop(0, '#fff3d0'); g.addColorStop(0.6, '#f6cf8a'); g.addColorStop(1, '#d99a55');
            ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh);
            // 橱窗内的商品剪影
            ctx.fillStyle = 'rgba(120,60,30,0.30)';
            for (let k = 0; k < 4; k++) ctx.fillRect(sx + 10 + k * sw / 4, sy + sh * (0.45 + r1 * 0.15), sw / 4 - 16, sh * 0.4);
            ctx.fillStyle = def.frame; ctx.fillRect(sx + sw / 2 - 2, sy, 4, sh);
            // 门槛
            ctx.fillStyle = '#6f3a33'; ctx.fillRect(ox, oy + TILE - 9, TILE, 9);
          } else {
            nightWindow(ctx, ox + 14, oy + TILE * 0.46 + 2, TILE - 28, TILE * 0.38, def, true);
            ctx.fillStyle = '#000'; ctx.fillRect(ox + TILE / 2 - 2, oy + TILE * 0.46, 4, TILE * 0.4);
          }
        } else {
          // classic / pier
          const winW = TILE * def.winW, winX = ox + (TILE - winW) / 2;
          const winY = oy + TILE * (1 - 0.30 - def.winH), winH = TILE * def.winH;
          if (!night) {
            ctx.fillStyle = def.wall; ctx.fillRect(ox, oy, TILE, TILE);
            // 壁柱
            const pw = pat === 'pier' ? 16 : 9;
            ctx.fillStyle = def.pier || def.wall; ctx.fillRect(ox, oy, pw, TILE); ctx.fillRect(ox + TILE - pw, oy, pw, TILE);
            if (pat === 'pier') { ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(ox + pw, oy, 3, TILE); ctx.fillRect(ox + TILE - pw - 3, oy, 3, TILE); }
            // 楼板线
            ctx.fillStyle = def.slab; ctx.fillRect(ox, oy + TILE - 11, TILE, 11);
            ctx.fillStyle = 'rgba(0,0,0,0.08)'; ctx.fillRect(ox, oy + TILE - 13, TILE, 2);
            // 窗套
            ctx.fillStyle = def.frame; ctx.fillRect(winX - 4, winY - 4, winW + 8, winH + 8);
            if (pat === 'classic' && def.wall === '#f2dcc6') { ctx.fillStyle = def.roof; ctx.fillRect(winX - 7, winY - 9, winW + 14, 6); } // 行政楼窗楣
            drawGlass(ctx, winX, winY, winW, winH, def, def.cols || 2, 3.5);
            // 窗台
            ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.fillRect(winX - 7, winY + winH + 4, winW + 14, 4);
            ctx.fillStyle = 'rgba(0,0,0,0.10)'; ctx.fillRect(winX - 5, winY + winH + 8, winW + 10, 3);
          } else {
            if (hash(variant, row, col, 5) < (def.lit || 0.55)) {
              nightWindow(ctx, winX + 2, winY + 2, winW - 4, winH - 4, def, hash(variant, row, col, 6) < 0.65);
              ctx.fillStyle = '#000';
              for (let i = 1; i < (def.cols || 2); i++) ctx.fillRect(winX + winW * i / (def.cols || 2) - 1.5, winY, 3, winH);
              ctx.fillRect(winX, winY + winH * 0.34, winW, 2.5);
            }
          }
        }
      }
    }
  }

  const dayTiles = {}, nightTiles = {};
  J.windowMats = [];

  function makeTex(styleKey, variant, night) {
    const def = STYLES[styleKey];
    const tex = J.canvasTexture(SIZE, SIZE, (ctx) => paintTile(ctx, def, variant, night), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, aniso: 8 });
    const rx = 1 / (2 * def.bayW), ry = 1 / (2 * def.floorH);
    tex.repeat.set(rx, ry);
    tex.offset.set(0, 1 - ry);
    return tex;
  }

  J.getWallMaterial = function (styleKey, variant) {
    variant = variant || 0;
    const def = STYLES[styleKey] || STYLES.utility;
    styleKey = STYLES[styleKey] ? styleKey : 'utility';
    if (!dayTiles[styleKey]) dayTiles[styleKey] = makeTex(styleKey, 0, false);
    if (!nightTiles[styleKey]) {
      nightTiles[styleKey] = [];
      for (let v = 0; v < 3; v++) nightTiles[styleKey].push(makeTex(styleKey, v, true));
    }
    const mat = new THREE.MeshLambertMaterial({
      map: dayTiles[styleKey],
      emissiveMap: nightTiles[styleKey][variant % 3],
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0
    });
    mat.userData.style = styleKey;
    J.windowMats.push(mat);
    return mat;
  };

  J.getRoofColor = function (styleKey) { return (STYLES[styleKey] || STYLES.utility).roof; };
  J.getStyle = function (styleKey) { return STYLES[styleKey] || STYLES.utility; };

  J.updateWindowLights = function (st) {
    const k = st.night;
    for (const m of J.windowMats) m.emissiveIntensity = k * 1.05;
  };

})(window.JIT);
