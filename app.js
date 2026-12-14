(function () {
  "use strict";

  const E = window.BilliardEngine;
  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const TAU = Math.PI * 2;

  const SHAPES = {
    penrose: {
      label: "Пенроуз",
      make: () => E.makePenrose(1),
      walls: () => E.penroseWalls(),
      source: { x: 0, y: 0 },
      note: "Комната Пенроуза: источник в центре освещает почти всё, в карманах остаётся устойчивая тень.",
    },
    tokarsky: {
      label: "Токарский",
      make: () => E.makeTokarsky(),
      walls: null,
      source: { x: 20, y: 20 },
      darkPoint: { x: 60, y: 20 },
      note: "26 стен. При источнике в (20; 20) точка (60; 20) не освещается ни одним лучом — это точечная тень Токарского.",
    },
    ushape: {
      label: "П-комната",
      make: () => E.makeUshapedRoom(),
      walls: null,
      source: { x: -32, y: 0 },
      note: "П-образная комната: форма сложная, но при достаточном числе отражений покрытие полное.",
    },
    ellipse: {
      label: "Эллипс",
      make: () => E.makeEllipse(50, 35, 240),
      walls: null,
      source: { x: 35.7, y: 0 },
      note: "Эллипс: отражённые лучи образуют каустику, но тени не создают — покрытие полное.",
    },
    koch: {
      label: "Снежинка Коха",
      make: () => E.makeKochSnowflake(4, 68),
      walls: null,
      source: { x: 5, y: 4 },
      note: "Фрактальный многоугольник: острые зубцы и глубокие карманы.",
    },
    spiral: {
      label: "Спираль",
      make: () => E.makeSpiralRoom(2.2, 12, 11, 13),
      walls: null,
      source: { x: 10, y: 0 },
      note: "Большая спиральная комната: длинный коридор с многократными отражениями.",
    },
    comb: {
      label: "Гребёнка",
      make: () => E.makeCombRoom(),
      walls: null,
      source: { x: 0, y: 30 },
      note: "Широкая комната с глубокими зубцами и узкими карманами.",
    },
    ring: {
      label: "Кольцо",
      make: () => E.makeRingRoom(),
      walls: null,
      source: { x: 0, y: 55 },
      note: "Кольцевой коридор с разрезом; лучи идут по кольцу.",
    },
    circles: {
      label: "Круги",
      make: () => E.makeRectangle(200, 160),
      walls: null,
      source: { x: 0, y: 0 },
      obstacles: [
        { x: -55, y: -35, r: 25 }, { x: 0, y: -52, r: 27 }, { x: 55, y: -35, r: 25 },
        { x: -55, y: 35, r: 25 }, { x: 0, y: 52, r: 27 }, { x: 55, y: 35, r: 25 },
        { x: -28, y: 2, r: 7 }, { x: 28, y: 2, r: 7 }, { x: -28, y: 72, r: 6 }, { x: 28, y: 72, r: 6 },
      ],
      note: "Комната, заполненная кругами разных размеров; между ними остаются промежутки.",
    },
    circular: {
      label: "Круговая комната",
      make: () => E.makeCircle(72, 240),
      walls: null,
      source: { x: 0, y: 0 },
      obstacles: [{ x: 0, y: 42, r: 7 }, { x: 0, y: -42, r: 7 }],
      note: "Круглая комната с двумя малыми зеркальными кругами: каустика-бабочка.",
    },
    custom: {
      label: "Своя фигура",
      make: null,
      walls: null,
      source: { x: 0, y: 0 },
      note: "Пользовательский контур: нарисуйте его кликами, замкните Enter, отмените точку Ctrl+Z.",
    },
  };

  const state = {
    shape: "penrose",
    room: null,
    walls: null,
    grid: null,
    source: { x: 0, y: 0 },
    darkPoint: null,
    obstacle: null,
    obstacles: [],
    last: null,
    rays: 8,
    depth: 15,
    speed: 1,
    dragging: false,
    dragRaf: 0,
    traceTimer: 0,
    traceMs: 0,
    hoverRay: null,
    preview: null,
    drawing: false,
    drawPoints: [],
    drawScreenPoints: [],
    drawHover: null,
    previousShape: "penrose",
    focus: {
      active: false,
      angle: 0,
      path: [],
      hits: [],
      front: 0,
      current: 0,
      phase: "idle",
      paused: false,
      raf: 0,
      timer: 0,
      duration: 2200,
      rayIndex: -1,
    },
    beam: { front: null, running: false, paused: false, raf: 0, maxLen: 0, progress: 0, lastTime: 0, base: 0 },
    reflectionX: null,
  };

  const hero = {
    room: null,
    result: null,
      source: { x: -45, y: -6 },
    beam: { front: null, running: false, raf: 0, maxLen: 0 },
  };

  const penrose = {
    room: null,
    result: null,
      source: { x: -45, y: 6 },
    beam: { front: null, running: false, raf: 0, maxLen: 0 },
  };



  const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touchMode = () => window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  function fitCanvas(canvas) {
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const w = Math.max(1, canvas.clientWidth || canvas.parentElement.clientWidth || 1);
    const h = Math.max(1, canvas.clientHeight || canvas.parentElement.clientHeight || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function viewFor(room, w, h, offsetX, zoom) {
    const bounds = E.boundsOf(room);
    const pad = Math.min(w, h) * 0.075;
    const scale = Math.min((w - 2 * pad) / bounds.width, (h - 2 * pad) / bounds.height) * (zoom || 1);
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    return {
      scale,
      ox: w / 2 - cx * scale + (offsetX || 0),
      oy: h / 2 + cy * scale,
      toScreen: (point) => [w / 2 - cx * scale + (offsetX || 0) + point[0] * scale, h / 2 + cy * scale - point[1] * scale],
    };
  }

  function tracePath(ctx, points, view) {
    points.forEach((point, index) => {
      const [x, y] = view.toScreen(point);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
  }

  function prepareDisplay(result, count) {
    const step = Math.max(1, Math.ceil(result.paths.length / (count || 140)));
    let maxLen = 0;
    const display = [];
    result.paths.forEach((path, sourceIndex) => {
      if (sourceIndex % step !== 0) return;
      const segs = [];
      let total = 0;
      for (let i = 0; i < path.length - 1; i += 1) {
        const a = path[i];
        const b = path[i + 1];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length < 1e-9) continue;
        segs.push({ a, b, d0: total, d1: total + length });
        total += length;
      }
      if (total > maxLen) maxLen = total;
      const first = segs[0];
      display.push({
        segs,
        total,
        index: sourceIndex,
        angle: first
          ? Math.atan2(first.b[1] - first.a[1], first.b[0] - first.a[0])
          : TAU * sourceIndex / result.paths.length,
      });
    });
    result.display = display;
    result.maxLen = maxLen;
  }

  function drawSource(ctx, x, y, radius) {
    const r = radius || 9;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 5);
    glow.addColorStop(0, "rgba(255, 251, 225, 0.98)");
    glow.addColorStop(0.14, "rgba(255, 228, 145, 0.65)");
    glow.addColorStop(0.5, "rgba(255, 196, 90, 0.12)");
    glow.addColorStop(1, "rgba(255, 196, 90, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 5, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#fff9dc";
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, r * 0.48), 0, TAU);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 212, 92, 0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  }

  function drawDarkPoint(ctx, view, point) {
    const [x, y] = view.toScreen([point.x, point.y]);
    ctx.save();
    ctx.strokeStyle = "rgba(235, 235, 235, 0.9)";
    ctx.fillStyle = "rgba(235, 235, 235, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, TAU);
    ctx.fillStyle = "#d9e9ff";
    ctx.fill();
    ctx.strokeStyle = "rgba(235, 235, 235, 0.4)";
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, TAU);
    ctx.stroke();
    ctx.restore();
    drawPill(ctx, "тёмная точка", x + 82, y - 26, "rgba(235, 235, 235, 0.95)");
  }

  function drawBeam(ctx, view, display, front, options) {
    if (!display || !display.length) return;
    const heads = [];
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = options.rayColor || "rgba(255, 236, 175, 0.16)";
    ctx.lineWidth = options.rayWidth || 0.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const path of display) {
      for (const seg of path.segs) {
        if (front !== null && seg.d0 > front) break;
        const a = view.toScreen(seg.a);
        let b;
        if (front !== null && front < seg.d1) {
          const t = (front - seg.d0) / (seg.d1 - seg.d0);
          b = view.toScreen([
            seg.a[0] + (seg.b[0] - seg.a[0]) * t,
            seg.a[1] + (seg.b[1] - seg.a[1]) * t,
          ]);
          heads.push(b);
        } else {
          b = view.toScreen(seg.b);
        }
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
    }
    ctx.stroke();

    if (options.glow !== false) {
      ctx.strokeStyle = options.glowColor || "rgba(255, 250, 225, 0.08)";
      ctx.lineWidth = (options.rayWidth || 0.9) * 3.2;
      ctx.stroke();
    }

    if (heads.length && options.heads !== false) {
      const stride = Math.max(1, Math.round(heads.length / 55));
      for (let i = 0; i < heads.length; i += stride) {
        const [x, y] = heads[i];
        const glow = ctx.createRadialGradient(x, y, 0, x, y, 5);
        glow.addColorStop(0, "rgba(255, 250, 224, 0.95)");
        glow.addColorStop(0.35, "rgba(255, 226, 140, 0.45)");
        glow.addColorStop(1, "rgba(255, 226, 140, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawScene(canvas, room, source, result, options) {
    options = options || {};
    const { ctx, w, h } = fitCanvas(canvas);
    const view = viewFor(room, w, h, options.offsetX || 0, options.zoom || 1);
    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    tracePath(ctx, room, view);
    ctx.closePath();
    ctx.fillStyle = options.fill || "#0a0a0e";
    ctx.fill();

    if (options.coverageGlow) {
      ctx.save();
      ctx.beginPath();
      tracePath(ctx, room, view);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = "rgba(255, 212, 92, 0.045)";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.save();
    ctx.clip();
    const inner = ctx.createRadialGradient(w * 0.5, h * 0.55, 10, w * 0.5, h * 0.55, Math.max(w, h) * 0.65);
    inner.addColorStop(0, "rgba(255, 255, 255, 0.025)");
    inner.addColorStop(1, "rgba(0, 0, 0, 0.18)");
    ctx.fillStyle = inner;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const obstacleList = options.obstacles && options.obstacles.length
      ? options.obstacles
      : (options.obstacle ? [options.obstacle] : []);
    for (const obstacle of obstacleList) {
      const center = view.toScreen([obstacle.x, obstacle.y]);
      const radius = obstacle.r * view.scale;
      ctx.save();
      ctx.fillStyle = "#050507";
      ctx.beginPath();
      ctx.arc(center[0], center[1], radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(240, 240, 235, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    if (options.rays && result && result.display) {
      drawBeam(ctx, view, result.display, options.rayFront === undefined ? null : options.rayFront, options);
    }

    ctx.save();
    ctx.beginPath();
    tracePath(ctx, room, view);
    ctx.closePath();
    ctx.strokeStyle = "rgba(242, 240, 232, 0.9)";
    ctx.lineWidth = 1.2;
    ctx.shadowColor = "rgba(255, 212, 92, 0.38)";
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();

    if (source) {
      const [sx, sy] = view.toScreen([source.x, source.y]);
      drawSource(ctx, sx, sy, options.sourceRadius || 9);
    }


    if (options.labels && result) {
      drawSceneLabels(ctx, view, result, source);
    }
    return view;
  }

  function drawPill(ctx, text, x, y, color) {
    ctx.save();
    ctx.font = "13px 'Segoe UI', Arial, sans-serif";
    const width = ctx.measureText(text).width;
    const pad = 8;
    const boxW = width + pad * 2;
    const boxH = 24;
    ctx.fillStyle = "rgba(6, 6, 9, 0.82)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1;
    const r = 9;
    let left = x - boxW / 2;
    let top = y - boxH / 2;
    const rects = state.focus && state.focus.labelRects;
    if (rects) {
      outer: for (const dy of [0, -23, 23, -46, 46, -69, 69]) {
        for (const dx of [0, -24, 24, -48, 48, -72, 72]) {
          const candidate = { left: left + dx, top: top + dy, right: left + dx + boxW, bottom: top + dy + boxH };
          if (!rects.some((other) => candidate.left < other.right + 4 && candidate.right > other.left - 4 &&
            candidate.top < other.bottom + 4 && candidate.bottom > other.top - 4)) {
            left += dx;
            top += dy;
            break outer;
          }
        }
      }
    }
    const pixelScale = ctx.getTransform().a || 1;
    const canvasWidth = ctx.canvas.width / pixelScale;
    const canvasHeight = ctx.canvas.height / pixelScale;
    left = Math.max(4, Math.min(canvasWidth - boxW - 4, left));
    top = Math.max(4, Math.min(canvasHeight - boxH - 4, top));
    left = Math.round(left);
    top = Math.round(top);
    if (rects) rects.push({ left, top, right: left + boxW, bottom: top + boxH });
    ctx.beginPath();
    ctx.moveTo(left + r, top);
    ctx.lineTo(left + boxW - r, top);
    ctx.quadraticCurveTo(left + boxW, top, left + boxW, top + r);
    ctx.lineTo(left + boxW, top + boxH - r);
    ctx.quadraticCurveTo(left + boxW, top + boxH, left + boxW - r, top + boxH);
    ctx.lineTo(left + r, top + boxH);
    ctx.quadraticCurveTo(left, top + boxH, left, top + boxH - r);
    ctx.lineTo(left, top + r);
    ctx.quadraticCurveTo(left, top, left + r, top);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, Math.round(left + boxW / 2), Math.round(top + boxH / 2));
    ctx.restore();
  }

  function drawSceneLabels(ctx, view, result, source) {
    if (source) {
      const [sx, sy] = view.toScreen([source.x, source.y]);
      drawPill(ctx, "источник", sx + 58, sy - 24, "rgba(255, 240, 190, 0.92)");
    }
    if (result.darkCells && result.darkCells.length) {
      let sx = 0;
      let sy = 0;
      for (const [gx, gy] of result.darkCells) {
        sx += result.minX + (gx + 0.5) * result.cell;
        sy += result.minY + (gy + 0.5) * result.cell;
      }
      sx /= result.darkCells.length;
      sy /= result.darkCells.length;
      const [dx, dy] = view.toScreen([sx, sy]);
      drawPill(ctx, "тень", dx, dy, "rgba(170, 205, 255, 0.95)");
    }
  }

  function updateHud() {
    if (!state.last) return;
    const coverage = state.last.coverage * 100;
    const shadow = 100 - coverage;
    const text = (coverage >= 99.995 ? "100" : (Math.floor(coverage * 10) / 10).toFixed(1)) + "%";
    ["#lab-coverage", "#lab-coverage-2"].forEach((selector) => {
      const node = $(selector);
      if (node) node.textContent = text;
    });
    const fill = $("#lab-coverage-fill");
    if (fill) fill.style.width = Math.max(0, Math.min(100, coverage)) + "%";
    const shadowNode = $("#lab-shadow");
    if (shadowNode) {
      const pointShadow = state.shape === "tokarsky" &&
        Math.hypot(state.source.x - 20, state.source.y - 20) < 0.01;
      shadowNode.textContent = pointShadow ? "точка" :
        (shadow >= 99.995 ? "100" : (Math.floor(shadow * 10) / 10).toFixed(1)) + "%";
    }
    const pointNode = $("#lab-point");
    if (pointNode) {
      const pointField = pointNode.parentElement;
      if (pointField) pointField.hidden = state.shape !== "tokarsky";
      pointNode.textContent = state.shape === "tokarsky" && state.source &&
        Math.hypot(state.source.x - 20, state.source.y - 20) < 0.01 ? "(60; 20)" : "—";
    }
    const shapeNote = $("#shape-note");
    if (shapeNote) shapeNote.textContent = SHAPES[state.shape].note;
    const rays = $("#lab-rays-used");
    if (rays) rays.textContent = String(state.rays);
    const time = $("#lab-time");
    if (time) time.textContent = Math.max(1, Math.round(state.traceMs)) + " мс";
    const note = $("#lab-note");
    if (note) {
      note.textContent = "Визуализация: " + state.rays + " лучей и " + state.depth +
        " отражений. В математической модели число лучей и отражений бесконечно.";
    }
    const title = $("#lab-title");
    if (title) title.textContent = "ЛАБОРАТОРИЯ · " + SHAPES[state.shape].label.toUpperCase();
    const hint = $("#source-hint");
    if (hint) {
      const hintPrefix = touchMode()
        ? "Коснитесь комнаты или перетащите источник."
        : "Кликните по комнате или перетащите источник.";
      hint.textContent = hintPrefix + " Текущая точка: " +
        state.source.x.toFixed(1) + " / " + state.source.y.toFixed(1) + ".";
    }
  }

  function drawLab() {
    if (!state.room) return;
    if (state.drawing) {
      drawCustomPreview();
      return;
    }
    if (!state.last) return;
    const focusActive = state.focus.active;
    const front = focusActive ? null : state.beam.front;
    const view = drawScene($("#lab-canvas"), state.room, state.source, state.last, {
      rays: true,
      darkPoint: state.darkPoint,
      obstacles: state.obstacles,
      rayFront: focusActive ? state.focus.front : front,
      rayColor: focusActive ? "rgba(255, 230, 150, 0.035)" : "rgba(255, 230, 155, 0.58)",
      glowColor: focusActive ? "rgba(255, 250, 225, 0)" : "rgba(255, 250, 225, 0.07)",
      heads: !focusActive,
      sourceRadius: 9,
    });
    if (focusActive) {
      const ctx = $("#lab-canvas").getContext("2d");
      drawFocusOverlay(ctx, view);
    } else if (state.hoverRay) {
      const ctx = $("#lab-canvas").getContext("2d");
      drawBeam(ctx, view, [state.hoverRay], null, {
        rayColor: "rgba(255, 255, 245, 0.72)",
        glowColor: "rgba(255, 255, 255, 0.12)",
        rayWidth: 1.2,
      });
    }
  }

  function traceState(rays, depth, animate) {
    if (!state.room) return;
    const started = performance.now();
    const result = state.shape === "penrose"
      ? E.traceWalls(state.source, state.walls, rays, depth)
      : state.obstacles.length
        ? E.traceWithObstacles(state.room, state.source, state.obstacles, { rays, depth })
        : E.trace(state.room, state.source, { rays, depth });
    state.grid.reset();
    for (const segment of result.segments) {
      state.grid.markSegment(segment[0], segment[1], segment[2], segment[3]);
    }
    const finish = state.grid.finish();
    Object.assign(result, finish);
    state.last = result;
    state.traceMs = performance.now() - started;

    prepareDisplay(result, result.paths.length);
    state.beam.maxLen = result.maxLen;
    updateHud();

    window.cancelAnimationFrame(state.beam.raf);
    state.beam.running = false;
    state.beam.paused = false;
    state.beam.front = 0;
    const pauseLabel = $("#beam-pause");
    if (pauseLabel) pauseLabel.textContent = "Пауза";
    drawLab();
    if (animate && !reducedMotion()) {
      startBeam(4500 / state.speed);
    } else {
      state.beam.front = null;
      drawLab();
      const status = $("#lab-status");
      if (status) status.textContent = "готово · " + rays + " лучей · " + Math.round(state.traceMs) + " мс";
    }
  }

  function startBeam(duration, resume) {
    if (!state.last || !state.last.display) return;
    window.cancelAnimationFrame(state.beam.raf);
    if (reducedMotion()) {
      state.beam.front = null;
      state.beam.running = false;
      state.beam.paused = false;
      drawLab();
      return;
    }
    const total = Math.max(1e-9, state.beam.maxLen);
    const from = resume ? (state.beam.front || 0) : 0;
    state.beam.running = true;
    state.beam.paused = false;
    state.beam.front = from;
    state.beam.progress = Math.max(0, Math.min(1, from / total));
    if (!resume || !state.beam.base) {
      state.beam.base = 2000 + Math.min(2500, state.rays);
    }
    state.beam.lastTime = performance.now();
    const status = $("#lab-status");
    const pauseButton = $("#beam-pause");
    if (status) status.textContent = "луч идёт · " + state.rays + " лучей";
    if (pauseButton) pauseButton.textContent = "Пауза";
    const frame = (now) => {
      if (!state.beam.running) return;
      const dt = Math.min(80, Math.max(0, now - state.beam.lastTime));
      state.beam.lastTime = now;
      state.beam.progress = Math.min(1, state.beam.progress + (dt / state.beam.base) * state.speed);
      state.beam.front = state.beam.progress * total;
      drawLab();
      if (state.beam.progress < 1) {
        state.beam.raf = requestAnimationFrame(frame);
      } else {
        state.beam.running = false;
        state.beam.paused = false;
        state.beam.front = null;
        drawLab();
        if (status) status.textContent = "готово · " + Math.round(state.traceMs) + " мс";
        if (pauseButton) pauseButton.textContent = "Пауза";
      }
    };
    state.beam.raf = requestAnimationFrame(frame);
  }

  function toggleBeamPause() {
    if (state.beam.running) {
      window.cancelAnimationFrame(state.beam.raf);
      state.beam.running = false;
      state.beam.paused = true;
      const button = $("#beam-pause");
      if (button) button.textContent = "Продолжить";
      const status = $("#lab-status");
      if (status) status.textContent = "пауза · " + Math.round((state.beam.front / Math.max(1, state.beam.maxLen)) * 100) + "%";
      drawLab();
      return;
    }
    if (state.beam.paused) {
      startBeam(4500, true);
      return;
    }
    startBeam(4500, false);
  }

  function scheduleTrace(full) {
    window.clearTimeout(state.traceTimer);
    state.traceTimer = window.setTimeout(() => {
      const rays = full ? state.rays : Math.min(state.rays, 650);
      const depth = full ? state.depth : Math.min(state.depth, 26);
      traceState(rays, depth, !!full);
    }, 30);
  }

  function syncDarkPoint() {
    const definition = SHAPES[state.shape];
    if (!definition.darkPoint) {
      state.darkPoint = null;
      return;
    }
    const near = Math.hypot(state.source.x - definition.source.x, state.source.y - definition.source.y) < 0.01;
    state.darkPoint = near ? { x: definition.darkPoint.x, y: definition.darkPoint.y } : null;
  }

  function queueDragPreview() {
    if (state.dragRaf) return;
    state.dragRaf = requestAnimationFrame(() => {
      state.dragRaf = 0;
      if (!state.room) return;
      const result = state.shape === "penrose"
        ? E.traceWalls(state.source, state.walls, state.rays, state.depth)
        : state.obstacles.length
          ? E.traceWithObstacles(state.room, state.source, state.obstacles, { rays: state.rays, depth: state.depth })
          : E.trace(state.room, state.source, { rays: state.rays, depth: state.depth });
      prepareDisplay(result, state.rays);
      state.preview = result;
      drawDragPreview();
    });
  }

  function drawDragPreview() {
    if (!state.room || !state.preview) return;
    drawScene($("#lab-canvas"), state.room, state.source, state.preview, {
      rays: true,
      darkPoint: null,
      obstacles: state.obstacles,
      rayColor: "rgba(255, 230, 155, 0.34)",
      glowColor: "rgba(255, 250, 225, 0.03)",
      sourceRadius: 11,
    });
  }

  function setSource(x, y, full) {
    if (!E.pointInPolygon(state.room, x, y) || E.pointInObstacle(state.obstacles, x, y)) return;
    state.source = { x, y };
    syncDarkPoint();
    updateHud();
    if (!full) {
      state.beam.running = false;
      window.cancelAnimationFrame(state.beam.raf);
      const status = $("#lab-status");
      if (status) status.textContent = "перетаскивание · отпустите, чтобы пересчитать";
      queueDragPreview();
      return;
    }
    traceState(state.rays, state.depth, true);
  }

  function setShape(name) {
    if (state.focus.active) closeFocus();
    const definition = SHAPES[name];
    if (!definition) return;
    if (state.drawing) {
      state.drawing = false;
      state.drawPoints = [];
    state.drawScreenPoints = [];
      state.drawHover = null;
      const tools = $("#draw-tools");
      if (tools) tools.hidden = true;
    }
    state.shape = name;
    state.room = definition.make();
    state.walls = definition.walls ? definition.walls() : null;
    state.source = { x: definition.source.x, y: definition.source.y };
    state.darkPoint = definition.darkPoint ? { x: definition.darkPoint.x, y: definition.darkPoint.y } : null;
    state.obstacle = definition.obstacle ? { ...definition.obstacle } : null;
    state.obstacles = definition.obstacles ? definition.obstacles.map((item) => ({ ...item })) : [];
    state.grid = new E.CoverageGrid(state.room, 260, state.obstacles);
    state.last = null;
    state.beam.front = null;
    $$(".chip").forEach((chip) => chip.classList.toggle("is-active", chip.dataset.shape === name));
    traceState(state.rays, state.depth, true);
  }

  function randomSource() {
    if (state.focus.active) closeFocus();
    state.source = E.randomPointInRoom(state.room, Math.random, state.obstacles);
    syncDarkPoint();
    updateHud();
    traceState(state.rays, state.depth, true);
  }

  function centerSource() {
    if (state.focus.active) closeFocus();
    if (state.shape === "tokarsky") {
      state.source = { x: 40, y: 20 };
    } else if (state.shape === "ushape") {
      state.source = { x: -32, y: 0 };
    } else if (state.shape === "ellipse") {
      state.source = { x: 35.7, y: 0 };
    } else if (state.shape === "koch") {
      state.source = { x: 5, y: 4 };
    } else if (state.shape === "custom") {
      state.source = centerPointForRoom(state.room, state.obstacles);
    } else if (E.pointInPolygon(state.room, 0, 0) && !E.pointInObstacle(state.obstacles, 0, 0)) {
      state.source = { x: 0, y: 0 };
    } else {
      state.source = { x: SHAPES[state.shape].source.x, y: SHAPES[state.shape].source.y };
    }
    syncDarkPoint();
    updateHud();
    traceState(state.rays, state.depth, true);
  }

  function updateRange(input) {
    if (!input) return;
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const pct = ((Number(input.value) - min) / (max - min)) * 100;
    input.style.setProperty("--fill", pct.toFixed(2) + "%");
  }

  /* Hero */

  function initHero() {
    hero.room = E.makePenrose(1);
    const walls = E.penroseWalls();
    const result = E.traceWalls(hero.source, walls, 1500, 40);
    const grid = new E.CoverageGrid(hero.room, 230);
    for (const segment of result.segments) {
      grid.markSegment(segment[0], segment[1], segment[2], segment[3]);
    }
    const finish = grid.finish();
    Object.assign(result, finish);
    prepareDisplay(result, 35);
    hero.result = result;
    const coverage = $("#hero-coverage");
    if (coverage) coverage.textContent = (result.coverage * 100).toFixed(1) + "%";
    const shadow = $("#hero-shadow");
    if (shadow) shadow.textContent = (100 - result.coverage * 100).toFixed(1) + "%";
    drawHero();
    window.setTimeout(startHeroBeam, 350);
  }

  function drawHero(front) {
    if (!hero.result) return;
    drawScene($("#hero-canvas"), hero.room, hero.source, hero.result, {
      rays: true,
      rayFront: front === undefined ? null : front,
      rayColor: "rgba(255, 230, 155, 0.58)",
      glowColor: "rgba(255, 250, 225, 0.08)",
      rayWidth: 1.1,
      sourceRadius: 10,
      offsetX: Math.min(180, window.innerWidth * 0.1),
      zoom: 0.72,
      labels: false,
    });
  }

  function startHeroBeam() {
    if (!hero.result || reducedMotion()) {
      drawHero(null);
      return;
    }
    window.cancelAnimationFrame(hero.beam.raf);
    const start = performance.now();
    hero.beam.running = true;
    hero.beam.front = 0;
    const frame = (now) => {
      const p = Math.min(1, (now - start) / 2700);
      const eased = 1 - Math.pow(1 - p, 2.4);
      hero.beam.front = eased * hero.result.maxLen;
      drawHero(hero.beam.front);
      if (p < 1) hero.beam.raf = requestAnimationFrame(frame);
      else {
        hero.beam.running = false;
        hero.beam.front = null;
        drawHero(null);
      }
    };
    hero.beam.raf = requestAnimationFrame(frame);
  }

  /* Penrose section */

  function initPenroseSection() {
    penrose.room = E.makePenrose(1);
    const walls = E.penroseWalls();
    const result = E.traceWalls(penrose.source, walls, 1200, 36);
    const grid = new E.CoverageGrid(penrose.room, 230);
    for (const segment of result.segments) {
      grid.markSegment(segment[0], segment[1], segment[2], segment[3]);
    }
    const finish = grid.finish();
    Object.assign(result, finish);
    prepareDisplay(result, 35);
    penrose.result = result;
    const coverage = $("#penrose-coverage");
    if (coverage) coverage.textContent = (result.coverage * 100).toFixed(0) + "%";
    const shadow = $("#penrose-shadow");
    if (shadow) shadow.textContent = (100 - result.coverage * 100).toFixed(0) + "%";
    drawPenroseSection();
    window.setTimeout(startPenroseBeam, 500);
  }

  function drawPenroseSection(front) {
    if (!penrose.result) return;
    drawScene($("#penrose-canvas"), penrose.room, penrose.source, penrose.result, {
      rays: true,
      rayFront: front === undefined ? null : front,
      rayColor: "rgba(255, 230, 155, 0.58)",
      glowColor: "rgba(255, 250, 225, 0.08)",
      rayWidth: 1.1,
      sourceRadius: 10,
      labels: true,
    });
  }

  function startPenroseBeam() {
    if (!penrose.result || reducedMotion()) {
      drawPenroseSection(null);
      return;
    }
    window.cancelAnimationFrame(penrose.beam.raf);
    const start = performance.now();
    penrose.beam.running = true;
    penrose.beam.front = 0;
    const frame = (now) => {
      const p = Math.min(1, (now - start) / 2500);
      const eased = 1 - Math.pow(1 - p, 2.4);
      penrose.beam.front = eased * penrose.result.maxLen;
      drawPenroseSection(penrose.beam.front);
      if (p < 1) penrose.beam.raf = requestAnimationFrame(frame);
      else {
        penrose.beam.running = false;
        penrose.beam.front = null;
        drawPenroseSection(null);
      }
    };
    penrose.beam.raf = requestAnimationFrame(frame);
  }

  /* Reflection */

  function drawArrow(ctx, x1, y1, x2, y2, color, width) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = 8;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width || 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
    ctx.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
    ctx.closePath();
    ctx.fill();
  }

  function drawRayLabel(ctx, a, b, text, color, side) {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    let nx = -(b[1] - a[1]);
    let ny = b[0] - a[0];
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    drawPill(ctx, text, mx + nx * 22 * (side || 1), my + ny * 22 * (side || 1), color);
  }

  function drawTwoLinePill(ctx, title, value, x, y, color) {
    ctx.save();
    ctx.font = "12px 'Segoe UI', Arial, sans-serif";
    const titleWidth = ctx.measureText(title).width;
    ctx.font = "12px 'Segoe UI', Arial, sans-serif";
    const valueWidth = ctx.measureText(value).width;
    const pad = 7;
    const boxW = Math.max(titleWidth, valueWidth) + pad * 2;
    const boxH = 40;
    let left = x - boxW / 2;
    let top = y - boxH / 2;
    const rects = state.focus && state.focus.labelRects;
    let placed = false;
    if (rects) {
      outer: for (const dy of [0, -34, 34, -68, 68, -102, 102, -136, 136]) {
        for (const dx of [0, -24, 24, -48, 48, -72, 72, -96, 96]) {
          const candidate = { left: left + dx, top: top + dy, right: left + dx + boxW, bottom: top + dy + boxH };
          if (!rects.some((other) => candidate.left < other.right + 4 && candidate.right > other.left - 4 &&
            candidate.top < other.bottom + 4 && candidate.bottom > other.top - 4)) {
            left += dx;
            top += dy;
            placed = true;
            break outer;
          }
        }
      }
      if (!placed) {
        left = 6;
        top = 6;
        while (rects.some((other) => left < other.right + 4 && left + boxW > other.left - 4 &&
          top < other.bottom + 4 && top + boxH > other.top - 4) && top + boxH < ctx.canvas.height - 6) {
          top += boxH + 4;
        }
      }
    }
    const pixelScale = ctx.getTransform().a || 1;
    const canvasWidth = ctx.canvas.width / pixelScale;
    const canvasHeight = ctx.canvas.height / pixelScale;
    left = Math.max(4, Math.min(canvasWidth - boxW - 4, left));
    top = Math.max(4, Math.min(canvasHeight - boxH - 4, top));
    left = Math.round(left);
    top = Math.round(top);
    if (rects) rects.push({ left, top, right: left + boxW, bottom: top + boxH });
    ctx.fillStyle = "rgba(6, 6, 9, 0.86)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(left, top, boxW, boxH, 7);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.font = "12px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(title, left + boxW / 2, top + 13);
    ctx.fillStyle = "#ecece4";
    ctx.font = "12px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(value, left + boxW / 2, top + 28);
    ctx.restore();
    return { left, top, right: left + boxW, bottom: top + boxH };
  }

  function drawReflection() {
    const canvas = $("#reflection-canvas");
    if (!canvas) return;
    const { ctx, w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#0b0b0f";
    ctx.fillRect(0, 0, w, h);

    const mirrorY = h * 0.76;
    const source = [w * 0.15, h * 0.19];
    const hitX = Math.max(w * 0.2, Math.min(w * 0.8, state.reflectionX === null ? w * 0.5 : state.reflectionX));
    const hit = [hitX, mirrorY];

    ctx.strokeStyle = "rgba(255,255,255,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, mirrorY);
    ctx.lineTo(w * 0.95, mirrorY);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 1;
    for (let x = w * 0.05; x < w * 0.95; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, mirrorY);
      ctx.lineTo(x + 9, mirrorY + 9);
      ctx.stroke();
    }

    const dx = hit[0] - source[0];
    const dy = hit[1] - source[1];
    const dlen = Math.hypot(dx, dy) || 1;
    const d = [dx / dlen, dy / dlen];
    const n = [0, -1];
    const dot = d[0] * n[0] + d[1] * n[1];
    const r = [d[0] - 2 * dot * n[0], d[1] - 2 * dot * n[1]];

    const tToTop = (h * 0.06 - hit[1]) / (r[1] || 1e-6);
    const end = [hit[0] + r[0] * tToTop, hit[1] + r[1] * tToTop];

    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.beginPath();
    ctx.moveTo(hit[0], hit[1]);
    ctx.lineTo(hit[0], h * 0.05);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.shadowBlur = 16;
    ctx.shadowColor = "rgba(106,168,255,0.4)";
    ctx.strokeStyle = "#6aa8ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(source[0], source[1]);
    ctx.lineTo(hit[0], hit[1]);
    ctx.stroke();
    ctx.shadowColor = "rgba(255,138,76,0.4)";
    ctx.strokeStyle = "#ff8a4c";
    ctx.beginPath();
    ctx.moveTo(hit[0], hit[1]);
    ctx.lineTo(end[0], end[1]);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#f4f1e8";
    ctx.beginPath();
    ctx.arc(hit[0], hit[1], 4, 0, TAU);
    ctx.fill();

    drawArrow(ctx, hit[0] - d[0] * 86, hit[1] - d[1] * 86, hit[0] - d[0] * 22, hit[1] - d[1] * 22, "#6aa8ff", 1.8);
    drawArrow(ctx, hit[0], hit[1], hit[0] + n[0] * 70, hit[1] + n[1] * 70, "rgba(235,235,225,0.85)", 1.4);
    drawArrow(ctx, hit[0] + r[0] * 20, hit[1] + r[1] * 20, hit[0] + r[0] * 88, hit[1] + r[1] * 88, "#ff8a4c", 1.8);

    state.focus.labelRects = [];
    drawPill(ctx, "d", hit[0] - d[0] * 98, hit[1] - d[1] * 98, "#9dc2ff");
    drawPill(ctx, "n", hit[0] + n[0] * 82, hit[1] + n[1] * 82, "#e8e5da");
    drawPill(ctx, "d′", hit[0] + r[0] * 100, hit[1] + r[1] * 100, "#ffb083");

    drawRayLabel(ctx, source, hit, "падающий луч", "#9dc2ff", 1);
    drawRayLabel(ctx, hit, end, "отражённый луч", "#ffb083", 1);

    ctx.font = "13px 'Segoe UI', Arial, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.textAlign = "left";
    ctx.fillText("зеркало", w * 0.05, mirrorY - 10);
    ctx.fillStyle = "rgba(255,255,255,0.3)";
    ctx.fillText("нормаль", hit[0] + 10, h * 0.09);

    let angle = Math.abs(Math.atan2(d[1], d[0]) - (-Math.PI / 2)) * 180 / Math.PI;
    angle = Math.min(angle, 180 - angle);
    const readout = $("#reflection-angle");
    if (readout) readout.textContent = "α = " + angle.toFixed(1) + "°";

    const vecD = $("#vec-d");
    if (vecD) vecD.textContent = "(" + d[0].toFixed(2) + "; " + d[1].toFixed(2) + ")";
    const vecDot = $("#vec-dot");
    if (vecDot) vecDot.textContent = dot.toFixed(2);
    const vecR = $("#vec-r");
    if (vecR) vecR.textContent = "(" + r[0].toFixed(2) + "; " + r[1].toFixed(2) + ")";
    const calcD = $("#calc-d");
    if (calcD) calcD.textContent = "(" + d[0].toFixed(2) + "; " + d[1].toFixed(2) + ")";
    const calcDot = $("#calc-dot");
    if (calcDot) {
      calcDot.textContent = d[0].toFixed(2) + "·" + n[0].toFixed(2) + " + " +
        d[1].toFixed(2) + "·(" + n[1].toFixed(2) + ") = " + dot.toFixed(2);
    }
    const calcR = $("#calc-r");
    if (calcR) calcR.textContent = "(" + r[0].toFixed(2) + "; " + r[1].toFixed(2) + ")";
  }

  /* Custom polygon */

  function segmentsIntersect(a, b, c, d) {
    const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const o1 = orient(a, b, c);
    const o2 = orient(a, b, d);
    const o3 = orient(c, d, a);
    const o4 = orient(c, d, b);
    return o1 * o2 < 0 && o3 * o4 < 0;
  }

  function isSimplePolygon(points) {
    const count = points.length;
    if (count < 3) return false;
    for (let i = 0; i < count; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % count];
      for (let j = i + 1; j < count; j += 1) {
        if (j === i || j === (i + 1) % count || (j + 1) % count === i) continue;
        const c = points[j];
        const d = points[(j + 1) % count];
        if (segmentsIntersect(a, b, c, d)) return false;
      }
    }
    return true;
  }

  function renderDrawOverlay() {
    const overlay = $("#draw-overlay");
    const canvas = $("#lab-canvas");
    if (!overlay || !canvas) return;
    const points = state.drawScreenPoints || [];
    if (!points.length) {
      overlay.innerHTML = "";
      return;
    }
    const ox = canvas.offsetLeft;
    const oy = canvas.offsetTop;
    const width = canvas.offsetWidth;
    const height = canvas.offsetHeight;
    const coords = points.map((point) => (point.x + ox) + "," + (point.y + oy)).join(" ");
    overlay.innerHTML =
      '<svg width="' + width + '" height="' + height + '" style="left:' + ox + 'px;top:' + oy + 'px">' +
        '<polyline points="' + coords + '" fill="rgba(255,212,92,0.08)" stroke="#ffd45c" stroke-width="1.6"/>' +
        (points.length >= 2
          ? '<line x1="' + (points[points.length - 1].x + ox) + '" y1="' + (points[points.length - 1].y + oy) +
            '" x2="' + (points[0].x + ox) + '" y2="' + (points[0].y + oy) +
            '" stroke="rgba(255,212,92,0.55)" stroke-width="1" stroke-dasharray="4 5"/>'
          : "") +
      '</svg>' +
      points.map((point, index) =>
        '<span class="draw-dot" style="left:' + (point.x + ox) + 'px;top:' + (point.y + oy) + 'px">' + (index + 1) + '</span>'
      ).join("");
  }

  function drawCustomPreview() {
    const canvas = $("#lab-canvas");
    if (!canvas || !state.room) return;
    const { ctx, w, h } = fitCanvas(canvas);
    const view = viewFor(state.room, w, h, 0, 1);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#060609";
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    tracePath(ctx, state.room, view);
    ctx.closePath();
    ctx.fillStyle = "rgba(9, 9, 14, 0.7)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const points = state.drawPoints;
    const screenPoints = points.map((point, index) => state.drawScreenPoints[index] || view.toScreen(point));
    if (points.length) {
      if (points.length >= 3) {
        ctx.save();
        ctx.beginPath();
        points.forEach((point, index) => {
          const screen = screenPoints[index];
          if (index === 0) ctx.moveTo(screen[0], screen[1]);
          else ctx.lineTo(screen[0], screen[1]);
        });
        ctx.closePath();
        ctx.fillStyle = "rgba(255, 212, 92, 0.08)";
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.strokeStyle = "rgba(255, 212, 92, 0.9)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      points.forEach((point, index) => {
        const screen = screenPoints[index];
        if (index === 0) ctx.moveTo(screen[0], screen[1]);
        else ctx.lineTo(screen[0], screen[1]);
      });
      if (state.drawHover) {
        const last = screenPoints[screenPoints.length - 1];
        const hover = view.toScreen(state.drawHover);
        ctx.lineTo(hover[0], hover[1]);
        const first = screenPoints[0];
        ctx.setLineDash([4, 5]);
        ctx.lineTo(first[0], first[1]);
      }
      ctx.stroke();
      if (points.length >= 2) {
        const first = screenPoints[0];
        const last = screenPoints[screenPoints.length - 1];
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "rgba(255, 212, 92, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(last[0], last[1]);
        ctx.lineTo(first[0], first[1]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
      points.forEach((point, index) => {
        const screen = screenPoints[index];
        ctx.fillStyle = index === 0 ? "#ffd45c" : "#fff1bf";
        ctx.beginPath();
        ctx.arc(screen[0], screen[1], index === 0 ? 6 : 4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = index === 0 ? "#ffd45c" : "rgba(255, 241, 191, 0.8)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(screen[0], screen[1], index === 0 ? 11 : 8, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = "#0a0a0e";
        ctx.font = "8px 'Segoe UI', Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(index + 1), screen[0], screen[1] + 0.5);
      });
    }

    const status = $("#lab-status");
    if (status) {
      status.textContent = "точек: " + points.length + " · " +
        (points.length < 3 ? "нужно минимум 3" : (touchMode() ? "нажмите «Замкнуть»" : "Enter — замкнуть · Ctrl+Z — точка назад"));
    }
    const finish = $("#draw-finish");
    if (finish) finish.disabled = points.length < 3;
    const undo = $("#draw-undo");
    if (undo) undo.disabled = points.length === 0;
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.font = "11px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(touchMode() ? "коснитесь — точка · «Замкнуть» — закрыть" : "клик — точка · Enter — замкнуть · Ctrl+Z — назад · Esc — отмена", w / 2, h - 24);
    renderDrawOverlay();
  }

  function startCustomDrawing() {
    if (state.focus.active) closeFocus();
    window.cancelAnimationFrame(state.beam.raf);
    state.beam.running = false;
    state.beam.paused = false;
    state.beam.front = null;
    state.previousShape = state.shape;
    state.drawing = true;
    state.drawPoints = [];
    state.drawScreenPoints = [];
    state.drawHover = null;
    const tools = $("#draw-tools");
    if (tools) tools.hidden = false;
    $$(".chip").forEach((chip) => chip.classList.toggle("is-active", chip.dataset.shape === "custom"));
    drawCustomPreview();
  }

  function cancelCustomDrawing() {
    const drawOverlay = $("#draw-overlay");
    if (drawOverlay) drawOverlay.innerHTML = "";
    state.drawing = false;
    state.drawPoints = [];
    state.drawScreenPoints = [];
    state.drawHover = null;
    const tools = $("#draw-tools");
    if (tools) tools.hidden = true;
    $$(".chip").forEach((chip) => chip.classList.toggle("is-active", chip.dataset.shape === state.previousShape));
    drawLab();
  }

  function centerPointForRoom(room, obstacles) {
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < room.length; i += 1) {
      const a = room[i];
      const b = room[(i + 1) % room.length];
      const cross = a[0] * b[1] - b[0] * a[1];
      area += cross;
      cx += (a[0] + b[0]) * cross;
      cy += (a[1] + b[1]) * cross;
    }
    const centroid = Math.abs(area) > 1e-9
      ? { x: cx / (3 * area), y: cy / (3 * area) }
      : {
          x: room.reduce((sum, point) => sum + point[0], 0) / room.length,
          y: room.reduce((sum, point) => sum + point[1], 0) / room.length,
        };
    if (E.pointInPolygon(room, centroid.x, centroid.y) && !E.pointInObstacle(obstacles, centroid.x, centroid.y)) {
      return centroid;
    }
    const xs = room.map((point) => point[0]);
    const ys = room.map((point) => point[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const step = Math.max(0.5, Math.min(maxX - minX, maxY - minY) / 80);
    let best = null;
    let bestDistance = Infinity;
    for (let y = minY + step / 2; y < maxY; y += step) {
      for (let x = minX + step / 2; x < maxX; x += step) {
        if (!E.pointInPolygon(room, x, y) || E.pointInObstacle(obstacles, x, y)) continue;
        const distance = Math.hypot(x - centroid.x, y - centroid.y);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { x, y };
        }
      }
    }
    return best || { x: centroid.x, y: centroid.y };
  }
  function finishCustomDrawing() {
    const drawOverlay = $("#draw-overlay");
    if (drawOverlay) drawOverlay.innerHTML = "";
    if (state.drawPoints.length < 3) {
      const status = $("#lab-status");
      if (status) status.textContent = "нужно минимум 3 точки";
      return;
    }
    const room = state.drawPoints.map((point) => [point.x, point.y]);
    if (!isSimplePolygon(room)) {
      const status = $("#lab-status");
      if (status) status.textContent = "контур пересекает сам себя";
      return;
    }
    const source = centerPointForRoom(room, []);
    state.shape = "custom";
    state.room = room;
    state.walls = null;
    state.darkPoint = null;
    state.obstacle = null;
    state.obstacles = [];
    state.source = source;
    state.grid = new E.CoverageGrid(room, 260);
    state.drawing = false;
    state.drawPoints = [];
    state.drawScreenPoints = [];
    state.drawHover = null;
    const tools = $("#draw-tools");
    if (tools) tools.hidden = true;
    $$(".chip").forEach((chip) => chip.classList.toggle("is-active", chip.dataset.shape === "custom"));
    traceState(state.rays, state.depth, true);
  }

  /* Ray focus */

  function pointSegmentDistance(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    if (length === 0) return Math.hypot(px - ax, py - ay);
    let t = ((px - ax) * dx + (py - ay) * dy) / length;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  function rayAtEvent(event) {
    const canvas = $("#lab-canvas");
    if (!canvas || !state.last || !state.last.display) return null;
    const rect = canvas.getBoundingClientRect();
    const view = viewFor(state.room, rect.width, rect.height, 0, 1);
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    let best = null;
    let bestDistance = 16;
    for (const entry of state.last.display) {
      for (const segment of entry.segs) {
        const a = view.toScreen(segment.a);
        const b = view.toScreen(segment.b);
        const distance = pointSegmentDistance(x, y, a[0], a[1], b[0], b[1]);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = entry;
        }
      }
    }
    return best;
  }

  function focusSegments() {
    const segments = [];
    let total = 0;
    for (let index = 0; index < state.focus.path.length - 1; index += 1) {
      const a = state.focus.path[index];
      const b = state.focus.path[index + 1];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      segments.push({ a, b, d0: total, d1: total + length });
      total += length;
    }
    return segments;
  }

  function closeFocus() {
    const focus = state.focus;
    window.cancelAnimationFrame(focus.raf);
    window.clearTimeout(focus.timer);
    focus.active = false;
    focus.phase = "idle";
    focus.paused = false;
    focus.raf = 0;
    focus.timer = 0;
    const tip = $("#ray-focus");
    if (tip) tip.hidden = true;
    const hint = $("#lab-focus-hint");
    if (hint) hint.hidden = false;
    const exitButton = $("#focus-exit");
    if (exitButton) exitButton.hidden = true;
    const stage = $("#lab-canvas")?.parentElement;
    if (stage) stage.classList.remove("is-focus");
    const status = $("#lab-status");
    if (status) status.textContent = "готово";
    drawLab();
  }

  function selectFocusRay(entry) {
    if (!entry || !state.room) return;
    window.cancelAnimationFrame(state.beam.raf);
    state.beam.running = false;
    state.beam.paused = false;
    state.beam.front = null;
    const result = state.shape === "penrose"
      ? E.traceRayWalls(state.source, state.walls, entry.angle, state.depth)
      : state.obstacles.length
        ? E.traceRayWithObstacles(state.room, state.source, state.obstacles, entry.angle, state.depth)
        : E.traceRay(state.room, state.source, entry.angle, state.depth, null);
    const focus = state.focus;
    focus.active = true;
    focus.angle = entry.angle;
    focus.path = result.path;
    focus.hits = result.hits;
    focus.front = 0;
    focus.current = 0;
    focus.phase = "travel";
    focus.paused = false;
    focus.timer = 0;
    focus.rayIndex = entry.index;
    const tip = $("#ray-focus");
    if (tip) tip.hidden = true;
    const hint = $("#lab-focus-hint");
    if (hint) hint.hidden = true;
    const exitButton = $("#focus-exit");
    if (exitButton) exitButton.hidden = false;
    const stage = $("#lab-canvas")?.parentElement;
    if (stage) stage.classList.add("is-focus");
    const status = $("#lab-status");
    if (status) status.textContent = "разбор луча";
    if (!focus.hits.length) {
      focus.phase = "done";
      showFocusMath(-1);
      drawLab();
      return;
    }
    startFocusTravel();
  }

  function startFocusTravel() {
    const focus = state.focus;
    if (!focus.active || focus.current >= focus.hits.length) {
      focus.phase = "done";
      const status = $("#lab-status");
      if (status) status.textContent = "разбор завершён";
      drawLab();
      return;
    }
    window.cancelAnimationFrame(focus.raf);
    window.clearTimeout(focus.timer);
    const hit = focus.hits[focus.current];
    const from = focus.current === 0 ? 0 : focus.hits[focus.current - 1].distance;
    const to = hit.distance;
    const duration = 1200;
    focus.phase = "travel";
    focus.paused = false;
    focus.front = from;
    const pauseButton = $("#ray-focus-pause");
    if (pauseButton) pauseButton.textContent = "Пауза";
    const start = performance.now();
    const frame = (now) => {
      if (!focus.active || focus.paused) return;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 2.4);
      focus.front = from + (to - from) * eased;
      drawLab();
      if (progress < 1) {
        focus.raf = requestAnimationFrame(frame);
      } else {
        focus.front = to;
        focus.phase = "pause";
        showFocusMath(focus.current);
        drawLab();
        const status = $("#lab-status");
        if (status) status.textContent = "отражение " + (focus.current + 1) + " из " + focus.hits.length;
        focus.timer = window.setTimeout(advanceFocus, 1800);
      }
    };
    focus.raf = requestAnimationFrame(frame);
  }

  function resumeFocusTravel() {
    const focus = state.focus;
    if (!focus.active || focus.current >= focus.hits.length) return;
    const hit = focus.hits[focus.current];
    const from = focus.front;
    const to = hit.distance;
    const duration = Math.max(180, (1200) * Math.max(0.1, (to - from) / Math.max(1e-6, to)));
    const start = performance.now();
    focus.phase = "travel";
    focus.paused = false;
    const pauseButton = $("#ray-focus-pause");
    if (pauseButton) pauseButton.textContent = "Пауза";
    const frame = (now) => {
      if (!focus.active || focus.paused) return;
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 2.4);
      focus.front = from + (to - from) * eased;
      drawLab();
      if (progress < 1) {
        focus.raf = requestAnimationFrame(frame);
      } else {
        focus.front = to;
        focus.phase = "pause";
        showFocusMath(focus.current);
        drawLab();
        focus.timer = window.setTimeout(advanceFocus, 1800);
      }
    };
    focus.raf = requestAnimationFrame(frame);
  }

  function advanceFocus() {
    const focus = state.focus;
    window.clearTimeout(focus.timer);
    focus.timer = 0;
    if (!focus.active) return;
    if (focus.current + 1 < focus.hits.length) {
      focus.current += 1;
      startFocusTravel();
    } else {
      focus.phase = "done";
      const status = $("#lab-status");
      if (status) status.textContent = "разбор завершён";
      drawLab();
    }
  }

  function toggleFocusPause() {
    const focus = state.focus;
    if (!focus.active) return;
    const button = $("#ray-focus-pause");
    if (!focus.paused) {
      focus.paused = true;
      window.cancelAnimationFrame(focus.raf);
      window.clearTimeout(focus.timer);
      if (button) button.textContent = "Продолжить";
      return;
    }
    focus.paused = false;
    if (focus.phase === "pause") {
      if (button) button.textContent = "Пауза";
      focus.timer = window.setTimeout(advanceFocus, 1800);
    } else {
      resumeFocusTravel();
    }
  }

  function nextFocusHit() {
    const focus = state.focus;
    if (!focus.active) return;
    window.cancelAnimationFrame(focus.raf);
    window.clearTimeout(focus.timer);
    if (focus.phase === "travel") {
      focus.front = focus.hits[focus.current].distance;
      focus.phase = "pause";
      showFocusMath(focus.current);
      drawLab();
      return;
    }
    advanceFocus();
  }

  function placeFocusTip(hx, hy) {
    const tip = $("#ray-focus");
    const canvas = $("#lab-canvas");
    if (!tip || !canvas || tip.hidden) return;
    const width = tip.offsetWidth || 220;
    const height = tip.offsetHeight || 120;
    const stage = canvas.parentElement;
    const stageW = stage.clientWidth || canvas.clientWidth;
    const stageH = stage.clientHeight || canvas.clientHeight;
    const margin = 10;
    const maxLeft = Math.max(margin, stageW - width - margin);
    const maxTop = Math.max(margin, stageH - height - margin);
    const candidates = [
      [maxLeft, margin],
      [margin, margin],
      [maxLeft, maxTop],
      [margin, maxTop],
      [Math.max(margin, Math.min(maxLeft, hx + 20)), Math.max(margin, Math.min(maxTop, hy + 20))],
      [Math.max(margin, Math.min(maxLeft, hx - width - 20)), Math.max(margin, Math.min(maxTop, hy + 20))],
    ];
    const labels = state.focus.labelRects || [];
    const overlaps = (left, top) => labels.some((rect) =>
      left < rect.right + 6 && left + width > rect.left - 6 &&
      top < rect.bottom + 6 && top + height > rect.top - 6);
    let chosen = candidates.find(([left, top]) => !overlaps(left, top)) || [maxLeft, margin];
    tip.style.left = Math.max(margin, Math.min(maxLeft, chosen[0])) + "px";
    tip.style.top = Math.max(margin, Math.min(maxTop, chosen[1])) + "px";
  }

  function showFocusMath(index) {
    const tip = $("#ray-focus");
    if (tip) tip.hidden = false;
    const body = $("#ray-focus-body");
    const title = $("#ray-focus-title");
    if (!body) return;
    if (index < 0) {
      if (title) title.textContent = "луч не пересекает стену";
      body.innerHTML = '<div class="math-row"><span>выбранный луч</span><code>нет отражений</code></div>';
      return;
    }
    const hit = state.focus.hits[index];
    if (title) title.textContent = "отражение " + (index + 1) + " из " + state.focus.hits.length;
    body.innerHTML =
      '<div class="math-formula">d′ = d − 2(d · n)n</div>' +
      '<div class="math-solution">d = (' + hit.dx.toFixed(4) + "; " + hit.dy.toFixed(4) + ")<br>" +
        "n = (" + hit.nx.toFixed(4) + "; " + hit.ny.toFixed(4) + ")<br>" +
        "d · n = " + hit.dot.toFixed(4) + "<br>" +
        "d′ = (" + hit.rx.toFixed(4) + "; " + hit.ry.toFixed(4) + ")</div>";
  }

  function drawFocusOverlay(ctx, view) {
    const focus = state.focus;
    if (!focus.active) return;
    if (focus.path.length > 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 220, 120, 0.13)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      tracePath(ctx, focus.path, view);
      ctx.stroke();
      ctx.restore();
    }
    const shown = [];
    let distance = 0;
    for (let index = 0; index < focus.path.length - 1; index += 1) {
      const a = focus.path[index];
      const b = focus.path[index + 1];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (distance > focus.front) break;
      if (distance + length <= focus.front) {
        shown.push([a, b]);
      } else {
        const t = (focus.front - distance) / Math.max(1e-9, length);
        shown.push([a, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]]);
        break;
      }
      distance += length;
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "rgba(255, 225, 140, 0.98)";
    ctx.lineWidth = 2;
    ctx.shadowColor = "rgba(255, 200, 90, 0.7)";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    for (const [a, b] of shown) {
      const p1 = view.toScreen(a);
      const p2 = view.toScreen(b);
      ctx.moveTo(p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
    }
    ctx.stroke();
    ctx.restore();

    for (let index = 0; index < focus.hits.length; index += 1) {
      const hit = focus.hits[index];
      if (hit.distance > focus.front) break;
      const [x, y] = view.toScreen([hit.x, hit.y]);
      const active = index === focus.current;
      ctx.fillStyle = active ? "#fff3c8" : "rgba(255, 220, 140, 0.55)";
      ctx.beginPath();
      ctx.arc(x, y, active ? 4.5 : 2.5, 0, TAU);
      ctx.fill();
    }

    const hit = focus.hits[focus.current];
    if (focus.phase === "pause" && hit && focus.current < focus.hits.length) {
      const [hx, hy] = view.toScreen([hit.x, hit.y]);
      const distance = (dx, dy) => {
        if (state.shape === "penrose" && state.walls) {
          const wall = E.nearestHitWalls(hit.x + dx * 1e-4, hit.y + dy * 1e-4, dx, dy, state.walls);
          if (wall && wall.t > 0.5) return wall.t + 1e-4;
          return 0;
        }
        const edges = E.edgesOf(state.room);
        let best = Infinity;
        for (const edge of edges) {
          const ex = edge.bx - edge.ax;
          const ey = edge.by - edge.ay;
          const den = dx * ey - dy * ex;
          if (Math.abs(den) < 1e-10) continue;
          const t = ((edge.ax - hit.x) * ey - (edge.ay - hit.y) * ex) / den;
          if (t <= 1e-4) continue;
          const u = ((edge.ax - hit.x) * dy - (edge.ay - hit.y) * dx) / den;
          if (u < -1e-6 || u > 1 + 1e-6) continue;
          if (t < best) best = t;
        }
        for (const obstacle of state.obstacles) {
          const ox = hit.x - obstacle.x;
          const oy = hit.y - obstacle.y;
          const b = 2 * (ox * dx + oy * dy);
          const c = ox * ox + oy * oy - obstacle.r * obstacle.r;
          const disc = b * b - 4 * c;
          if (disc < 0) continue;
          const root = Math.sqrt(disc);
          for (const t of [(-b - root) / 2, (-b + root) / 2]) {
            if (t > 1e-4 && t < best) best = t;
          }
        }
        return Number.isFinite(best) ? best : 0;
      };
      const drawSegment = (dx, dy, style, width, dash, underlay) => {
        const length = distance(dx, dy);
        if (length < 1) return;
        const x2 = hx + dx * length * view.scale;
        const y2 = hy - dy * length * view.scale;
        ctx.save();
        if (underlay) {
          ctx.strokeStyle = underlay;
          ctx.lineWidth = width + 3;
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.lineCap = "butt";
        if (!dash || !dash.length) {
          ctx.beginPath();
          ctx.moveTo(hx, hy);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else {
          const lengthPx = Math.hypot(x2 - hx, y2 - hy);
          const ux = (x2 - hx) / Math.max(1e-9, lengthPx);
          const uy = (y2 - hy) / Math.max(1e-9, lengthPx);
          const pattern = dash[0] + dash[1];
          for (let offset = 0; offset < lengthPx; offset += pattern) {
            const end = Math.min(lengthPx, offset + dash[0]);
            ctx.beginPath();
            ctx.moveTo(hx + ux * offset, hy + uy * offset);
            ctx.lineTo(hx + ux * end, hy + uy * end);
            ctx.stroke();
          }
        }
        ctx.restore();
      };
      const prevPoint = focus.path[focus.current] || [hit.x - hit.dx, hit.y - hit.dy];
      const [px, py] = view.toScreen(prevPoint);
      const rLen = distance(hit.rx, hit.ry);
      const rx = hx + hit.rx * rLen * view.scale;
      const ry = hy - hit.ry * rLen * view.scale;
      const onObstacle = state.obstacles.some((obstacle) =>
        Math.abs(Math.hypot(hit.x - obstacle.x, hit.y - obstacle.y) - obstacle.r) < 1);
      const probe = 0.08;
      const positiveInside = E.pointInPolygon(state.room, hit.x + hit.nx * probe, hit.y + hit.ny * probe) &&
        !E.pointInObstacle(state.obstacles, hit.x + hit.nx * probe, hit.y + hit.ny * probe);
      const negativeInside = E.pointInPolygon(state.room, hit.x - hit.nx * probe, hit.y - hit.ny * probe) &&
        !E.pointInObstacle(state.obstacles, hit.x - hit.nx * probe, hit.y - hit.ny * probe);
      const normalSign = positiveInside ? 1 : (negativeInside ? -1 :
        (onObstacle ? 1 : (distance(hit.nx, hit.ny) >= distance(-hit.nx, -hit.ny) ? 1 : -1)));
      const nLen = distance(hit.nx * normalSign, hit.ny * normalSign);
      const nx = hx + hit.nx * normalSign * nLen * view.scale;
      const ny = hy - hit.ny * normalSign * nLen * view.scale;

      ctx.save();
      ctx.beginPath();
      tracePath(ctx, state.room, view);
      ctx.closePath();
      ctx.clip();
      ctx.save();
      ctx.shadowBlur = 16;
      ctx.shadowColor = "rgba(106,168,255,0.4)";
      ctx.strokeStyle = "#6aa8ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.shadowColor = "rgba(255,138,76,0.4)";
      ctx.strokeStyle = "#ff8a4c";
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.restore();
      if (nLen > 1) {
        ctx.save();
        ctx.strokeStyle = "rgba(235, 235, 225, 0.5)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.strokeStyle = "rgba(235, 235, 225, 0.9)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 7]);
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      focus.labelRects = [];
      const labelOn = (a, b, title, value, color) => {
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2;
        let ox = -(b[1] - a[1]);
        let oy = b[0] - a[0];
        const len = Math.hypot(ox, oy) || 1;
        ox /= len;
        oy /= len;
        if (oy > 0) { ox = -ox; oy = -oy; }
        const ax = mx + ox * 36;
        const ay = my + oy * 36;
        const rect = drawTwoLinePill(ctx, title, value, ax, ay, color);
        const bx = Math.max(rect.left, Math.min(rect.right, ax));
        const by = Math.max(rect.top, Math.min(rect.bottom, ay));
        if (Math.hypot(bx - ax, by - ay) > 8) {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.restore();
        }
      };
      labelOn([px, py], [hx, hy], "падающий луч",
        "d = (" + hit.dx.toFixed(4) + "; " + hit.dy.toFixed(4) + ")", "#9dc2ff");
      labelOn([hx, hy], [rx, ry], "отражённый луч",
        "d' = (" + hit.rx.toFixed(4) + "; " + hit.ry.toFixed(4) + ")", "#ffb083");
      if (nLen > 1) {
        labelOn([hx, hy], [nx, ny], "нормаль",
          "n = (" + hit.nx.toFixed(4) + "; " + hit.ny.toFixed(4) + ")", "#e8e5da");
      }
      placeFocusTip(hx, hy);
    }
  }

  function bindFocusControls() {
    const exitButton = $("#focus-exit");
    if (exitButton) exitButton.addEventListener("click", closeFocus);
    const close = $("#ray-focus-close");
    if (close) close.addEventListener("click", closeFocus);
    const pause = $("#ray-focus-pause");
    if (pause) pause.addEventListener("click", toggleFocusPause);
    const next = $("#ray-focus-next");
    if (next) next.addEventListener("click", nextFocusHit);
  }

  /* Binding */

  function bindLab() {
    const canvas = $("#lab-canvas");
    if (!canvas) return;
    let pendingRay = null;
    let pointerStart = null;
    let pointerMoved = false;

    const pointFromEvent = (event) => {
      const rect = canvas.getBoundingClientRect();
      const view = viewFor(state.room, rect.width, rect.height, 0, 1);
      return {
        x: (event.clientX - rect.left - view.ox) / view.scale,
        y: (view.oy - (event.clientY - rect.top)) / view.scale,
      };
    };

    const sourceScreen = (event) => {
      const rect = canvas.getBoundingClientRect();
      const view = viewFor(state.room, rect.width, rect.height, 0, 1);
      const point = view.toScreen([state.source.x, state.source.y]);
      return { x: rect.left + point[0], y: rect.top + point[1] };
    };

    const beginDrag = (point) => {
      if (state.focus.active) closeFocus();
      state.dragging = true;
      canvas.style.cursor = "grabbing";
      setSource(point.x, point.y, false);
    };

    const finish = () => {
      if (state.dragRaf) {
        cancelAnimationFrame(state.dragRaf);
        state.dragRaf = 0;
      }
      if (pendingRay) {
        const ray = pendingRay;
        pendingRay = null;
        state.dragging = false;
        state.hoverRay = null;
        canvas.style.cursor = "pointer";
        selectFocusRay(ray);
        return;
      }
      if (!state.dragging) return;
      state.dragging = false;
      state.preview = null;
      canvas.style.cursor = "crosshair";
      traceState(state.rays, state.depth, true);
    };

    canvas.addEventListener("pointerdown", (event) => {
      const point = pointFromEvent(event);
      if (state.drawing) {
        if (state.drawPoints.length >= 3) {
          const first = state.drawPoints[0];
          if (Math.hypot(point.x - first.x, point.y - first.y) < 8) {
            finishCustomDrawing();
            return;
          }
        }
        state.drawPoints.push({ x: point.x, y: point.y });
        const rect = canvas.getBoundingClientRect();
        state.drawScreenPoints.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
        drawCustomPreview();
        return;
      }
      if (!E.pointInPolygon(state.room, point.x, point.y) || E.pointInObstacle(state.obstacles, point.x, point.y)) return;
      canvas.setPointerCapture(event.pointerId);
      pointerStart = { x: event.clientX, y: event.clientY };
      pointerMoved = false;
      const source = sourceScreen(event);
      if (Math.hypot(event.clientX - source.x, event.clientY - source.y) < 24) {
        if (state.focus.active) closeFocus();
        state.dragging = true;
        canvas.style.cursor = "grabbing";
        return;
      }
      if (state.focus.active) {
        const focus = state.focus;
        window.cancelAnimationFrame(focus.raf);
        window.clearTimeout(focus.timer);
        if (focus.phase === "travel" && focus.current < focus.hits.length) {
          focus.front = focus.hits[focus.current].distance;
          focus.phase = "pause";
          showFocusMath(focus.current);
          drawLab();
          focus.timer = window.setTimeout(advanceFocus, 1800);
        } else {
          advanceFocus();
        }
        return;
      }
      const ray = rayAtEvent(event);
      if (ray) {
        pendingRay = ray;
        state.hoverRay = ray;
        return;
      }
      beginDrag(point);
    });

    canvas.addEventListener("pointermove", (event) => {
      if (state.drawing) {
        state.drawHover = pointFromEvent(event);
        drawCustomPreview();
        return;
      }
      if (pendingRay) {
        const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
        if (moved > 5) {
          pendingRay = null;
          beginDrag(pointFromEvent(event));
        }
        return;
      }
      if (state.dragging) {
        const point = pointFromEvent(event);
        if (E.pointInPolygon(state.room, point.x, point.y)) setSource(point.x, point.y, false);
        return;
      }
      const ray = rayAtEvent(event);
      if (ray !== state.hoverRay) {
        state.hoverRay = ray;
        canvas.style.cursor = ray ? "pointer" : "crosshair";
        drawLab();
      }
    });

    canvas.addEventListener("pointerup", finish);
    canvas.addEventListener("pointercancel", finish);
    canvas.addEventListener("pointerleave", () => {
      if (state.dragging) {
        finish();
        return;
      }
      if (pendingRay) {
        pendingRay = null;
        return;
      }
      if (state.hoverRay) {
        state.hoverRay = null;
        drawLab();
      }
    });
  }

  function bindReflection() {
    const canvas = $("#reflection-canvas");
    if (!canvas) return;
    const move = (event) => {
      const rect = canvas.getBoundingClientRect();
      state.reflectionX = event.clientX - rect.left;
      drawReflection();
    drawCircles();
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", move);
  }

  function bindControls() {
    $$(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (chip.dataset.shape === "custom") startCustomDrawing();
        else setShape(chip.dataset.shape);
      });
    });
    const drawFinish = $("#draw-finish");
    if (drawFinish) drawFinish.addEventListener("click", finishCustomDrawing);
    const drawUndo = $("#draw-undo");
    if (drawUndo) drawUndo.addEventListener("click", () => {
      state.drawPoints.pop();
      state.drawScreenPoints.pop();
      drawCustomPreview();
    });
    const drawCancel = $("#draw-cancel");
    if (drawCancel) drawCancel.addEventListener("click", cancelCustomDrawing);
    const random = $("#source-random");
    if (random) random.addEventListener("click", randomSource);
    const center = $("#source-center");
    if (center) center.addEventListener("click", centerSource);
    const pause = $("#beam-pause");
    if (pause) pause.addEventListener("click", toggleBeamPause);
    const reset = $("#lab-reset");
    if (reset) reset.addEventListener("click", () => setShape(state.shape));
    const play = $("#beam-play");
    if (play) play.addEventListener("click", () => startBeam(4500 / state.speed, false));

    const rays = $("#lab-rays");
    if (rays) {
      updateRange(rays);
      rays.addEventListener("input", () => {
        state.rays = Number(rays.value);
        $("#lab-rays-value").textContent = String(state.rays);
        updateRange(rays);
        scheduleTrace(false);
      });
      rays.addEventListener("change", () => traceState(state.rays, state.depth, true));
    }
    const depth = $("#lab-depth");
    if (depth) {
      updateRange(depth);
      depth.addEventListener("input", () => {
        state.depth = Number(depth.value);
        $("#lab-depth-value").textContent = String(state.depth);
        updateRange(depth);
        scheduleTrace(false);
      });
      depth.addEventListener("change", () => traceState(state.rays, state.depth, true));
    }

    const speed = $("#lab-speed");
    if (speed) {
      updateRange(speed);
      speed.addEventListener("input", () => {
        state.speed = Math.max(0.1, Number(speed.value));
        const label = $("#lab-speed-value");
        if (label) label.textContent = state.speed.toFixed(1) + "×";
        updateRange(speed);
      });
    }
    const penroseReplay = $("#penrose-replay");
    if (penroseReplay) penroseReplay.addEventListener("click", startPenroseBeam);
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (state.drawing) {
          event.preventDefault();
          cancelCustomDrawing();
        } else if (state.focus.active) {
          event.preventDefault();
          closeFocus();
        }
        return;
      }
      if (state.drawing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        state.drawPoints.pop();
        state.drawScreenPoints.pop();
        drawCustomPreview();
        return;
      }
      if (state.drawing && event.key === "Enter") {
        event.preventDefault();
        finishCustomDrawing();
      }
    });
  }

  function initReveal() {
    const nodes = $$(".reveal");
    if (!("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    nodes.forEach((node) => observer.observe(node));
    window.setTimeout(() => nodes.forEach((node) => node.classList.add("is-visible")), 2500);
  }

  function setDebug(message) {
    const node = $("#debug");
    if (node) {
      node.hidden = false;
      node.textContent = message;
    }
  }

  window.addEventListener("error", (event) => {
    setDebug("ERROR: " + event.message);
    document.title = "ERR: " + event.message;
  });

  function resizeAll() {
    drawHero(hero.beam.running ? hero.beam.front : null);
    drawPenroseSection(penrose.beam.running ? penrose.beam.front : null);
    drawReflection();
    drawCircles();
    drawLab();
  }

  function circleIntersection(px, py, dx, dy, radius) {
    const b = 2 * (px * dx + py * dy);
    const c = px * px + py * py - radius * radius;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const t = (-b + root) / 2;
    return t > 1e-6 ? t : null;
  }

  const circleRoom = null;
  const circleObstacles = [
    { x: -62, y: -28, r: 14 },
    { x: -35, y: 30, r: 10 },
    { x: 5, y: -35, r: 18 },
    { x: 32, y: 22, r: 16 },
    { x: 63, y: -18, r: 8 },
    { x: -5, y: 5, r: 7 },
  ];
  const circleState = { source: { x: -82, y: 48 }, dragging: false, result: null };

  function circleView(canvas) {
    const { ctx, w, h } = fitCanvas(canvas);
    const room = E.makeRectangle(200, 140);
    return { ctx, w, h, room, view: viewFor(room, w, h, 0, 1) };
  }

  function drawCircles() {
    const canvas = $("#circles-canvas");
    if (!canvas) return;
    const { ctx, w, h } = fitCanvas(canvas);
    const room = E.makeRectangle(200, 140);
    const view = viewFor(room, w, h, 0, 1);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#08090e";
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    tracePath(ctx, room, view);
    ctx.closePath();
    ctx.fillStyle = "rgba(13, 16, 24, 0.96)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 245, 240, 0.8)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (const circle of circleObstacles) {
      const [cx, cy] = view.toScreen([circle.x, circle.y]);
      ctx.beginPath();
      ctx.arc(cx, cy, circle.r * view.scale, 0, TAU);
      ctx.fillStyle = "#050507";
      ctx.fill();
      ctx.strokeStyle = "rgba(245, 245, 240, 0.8)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const result = E.traceWithObstacles(room, circleState.source, circleObstacles, { rays: 80, depth: 8 });
    circleState.result = result;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = "rgba(255, 222, 150, 0.11)";
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const path of result.paths) {
      path.forEach((point, index) => {
        const [x, y] = view.toScreen(point);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
    }
    ctx.stroke();
    ctx.restore();
    const grid = new E.CoverageGrid(room, 110, circleObstacles);
    for (const segment of result.segments) grid.markSegment(segment[0], segment[1], segment[2], segment[3]);
    const stats = grid.finish();
    const coverage = stats.coverage * 100;
    const coverageNode = $("#circles-coverage");
    if (coverageNode) coverageNode.textContent = coverage.toFixed(1) + "%";
    const shadowNode = $("#circles-shadow");
    if (shadowNode) shadowNode.textContent = (100 - coverage).toFixed(1) + "%";
    const [sx, sy] = view.toScreen([circleState.source.x, circleState.source.y]);
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 26);
    glow.addColorStop(0, "rgba(255, 249, 220, 0.95)");
    glow.addColorStop(0.16, "rgba(255, 220, 140, 0.42)");
    glow.addColorStop(1, "rgba(255, 200, 90, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#fff5cf";
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, TAU);
    ctx.fill();
  }

  function findDarkSource() {
    const room = E.makeRectangle(200, 140);
    let best = { coverage: 1, x: circleState.source.x, y: circleState.source.y };
    for (let y = -56; y <= 56; y += 28) {
      for (let x = -86; x <= 86; x += 29) {
        if (!E.pointInPolygon(room, x, y) || E.pointInObstacle(circleObstacles, x, y)) continue;
        const result = E.traceWithObstacles(room, { x, y }, circleObstacles, { rays: 100, depth: 8 });
        const grid = new E.CoverageGrid(room, 70, circleObstacles);
        for (const segment of result.segments) grid.markSegment(segment[0], segment[1], segment[2], segment[3]);
        const stats = grid.finish();
        if (stats.coverage < best.coverage) best = { coverage: stats.coverage, x, y };
      }
    }
    circleState.source = { x: best.x, y: best.y };
    drawCircles();
  }

  function bindCircles() {
    const canvas = $("#circles-canvas");
    if (!canvas) return;
    const update = (event) => {
      const rect = canvas.getBoundingClientRect();
      const room = E.makeRectangle(200, 140);
      const view = viewFor(room, rect.width, rect.height, 0, 1);
      const x = (event.clientX - rect.left - view.ox) / view.scale;
      const y = (view.oy - (event.clientY - rect.top)) / view.scale;
      if (!E.pointInPolygon(room, x, y) || E.pointInObstacle(circleObstacles, x, y)) return;
      circleState.source = { x, y };
      drawCircles();
    };
    canvas.addEventListener("pointerdown", (event) => {
      canvas.setPointerCapture(event.pointerId);
      circleState.dragging = true;
      update(event);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (circleState.dragging) update(event);
    });
    canvas.addEventListener("pointerup", () => { circleState.dragging = false; });
    canvas.addEventListener("pointercancel", () => { circleState.dragging = false; });
    const search = $("#circles-search");
    if (search) search.addEventListener("click", findDarkSource);
  }

  function init() {
    state.room = E.makePenrose(1);
    state.walls = E.penroseWalls();
    state.grid = new E.CoverageGrid(state.room, 260);
    state.source = { x: 0, y: 0 };

    initHero();
    initPenroseSection();
    initReveal();
    const navToggle = $("#nav-toggle");
    if (navToggle) {
      const nav = document.querySelector(".nav");
      const closeNav = () => {
        if (!nav) return;
        nav.classList.remove("nav-open");
        navToggle.setAttribute("aria-expanded", "false");
      };
      navToggle.addEventListener("click", () => {
        if (!nav) return;
        const open = nav.classList.toggle("nav-open");
        navToggle.setAttribute("aria-expanded", String(open));
      });
      $$(".nav-links a").forEach((link) => link.addEventListener("click", closeNav));
    }
    bindLab();
    bindReflection();
    bindCircles();
    bindFocusControls();
    bindControls();
    drawReflection();
    drawCircles();
    traceState(state.rays, state.depth, true);
    if (touchMode()) {
      const focusHint = $("#lab-focus-hint");
      if (focusHint) focusHint.textContent = "коснитесь луча — разбор";
      const reflectionNote = document.querySelector("#reflection .section-note");
      if (reflectionNote) {
        reflectionNote.textContent = "Угол падения равен углу отражения. Проведите пальцем по зеркалу — траектория и векторы перестроятся.";
      }
    }

    window.addEventListener("resize", () => {
      window.clearTimeout(state.resizeTimer);
      state.resizeTimer = window.setTimeout(resizeAll, 120);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();




































































































