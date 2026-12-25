/**
 * TurbofanIQ Interactive 3D Turbofan Visualization (Three.js)
 * ----------------------------------------------------------------------
 * Illustrative engineering representation with twisted airfoil blades,
 * 6-stage compressor, 14-can combustor, 4-stage turbine, LatheGeometry
 * nacelle cutaway, dual-stream airflow, and hover part inspection.
 * Optimized for Intel Iris Xe integrated graphics.
 */

window.Turbofan3D = {
  init(containerId, labelsLayerId, hoverTipId) {
    const container = document.getElementById(containerId);
    const labelsLayer = document.getElementById(labelsLayerId);
    const hoverTip = hoverTipId ? document.getElementById(hoverTipId) : null;
    if (!container) return null;

    if (typeof THREE === 'undefined' || !this.hasWebGL()) {
      container.innerHTML = `
        <div class="webgl-fallback">
          <h4 style="margin: 0 0 6px; color: var(--text-primary);">3D View Unavailable</h4>
          <p style="margin: 0; max-width: 360px;">WebGL is unavailable in this browser session. Fleet KPIs and charts remain fully functional.</p>
        </div>
      `;
      return null;
    }

    const T = THREE;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 410;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, width / height, 0.1, 200);
    const defaultCamPos = new T.Vector3(6.6, 3.0, 8.8);
    camera.position.copy(defaultCamPos);

    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.5;
    controls.maxDistance = 17;
    controls.target.set(0, 0, 0);

    // Aerospace studio lighting
    scene.add(new T.HemisphereLight(0xbfe3ff, 0x0a1020, 0.85));
    const keyLight = new T.DirectionalLight(0xffffff, 1.0);
    keyLight.position.set(5, 9, 7);
    scene.add(keyLight);

    const rimLight = new T.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-8, 2, -6);
    scene.add(rimLight);

    const engineRoot = new T.Group();
    scene.add(engineRoot);

    const metal = (color, emissive = 0) => new T.MeshStandardMaterial({
      color,
      metalness: 0.72,
      roughness: 0.34,
      emissive,
      side: T.DoubleSide
    });

    const parts = [];
    const spin = [];
    const shells = [];

    function addPart(name, x, spread) {
      const g = new T.Group();
      g.position.x = x;
      g.userData = { name, x, spread };
      engineRoot.add(g);
      parts.push(g);
      return g;
    }

    const alongX = (mesh) => {
      mesh.rotation.z = -Math.PI / 2;
      return mesh;
    };

    // Procedural twisted, tapered airfoil blades
    function createBladedStage(count, inner, outer, chord, color, twist) {
      const g = new T.Group();
      const len = outer - inner;
      const geo = new T.BoxGeometry(chord, len, 0.045, 1, 6, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const k = pos.getY(i) / len + 0.5;
        const angle = twist * (0.45 + k * 0.7);
        const x = pos.getX(i) * (1 - 0.25 * k);
        const z = pos.getZ(i);
        pos.setX(i, x * Math.cos(angle) - z * Math.sin(angle));
        pos.setZ(i, x * Math.sin(angle) + z * Math.cos(angle));
      }
      geo.computeVertexNormals();
      const mat = metal(color);
      for (let i = 0; i < count; i++) {
        const hub = new T.Group();
        const blade = new T.Mesh(geo, mat);
        blade.position.y = (inner + outer) / 2;
        hub.add(blade);
        hub.rotation.x = (i / count) * Math.PI * 2;
        g.add(hub);
      }
      g.add(alongX(new T.Mesh(new T.CylinderGeometry(inner, inner, chord, 28), metal(0x52637d))));
      return g;
    }

    // 1. Fan & Spinner Nose Cone
    const fanGroup = addPart('Fan', -2.6, -1.7);
    const fanRotor = createBladedStage(20, 0.5, 1.8, 0.55, 0xb9c9de, 0.75);
    fanGroup.add(fanRotor);
    spin.push([fanRotor, 1.0]);

    const nose = new T.Mesh(new T.ConeGeometry(0.5, 0.95, 28), metal(0xdbe7f5));
    nose.rotation.z = Math.PI / 2;
    nose.position.x = -0.72;
    fanRotor.add(nose);

    // 2. 6-Stage Compressor
    const compGroup = addPart('Compressor', -1.5, -0.8);
    for (let i = 0; i < 6; i++) {
      const stage = createBladedStage(24 + i * 2, 0.42 + i * 0.015, 1.12 - i * 0.07, 0.16, 0x7fa8d6, 0.6);
      stage.position.x = i * 0.27;
      compGroup.add(stage);
      spin.push([stage, 1.7]);
    }

    // 3. 14-Can Annular Combustor + Core Status Ring
    const combGroup = addPart('Combustor', 0.35, 0);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const can = alongX(new T.Mesh(new T.CylinderGeometry(0.13, 0.17, 0.75, 12), metal(0xb98558, 0x4a1c00)));
      can.position.set(0, Math.cos(a) * 0.66, Math.sin(a) * 0.66);
      combGroup.add(can);
    }
    combGroup.add(alongX(new T.Mesh(new T.CylinderGeometry(0.36, 0.36, 0.9, 24), metal(0x42536d))));
    const coreRing = new T.Mesh(new T.TorusGeometry(0.93, 0.03, 8, 48), new T.MeshBasicMaterial({ color: 0x38bdf8 }));
    coreRing.rotation.y = Math.PI / 2;
    combGroup.add(coreRing);

    // 4. 4-Stage Turbine
    const turbGroup = addPart('Turbine', 1.15, 0.9);
    for (let i = 0; i < 4; i++) {
      const stage = createBladedStage(28, 0.38, 0.72 + i * 0.11, 0.17, 0xd6a06a, -0.7);
      stage.position.x = i * 0.3;
      turbGroup.add(stage);
      spin.push([stage, 1.35]);
    }

    // 5. Exhaust Nozzle & Tail Plug
    const nozGroup = addPart('Exhaust nozzle', 2.75, 1.9);
    nozGroup.add(alongX(new T.Mesh(new T.CylinderGeometry(0.82, 1.1, 1.0, 32, 1, true), metal(0x6d7f99))));
    const plug = new T.Mesh(new T.ConeGeometry(0.42, 1.3, 24), metal(0x8797ae));
    plug.rotation.z = -Math.PI / 2;
    plug.position.x = 0.3;
    nozGroup.add(plug);

    // 6. Central Shaft
    const shaftGroup = addPart('Shaft', 0, 0);
    shaftGroup.add(alongX(new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 5.4, 18), metal(0x93a4bd))));

    // 7. Nacelle & Core Casing (LatheGeometry with Cutaway Toggle)
    const nacGroup = addPart('Nacelle and casing', 0, 0);
    function addShell(profile, color) {
      const makeGeo = (cut) => {
        const g = new T.LatheGeometry(
          profile.map(([x, r]) => new T.Vector2(r, x)),
          48,
          cut ? Math.PI * 0.3 : 0,
          cut ? Math.PI * 1.4 : Math.PI * 2
        );
        g.rotateZ(-Math.PI / 2);
        return g;
      };
      const mesh = new T.Mesh(makeGeo(true), metal(color));
      mesh.userData.geo = [makeGeo(false), makeGeo(true)];
      nacGroup.add(mesh);
      shells.push(mesh);
    }
    addShell([[-3.15, 1.95], [-3.3, 2.08], [-3.05, 2.25], [-1.9, 2.3], [-0.6, 2.08], [0.1, 1.9]], 0x1d4e7a);
    addShell([[-2.1, 1.25], [-1.0, 1.28], [0.3, 1.12], [1.6, 1.05], [2.3, 1.14]], 0x33455f);

    // 8. Dual-Stream Airflow (180 lightweight particles: cool bypass + hot core)
    const N = 180;
    const fp = new Float32Array(N * 3);
    const fc = new Float32Array(N * 3);
    const seeds = Array.from({ length: N }, () => ({
      x: Math.random() * 10 - 5,
      a: Math.random() * Math.PI * 2,
      q: Math.random(),
      by: Math.random() < 0.62
    }));
    const flowGeo = new T.BufferGeometry();
    flowGeo.setAttribute('position', new T.BufferAttribute(fp, 3));
    flowGeo.setAttribute('color', new T.BufferAttribute(fc, 3));
    const flowPoints = new T.Points(
      flowGeo,
      new T.PointsMaterial({ size: 0.06, vertexColors: true, transparent: true, opacity: 0.72, blending: T.AdditiveBlending, depthWrite: false })
    );
    engineRoot.add(flowPoints);

    // Subtle reference grid
    const grid = new T.GridHelper(16, 24, 0x1d4a6e, 0x142a42);
    grid.position.y = -2.65;
    scene.add(grid);

    const state = {
      cutaway: true,
      exploded: false,
      airflow: true,
      labels: false,
      isVisible: true
    };
    let ex = 0;

    // Optional Component Labels Overlay
    const labelSpecs = [
      { name: 'Fan', obj: fanGroup, offset: new T.Vector3(0, 1.9, 0) },
      { name: 'Compressor', obj: compGroup, offset: new T.Vector3(0.6, 1.35, 0) },
      { name: 'Combustor', obj: combGroup, offset: new T.Vector3(0, 1.15, 0) },
      { name: 'Turbine', obj: turbGroup, offset: new T.Vector3(0.3, 1.15, 0) },
      { name: 'Exhaust nozzle', obj: nozGroup, offset: new T.Vector3(0.2, 1.25, 0) },
      { name: 'Shaft', obj: shaftGroup, offset: new T.Vector3(0, -0.5, 0) },
      { name: 'Nacelle & casing', obj: nacGroup, offset: new T.Vector3(-1.4, -2.2, 0) }
    ];

    if (labelsLayer) {
      labelsLayer.innerHTML = labelSpecs
        .map((spec, idx) => `<div class="component-tag" data-label-idx="${idx}">${spec.name}</div>`)
        .join('');
    }
    const labelNodes = labelsLayer ? labelsLayer.querySelectorAll('.component-tag') : [];

    // Raycaster hover inspection
    const raycaster = new T.Raycaster();
    const mouseNdc = new T.Vector2();
    let pointerPos = null;
    let isDragging = false;

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', () => { isDragging = true; });
    dom.addEventListener('pointerup', () => { isDragging = false; });
    dom.addEventListener('pointerleave', () => {
      isDragging = false;
      pointerPos = null;
      if (hoverTip) hoverTip.style.display = 'none';
    });
    dom.addEventListener('pointermove', (e) => {
      const rect = dom.getBoundingClientRect();
      pointerPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      mouseNdc.x = (pointerPos.x / rect.width) * 2 - 1;
      mouseNdc.y = -(pointerPos.y / rect.height) * 2 + 1;
    });

    // Pause when offscreen or tab hidden
    const observer = new IntersectionObserver((entries) => {
      state.isVisible = entries[0].isIntersecting;
    }, { threshold: 0.05 });
    observer.observe(container);
    document.addEventListener('visibilitychange', () => {
      state.isVisible = !document.hidden;
    });

    window.addEventListener('resize', () => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 410;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });

    const clock = new T.Clock();
    const projVec = new T.Vector3();

    function animate() {
      requestAnimationFrame(animate);
      if (!state.isVisible) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const speed = reducedMotion ? 0 : 1;

      spin.forEach(([obj, mult]) => {
        obj.rotation.x += dt * speed * mult * 4.5;
      });

      ex += ((state.exploded ? 1 : 0) - ex) * Math.min(1, dt * 5);
      parts.forEach((g) => {
        g.position.x = g.userData.x + g.userData.spread * ex;
      });
      nacGroup.position.y = ex * 2.0;

      flowPoints.visible = state.airflow;
      if (state.airflow) {
        seeds.forEach((s, i) => {
          s.x += dt * (2 + (s.x > 0.6 ? 1.5 : 0) * 2);
          if (s.x > 5.0) s.x = -5.0;
          const hot = !s.by && s.x > 0.3;
          const rr = s.by
            ? 1.45 + s.q * 0.42
            : (s.x < -2 ? 0.6 + s.q : s.x < 2.2 ? 0.45 + s.q * 0.45 : s.q * 0.75);
          const a = s.a + s.x * 0.5;
          fp.set([s.x, Math.cos(a) * rr, Math.sin(a) * rr], i * 3);
          fc.set(hot ? [1.0, 0.5, 0.2] : [0.25, 0.7, 1.0], i * 3);
        });
        flowGeo.attributes.position.needsUpdate = true;
        flowGeo.attributes.color.needsUpdate = true;
      }

      controls.update();
      renderer.render(scene, camera);

      // Hover tooltip
      if (hoverTip && pointerPos && !isDragging) {
        raycaster.setFromCamera(mouseNdc, camera);
        const hits = raycaster.intersectObjects(parts, true);
        let target = hits[0] && hits[0].object;
        while (target && !target.userData.name) target = target.parent;
        if (target && target.userData.name) {
          hoverTip.textContent = target.userData.name;
          hoverTip.style.display = 'block';
          hoverTip.style.left = `${Math.min(pointerPos.x + 14, container.clientWidth - 160)}px`;
          hoverTip.style.top = `${pointerPos.y + 14}px`;
        } else {
          hoverTip.style.display = 'none';
        }
      }

      // Projected 2D labels
      if (state.labels && labelsLayer && !labelsLayer.hidden) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        labelSpecs.forEach((spec, idx) => {
          const el = labelNodes[idx];
          if (!el) return;
          spec.obj.getWorldPosition(projVec).add(spec.offset);
          projVec.project(camera);
          el.style.left = `${(projVec.x * 0.5 + 0.5) * w}px`;
          el.style.top = `${(-projVec.y * 0.5 + 0.5) * h}px`;
          el.style.display = projVec.z > 1 ? 'none' : 'block';
        });
      }
    }
    animate();

    return {
      zoomIn() {
        camera.position.multiplyScalar(0.86);
        controls.update();
      },
      zoomOut() {
        camera.position.multiplyScalar(1.15);
        controls.update();
      },
      resetCamera() {
        camera.position.copy(defaultCamPos);
        controls.target.set(0, 0, 0);
        controls.update();
      },
      toggleCutaway() {
        state.cutaway = !state.cutaway;
        shells.forEach((m) => { m.geometry = m.userData.geo[state.cutaway ? 1 : 0]; });
        return state.cutaway;
      },
      toggleExploded() {
        state.exploded = !state.exploded;
        return state.exploded;
      },
      toggleAirflow() {
        state.airflow = !state.airflow;
        return state.airflow;
      },
      toggleLabels() {
        state.labels = !state.labels;
        if (labelsLayer) labelsLayer.hidden = !state.labels;
        return state.labels;
      }
    };
  },

  hasWebGL() {
    try {
      const canvas = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
    } catch (e) {
      return false;
    }
  }
};
