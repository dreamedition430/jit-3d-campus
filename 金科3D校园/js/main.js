/* 启动与主循环 */
(function (J) {
  'use strict';
  let clock, elapsed = 0, autoHours = 10.5, fpsAcc = 0, fpsN = 0;

  J.init = function () {
    J.nightEmissive = []; J.beacons = []; J.lampGlowList = []; J.pickables = [];
    J.initStage();               // 渲染器 / 场景 / 天空 / 光照
    J.buildGround();             // 草地 / 水系 / 道路 / 步道 / 广场 / 桥
    J.buildSports();             // 运动场地
    J.buildBuildings();          // 建筑、标识、标签
    J.buildProps();              // 树木、路灯、校门装饰、望山亭、喷泉、小鸭、周边城市与方山
    J.buildGates();              // 四座校门
    J.initControls();            // 相机控制、漫游、导览、小地图
    J.initUI();                  // 界面
    J.onTimeChange(st => { J.updateBuildingLights(st); J.updatePropsNight(st); });
    J.setTime(10.5);
    J.updateClockText(10.5);
    J.state.time = 10.5;

    clock = new THREE.Clock();
    J.renderer.setAnimationLoop(loop);
    // 隐藏加载页
    requestAnimationFrame(() => {
      const ld = document.getElementById('loader');
      ld.classList.add('done');
      setTimeout(() => { if (ld && ld.parentNode) ld.parentNode.removeChild(ld); }, 900);
    });
    console.log('[JIT 3D Campus] trees=' + J._treeCount + ' pickup=' + (J.pickables || []).length + ' pois=' + (J.poiList || []).length);
  };

  function loop() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    // 自动昼夜
    if (J.timeAuto && J.timeAuto.on) {
      autoHours += dt * 0.24;
      if (autoHours >= 24) autoHours -= 24;
      J.applyAutoClock(autoHours);
      J.updateClockText(autoHours);
    }
    J.animateSky(dt);
    J.animateWater(dt, elapsed);
    J.animateProps(dt, elapsed);
    J.updateControls(dt, elapsed);
    J.updateTourBar();
    J.renderer.render(J.scene, J.camera);
  }

  // 同步自动时钟的起点
  window.addEventListener('load', () => {
    setTimeout(() => {
      try {
        J.init();
        J.timeAuto.on = false;
        const origSetTime = J.setTime;
        // 用户手动切换时间时，同步自动昼夜的起点
        const seg = document.getElementById('timeSeg');
        if (seg) seg.addEventListener('click', () => { autoHours = J.timeState.hours; }, true);
      } catch (err) {
        console.error(err);
        const ld = document.getElementById('loader');
        if (ld) {
          ld.innerHTML = '<div class="ld-badge">金科</div><div class="ld-title">初始化失败</div><div class="ld-sub" style="max-width:70vw;text-align:center;white-space:pre-wrap">' + (err && err.message ? err.message : err) + '</div>';
        }
      }
    }, 60);
  });

})(window.JIT);
