/**
 * Precision CAD-style Real-Time 3D Scroll-Morphing Canvas
 * Subtle, technical 3D wireframe & shaded polyhedron that orbits and morphs
 * smoothly with page scroll and pointer movement.
 */
(function () {
  const canvas = document.getElementById('scene-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Base geodesic icosahedron
  const phi = (1 + Math.sqrt(5)) / 2;
  const baseVerts = [
    [-1,  phi, 0], [ 1,  phi, 0], [-1, -phi, 0], [ 1, -phi, 0],
    [ 0, -1,  phi], [ 0,  1,  phi], [ 0, -1, -phi], [ 0,  1, -phi],
    [ phi, 0, -1], [ phi, 0,  1], [-phi, 0, -1], [-phi, 0,  1]
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return { x: x / l, y: y / l, z: z / l };
  });

  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
  ];

  // 4 architectural 3D morph stages tied to scroll progress
  const shapes = [
    baseVerts.map((v) => ({ x: v.x, y: v.y, z: v.z })),
    baseVerts.map((v, i) => ({
      x: v.x * 0.82,
      y: v.y * 1.32,
      z: v.z * 0.82 + Math.sin(i) * 0.1
    })),
    baseVerts.map((v, i) => {
      const m = i % 2 === 0 ? 1.24 : 0.78;
      return { x: v.x * m, y: v.y * m, z: v.z * m };
    }),
    baseVerts.map((v) => ({ x: v.x * 1.18, y: v.y * 0.88, z: v.z * 1.12 }))
  ];

  // Precision CAD orbital ring
  const ringSegments = 64;
  const ringPts = Array.from({ length: ringSegments }, (_, i) => {
    const a = (i / ringSegments) * Math.PI * 2;
    return { x: Math.cos(a) * 1.52, y: Math.sin(a) * 0.25, z: Math.sin(a) * 1.52 };
  });

  // Coordinate axis crosshairs inside the 3D volume
  const axes = [
    [{ x: -1.75, y: 0, z: 0 }, { x: 1.75, y: 0, z: 0 }],
    [{ x: 0, y: -1.75, z: 0 }, { x: 0, y: 1.75, z: 0 }],
    [{ x: 0, y: 0, z: -1.75 }, { x: 0, y: 0, z: 1.75 }]
  ];

  let targetScroll = 0;
  let currentScroll = 0;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;

  function onScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScroll = Math.min(1, Math.max(0, window.scrollY / max));
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  window.addEventListener('pointermove', (e) => {
    pointerX = (e.clientX / width - 0.5) * 2;
    pointerY = (e.clientY / height - 0.5) * 2;
  }, { passive: true });

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rotate(p, rx, ry, rz) {
    const y1 = p.y * Math.cos(rx) - p.z * Math.sin(rx);
    const z1 = p.y * Math.sin(rx) + p.z * Math.cos(rx);
    const x2 = p.x * Math.cos(ry) + z1 * Math.sin(ry);
    const z2 = -p.x * Math.sin(ry) + z1 * Math.cos(ry);
    const x3 = x2 * Math.cos(rz) - y1 * Math.sin(rz);
    const y3 = x2 * Math.sin(rz) + y1 * Math.cos(rz);
    return { x: x3, y: y3, z: z2 };
  }

  function project(p, cx, cy, scale, fov) {
    const persp = fov / Math.max(0.6, p.z + 4.5);
    return { x: cx + p.x * scale * persp, y: cy + p.y * scale * persp, z: p.z };
  }

  const light = { x: -0.45, y: -0.65, z: 0.62 };
  const lLen = Math.hypot(light.x, light.y, light.z);
  light.x /= lLen; light.y /= lLen; light.z /= lLen;

  let time = 0;

  function draw() {
    if (!prefersReducedMotion) time += 0.0055;
    currentScroll = lerp(currentScroll, targetScroll, 0.07);
    smoothPX = lerp(smoothPX, pointerX, 0.055);
    smoothPY = lerp(smoothPY, pointerY, 0.055);

    ctx.clearRect(0, 0, width, height);

    const isMobile = width < 960;
    const minDim = Math.min(width, height);

    const stage = currentScroll * 3;
    const iA = Math.min(shapes.length - 1, Math.floor(stage));
    const iB = Math.min(shapes.length - 1, iA + 1);
    const t = stage - iA;

    // Frame on the right in hero, then glide subtly behind content margins
    const cx = isMobile
      ? width * 0.5
      : currentScroll < 0.5
        ? lerp(width * 0.76, width * 0.85, currentScroll * 2)
        : lerp(width * 0.85, width * 0.14, (currentScroll - 0.5) * 2);

    const cy = isMobile
      ? lerp(height * 0.3, height * 0.55, currentScroll)
      : height * (0.44 + Math.sin(currentScroll * Math.PI) * 0.06);

    const scale = (isMobile ? minDim * 0.25 : minDim * 0.31) * (1 - currentScroll * 0.14);
    const fov = 3.9;

    const rx = time * 0.4 + currentScroll * Math.PI * 1.5 + smoothPY * 0.3;
    const ry = time * 0.65 + currentScroll * Math.PI * 2.1 + smoothPX * 0.4;
    const rz = Math.sin(time * 0.4) * 0.15 + currentScroll * 0.45;

    // Keep text super legible by softening alpha while scrolling through body sections
    const alpha = isMobile ? 0.38 : lerp(0.9, 0.45, Math.min(1, currentScroll * 2.2));

    // 1. Subtle 3D CAD axes
    ctx.save();
    ctx.strokeStyle = `rgba(15, 20, 25, ${(0.08 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1;
    for (const [a, b] of axes) {
      const pa = project(rotate(a, rx, ry, rz), cx, cy, scale, fov);
      const pb = project(rotate(b, rx, ry, rz), cx, cy, scale, fov);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }

    // 2. Orbital precision ring
    ctx.beginPath();
    for (let i = 0; i <= ringSegments; i++) {
      const pt = ringPts[i % ringSegments];
      const rp = rotate(pt, rx * 0.55 + 0.6, -ry * 0.45, rz * 0.3);
      const p = project(rp, cx, cy, scale, fov);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = `rgba(30, 58, 138, ${(0.22 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // 3. Morph & rotate vertices
    const morphed = shapes[iA].map((va, idx) => {
      const vb = shapes[iB][idx];
      return rotate(
        { x: lerp(va.x, vb.x, t), y: lerp(va.y, vb.y, t), z: lerp(va.z, vb.z, t) },
        rx, ry, rz
      );
    });

    const proj = morphed.map((v) => project(v, cx, cy, scale, fov));

    // 4. Depth-sort & shade facets
    const sorted = faces
      .map((f) => {
        const v0 = morphed[f[0]], v1 = morphed[f[1]], v2 = morphed[f[2]];
        const avgZ = (v0.z + v1.z + v2.z) / 3;
        const ux = v1.x - v0.x, uy = v1.y - v0.y, uz = v1.z - v0.z;
        const vx = v2.x - v0.x, vy = v2.y - v0.y, vz = v2.z - v0.z;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        const diff = Math.max(0, nx * light.x + ny * light.y + nz * light.z);
        return { f, avgZ, diff, facing: nz };
      })
      .sort((a, b) => a.avgZ - b.avgZ);

    ctx.save();
    for (const item of sorted) {
      const p0 = proj[item.f[0]], p1 = proj[item.f[1]], p2 = proj[item.f[2]];
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.closePath();

      const shade = item.diff;
      const r = Math.round(lerp(222, 255, shade));
      const g = Math.round(lerp(229, 255, shade));
      const b = Math.round(lerp(240, 255, shade));
      const fAlpha = (item.facing > -0.1 ? 0.56 : 0.18) * alpha;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${fAlpha.toFixed(3)})`;
      ctx.fill();

      const eAlpha = (item.facing > -0.1 ? 0.48 : 0.14) * alpha;
      ctx.strokeStyle = `rgba(30, 58, 138, ${eAlpha.toFixed(3)})`;
      ctx.lineWidth = item.facing > 0 ? 1.05 : 0.65;
      ctx.stroke();
    }

    // Crisp vertex nodes
    for (let i = 0; i < proj.length; i++) {
      if (morphed[i].z > -0.15) {
        ctx.beginPath();
        ctx.arc(proj[i].x, proj[i].y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(15, 20, 25, ${(0.55 * alpha).toFixed(3)})`;
        ctx.fill();
      }
    }
    ctx.restore();

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
