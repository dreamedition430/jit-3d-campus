/* 渲染器、相机、天空、日月星辰与昼夜光照 */
(function (J) {
  'use strict';
  const PI = Math.PI;
  const DEG = PI / 180;

  J.timeListeners = [];
  J.onTimeChange = fn => J.timeListeners.push(fn);

  J.initStage = function () {
    const canvas = document.getElementById('gl');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // 场景静态：仅在时间变化时重算阴影，节省每帧阴影通道
    renderer.setClearColor(0xbfe3ff, 1);
    J.renderer = renderer;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xcfe6f5, 700, 3200);
    J.scene = scene;

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.5, 6500);
    camera.position.set(420, 330, 590);
    J.camera = camera;

    // 光照
    const hemi = new THREE.HemisphereLight(0xdcefff, 0x7d8f6b, 0.72);
    scene.add(hemi);
    J.hemi = hemi;

    const sun = new THREE.DirectionalLight(0xfff3dc, 1.25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -760; sc.right = 760; sc.top = 800; sc.bottom = -800; sc.near = 50; sc.far = 1900;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.9;
    sun.target.position.set(0, 0, -60);
    scene.add(sun.target);
    scene.add(sun);
    J.sun = sun;

    // 天空穹顶
    const skyGeo = new THREE.SphereGeometry(4200, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x4a95e6) },
        horizonColor: { value: new THREE.Color(0xd6efff) },
        bottomColor: { value: new THREE.Color(0xb8d8ea) },
        offset: { value: 140 }, exponent: { value: 0.72 }
      },
      vertexShader: 'varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; uniform float offset; uniform float exponent; varying vec3 vPos;',
        'void main(){ float h = normalize(vPos + vec3(0.0, offset, 0.0)).y;',
        ' vec3 c = h > 0.0 ? mix(horizonColor, topColor, pow(h, exponent)) : mix(horizonColor, bottomColor, smoothstep(0.0, -0.25, h));',
        ' gl_FragColor = vec4(c, 1.0); }'
      ].join('\n')
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.renderOrder = -20; sky.frustumCulled = false;
    scene.add(sky);
    J.skyDome = sky;

    // 太阳
    const sunGroup = new THREE.Group();
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(70, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1b8, fog: false, toneMapped: false }));
    sunGroup.add(sunCore);
    const glowTex = J.canvasTexture(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,244,200,1)'); g.addColorStop(0.25, 'rgba(255,220,140,0.65)'); g.addColorStop(0.55, 'rgba(255,180,90,0.22)'); g.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.95 }));
    sunGlow.scale.set(620, 620, 1);
    sunGroup.add(sunGlow);
    sunGroup.renderOrder = -10;
    scene.add(sunGroup);
    J.sunGroup = sunGroup; J.sunGlow = sunGlow; J.sunCore = sunCore; J.glowTex = glowTex;

    // 月亮
    const moonGroup = new THREE.Group();
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xf2f5ff, fog: false, toneMapped: false });
    const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(42, 1), moonMat);
    moonGroup.add(moon);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x9dbdff, transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.55 }));
    halo.scale.set(430, 430, 1);
    moonGroup.add(halo);
    scene.add(moonGroup);
    J.moonGroup = moonGroup;

    // 星空
    const starGeo = new THREE.BufferGeometry();
    const starPos = [], starRnd = [];
    const rnd = J.rng(77);
    for (let i = 0; i < 900; i++) {
      const az = rnd() * PI * 2, el = Math.asin(0.08 + rnd() * 0.92);
      const r = 3900;
      starPos.push(Math.cos(az) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(az) * Math.cos(el) * r);
      starRnd.push(rnd());
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starTex = J.canvasTexture(32, 32, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ map: starTex, size: 9, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    stars.frustumCulled = false;
    scene.add(stars);
    J.stars = stars;

    // 云朵
    const clouds = new THREE.Group();
    const cloudMat = J.flatMat({ color: 0xffffff, flatShading: true, fog: false, emissive: 0x9aa6b8, emissiveIntensity: 0.5, shininess: 0, specular: 0x000000 });
    J.cloudMat = cloudMat;
    const cr = J.rng(2024);
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Group();
      const n = 4 + Math.floor(cr() * 4);
      for (let k = 0; k < n; k++) {
        const r = 15 + cr() * 19;
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), cloudMat);
        m.position.set((k - n / 2) * 24 + cr() * 12, cr() * 10 - 3, cr() * 22 - 11);
        m.scale.set(1.3, 0.55 + cr() * 0.16, 1);
        g.add(m);
      }
      const ang = cr() * PI * 2, rad = 650 + cr() * 1650;
      g.position.set(Math.cos(ang) * rad, 215 + cr() * 150, Math.sin(ang) * rad);
      g.userData = { speed: 1.6 + cr() * 2.4 };
      g.scale.setScalar(0.8 + cr() * 0.75);
      clouds.add(g);
    }
    scene.add(clouds);
    J.clouds = clouds;

    window.addEventListener('resize', () => {
      const w = window.innerWidth, h = window.innerHeight;
      camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (J.onResize) J.onResize();
    });
  };

  // 根据时刻计算太阳方向、昼夜系数与配色
  const cTmp = new THREE.Color();
  function lerpCol(out, a, b, t) { out.copy(a).lerp(b, t); return out; }
  const PAL = {
    dayTop: new THREE.Color(0x3f8ee6), dayHor: new THREE.Color(0xcdeaff), dayBot: new THREE.Color(0xb5d6e8),
    goldTop: new THREE.Color(0x4d6cb8), goldHor: new THREE.Color(0xffc27a), goldBot: new THREE.Color(0xd9b08c),
    nightTop: new THREE.Color(0x060d1e), nightHor: new THREE.Color(0x172a4d), nightBot: new THREE.Color(0x0d1a30),
    fogDay: new THREE.Color(0xcfe7f6), fogGold: new THREE.Color(0xf3cfa6), fogNight: new THREE.Color(0x13223c),
    hemiSkyDay: new THREE.Color(0xdcefff), hemiGndDay: new THREE.Color(0x84946f),
    hemiSkyGold: new THREE.Color(0xffd9b0), hemiGndGold: new THREE.Color(0x76695c),
    hemiSkyNight: new THREE.Color(0x3b4f7d), hemiGndNight: new THREE.Color(0x1b2333),
    sunDay: new THREE.Color(0xfff4de), sunGold: new THREE.Color(0xffa45e),
    cloudDay: new THREE.Color(0xffffff), cloudGold: new THREE.Color(0xffd2b0), cloudNight: new THREE.Color(0x2b3b5c)
  };

  J.timeState = { hours: 10.5, night: 0, gold: 0, day: 1, elev: 60 };

  J.setTime = function (hours) {
    const t = ((hours % 24) + 24) % 24;
    J.timeState.hours = t;
    // 太阳轨迹：6:00 东方升起，12:15 正南最高，18:30 西方落下
    const sunrise = 6.0, sunset = 18.5;
    const dayT = (t - sunrise) / (sunset - sunrise);
    let sunDir;
    if (dayT >= 0 && dayT <= 1) {
      const el = Math.sin(dayT * PI) * 62 * DEG;
      const az = dayT * PI; // 0=东, PI/2=南, PI=西
      sunDir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    } else {
      // 夜晚：太阳在地平线下
      const nt = ((t - sunset + 24) % 24) / (24 - (sunset - sunrise));
      const el = -Math.sin(Math.min(1, Math.max(0, nt)) * PI) * 45 * DEG;
      const az = PI + nt * PI;
      sunDir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    }
    const elevDeg = Math.asin(J.clamp(sunDir.y, -1, 1)) / DEG;
    const dayF = J.smoothstep(-3, 9, elevDeg);
    const nightF = 1 - J.smoothstep(-6, 3, elevDeg);
    // 黄金时刻：太阳高度 3°~30° 之间最强
    const goldF = J.clamp(1 - Math.abs(elevDeg - 11) / 20, 0, 1) * J.smoothstep(-6, 2, elevDeg);
    J.timeState.day = dayF; J.timeState.night = nightF; J.timeState.gold = goldF; J.timeState.elev = elevDeg;

    const top = new THREE.Color(), hor = new THREE.Color(), bot = new THREE.Color();
    // 白天先与黄金时刻混合
    lerpCol(top, PAL.dayTop, PAL.goldTop, goldF * 0.92);
    lerpCol(hor, PAL.dayHor, PAL.goldHor, goldF * 0.95);
    lerpCol(bot, PAL.dayBot, PAL.goldBot, goldF * 0.9);
    // 再与夜晚混合
    lerpCol(top, top, PAL.nightTop, nightF);
    lerpCol(hor, hor, PAL.nightHor, nightF);
    lerpCol(bot, bot, PAL.nightBot, nightF);
    const u = J.skyDome.material.uniforms;
    u.topColor.value.copy(top); u.horizonColor.value.copy(hor); u.bottomColor.value.copy(bot);

    const fog = new THREE.Color();
    lerpCol(fog, PAL.fogDay, PAL.fogGold, goldF * 0.9);
    lerpCol(fog, fog, PAL.fogNight, nightF);
    J.scene.fog.color.copy(fog);
    J.renderer.setClearColor(fog, 1);

    // 主光：白天/黄昏为太阳，夜晚切换成月光
    const sun = J.sun;
    const moonDir = new THREE.Vector3(0.42, 0.62, -0.36).normalize();
    const useSun = elevDeg > -6;
    const lightDir = useSun ? sunDir.clone() : moonDir.clone();
    if (lightDir.y < 0.08) lightDir.y = 0.08;
    lightDir.normalize();
    sun.position.copy(sun.target.position).addScaledVector(lightDir, 900);
    if (nightF > 0.6) {
      sun.color.set(0xa9c2ff);
      sun.intensity = 0.34;
    } else {
      lerpCol(sun.color, PAL.sunDay, PAL.sunGold, goldF * 0.95);
      // 若逼近黄昏/清晨，光照渐弱
      const low = J.smoothstep(2, 22, elevDeg);
      sun.intensity = (0.28 + 0.66 * low) * (1 - nightF * 0.72);
    }
    // 半球光
    const hs = new THREE.Color(), hg = new THREE.Color();
    lerpCol(hs, PAL.hemiSkyDay, PAL.hemiSkyGold, goldF * 0.85);
    lerpCol(hg, PAL.hemiGndDay, PAL.hemiGndGold, goldF * 0.85);
    lerpCol(hs, hs, PAL.hemiSkyNight, nightF);
    lerpCol(hg, hg, PAL.hemiGndNight, nightF);
    J.hemi.color.copy(hs); J.hemi.groundColor.copy(hg);
    J.hemi.intensity = J.lerp(0.55, 0.42, nightF) + goldF * 0.03;

    // 日月位置与可见性
    J.sunGroup.position.copy(sunDir).multiplyScalar(3400);
    J.sunGroup.visible = elevDeg > -8;
    lerpCol(J.sunCore.material.color, new THREE.Color(0xfff3c4), new THREE.Color(0xffb066), goldF * 0.9);
    J.sunGlow.material.opacity = 0.9 - nightF * 0.5;
    J.sunGlow.scale.setScalar(J.lerp(560, 900, goldF * (1 - nightF)));
    J.moonGroup.position.copy(moonDir).multiplyScalar(3300);
    J.moonGroup.visible = nightF > 0.05;
    J.moonGroup.children[1].material.opacity = 0.55 * nightF;

    J.stars.material.opacity = Math.pow(nightF, 1.3) * 0.95;
    // 云
    lerpCol(J.cloudMat.color, PAL.cloudDay, PAL.cloudGold, goldF * 0.85);
    J.cloudMat.color.lerp(PAL.cloudNight, nightF);
    // 远处雾
    J.scene.fog.near = J.lerp(650, 500, nightF);
    J.scene.fog.far = J.lerp(3300, 2600, nightF);

    for (const fn of J.timeListeners) fn(J.timeState);
    J.renderer.shadowMap.needsUpdate = true;
  };

  J.animateSky = function (dt) {
    if (J.clouds) {
      for (const c of J.clouds.children) {
        c.position.x += c.userData.speed * dt;
        if (c.position.x > 2100) c.position.x = -2100;
      }
    }
  };

})(window.JIT);
