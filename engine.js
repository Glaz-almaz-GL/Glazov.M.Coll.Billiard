(function (global) {
  "use strict";

  const TAU = Math.PI * 2;
  const EPS = 1e-7;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function makePenrose(k) {
    k = clamp(k === undefined ? 1 : k, 0, 1);
    const outer = 40 + 10 * k;
    const small = 5 * k;
    const points = [];
    const push = (x, y) => {
      const last = points[points.length - 1];
      if (!last || Math.hypot(x - last[0], y - last[1]) > EPS) points.push([x, y]);
    };

    push(-40, -10);
    push(-40, -2);
    push(-outer, -2);
    push(-outer, -10);
    for (let i = 1; i <= 72; i += 1) {
      const t = Math.PI + Math.PI * i / 72;
      push(outer * Math.cos(t), -10 + 30 * Math.sin(t));
    }
    push(outer, -2);
    push(40, -2);
    push(40, -10);
    if (small > 1e-6) {
      for (let i = 1; i <= 24; i += 1) {
        const t = -Math.PI / 2 - Math.PI * i / 24;
        push(40 + small * Math.cos(t), 10 * Math.sin(t));
      }
    }
    push(40, 2);
    push(outer, 2);
    push(outer, 10);
    for (let i = 1; i <= 72; i += 1) {
      const t = Math.PI * i / 72;
      push(outer * Math.cos(t), 10 + 30 * Math.sin(t));
    }
    push(-outer, 2);
    push(-40, 2);
    push(-40, 10);
    if (small > 1e-6) {
      for (let i = 1; i <= 24; i += 1) {
        const t = Math.PI / 2 - Math.PI * i / 24;
        push(-40 + small * Math.cos(t), 10 * Math.sin(t));
      }
    }
    if (Math.hypot(points[0][0] - points[points.length - 1][0],
                   points[0][1] - points[points.length - 1][1]) < EPS) {
      points.pop();
    }
    return points;
  }

  function makeRectangle(width, height) {
    width = width || 100;
    height = height || 70;
    const hw = width / 2;
    const hh = height / 2;
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  }

  function makeCircle(radius, count) {
    radius = radius || 40;
    count = count || 180;
    const points = [];
    for (let i = 0; i < count; i += 1) {
      const t = TAU * i / count;
      points.push([radius * Math.cos(t), radius * Math.sin(t)]);
    }
    return points;
  }

  function makeEllipse(rx, ry, count) {
    rx = rx || 50;
    ry = ry || 35;
    count = count || 180;
    const points = [];
    for (let i = 0; i < count; i += 1) {
      const t = TAU * i / count;
      points.push([rx * Math.cos(t), ry * Math.sin(t)]);
    }
    return points;
  }

  function parseSvgPath(path) {
    const tokens = path.trim().split(/\s+/);
    let index = 0;
    let x = 0;
    let y = 0;
    const points = [];
    while (index < tokens.length) {
      const command = tokens[index++];
      if (command === "M") {
        x = Number(tokens[index++]);
        y = Number(tokens[index++]);
        points.push([x, y]);
      } else if (command === "h") {
        x += Number(tokens[index++]);
        points.push([x, y]);
      } else if (command === "v") {
        y += Number(tokens[index++]);
        points.push([x, y]);
      } else if (command === "l") {
        x += Number(tokens[index++]);
        y += Number(tokens[index++]);
        points.push([x, y]);
      } else if (command !== "Z" && command !== "z") {
        throw new Error("Unsupported path command: " + command);
      }
    }
    if (points.length > 1) {
      const first = points[0];
      const last = points[points.length - 1];
      if (first[0] === last[0] && first[1] === last[1]) points.pop();
    }
    return points;
  }

  const TOKARSKY_PATH =
    "M 0 20 h 10 v 10 h 10 v 10 l 10 -10 h 10 v 10 l 10 -10 h 10 v 10 l 10 -10 v -10 h 10 v -10 h -10 " +
    "l -10 -10 v 10 h -10 v 10 h -20 v -10 h -10 v -10 h -10 v 10 Z";
  const CASTRO_PATH =
    "M 0 20 l 10 10 h 10 v 10 l 10 -10 l 10 10 v -10 h 10 l 10 10 v -10 h 10 l 10 -10 h -10 v -10 " +
    "l -10 -10 v 10 h -10 v 10 h -20 v -10 h -10 v -10 l -10 10 v 10 Z";

  function makeTokarsky() {
    return parseSvgPath(TOKARSKY_PATH);
  }

  function makeCastro() {
    return parseSvgPath(CASTRO_PATH);
  }

  function makeCross(halfLength, halfWidth) {
    const length = halfLength || 38;
    const width = halfWidth || 12;
    return [
      [-width, -length], [width, -length], [width, -width], [length, -width],
      [length, width], [width, width], [width, length], [-width, length],
      [-width, width], [-length, width], [-length, -width], [-width, -width],
    ];
  }

  function makeStar(points, outer, inner) {
    const count = points || 5;
    const outerRadius = outer || 52;
    const innerRadius = inner || 23;
    const polygon = [];
    for (let index = 0; index < count * 2; index += 1) {
      const radius = index % 2 === 0 ? outerRadius : innerRadius;
      const angle = -Math.PI / 2 + index * Math.PI / count;
      polygon.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
    return polygon;
  }

  function makeUshapedRoom() {
    return [
      [-40, -30], [40, -30], [40, 30], [25, 30], [25, -15],
      [-25, -15], [-25, 30], [-40, 30],
    ];
  }

  function makeHeart(scale) {
    const size = scale || 2.3;
    const points = [];
    for (let i = 0; i < 180; i += 1) {
      const t = TAU * i / 180;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      points.push([x * size, y * size]);
    }
    return points;
  }

  function makeKeyholeRoom() {
    const width = 4;
    const radius = 30;
    const top = 86;
    const junction = Math.sqrt(radius * radius - width * width);
    const start = Math.atan2(junction, -width);
    const end = Math.atan2(junction, width) + TAU;
    const points = [[-width, top], [-width, junction]];
    for (let i = 1; i <= 120; i += 1) {
      const angle = start + (end - start) * i / 120;
      points.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
    points.push([width, junction], [width, top]);
    return points;
  }

  function makeBlobRoom() {
    const points = [];
    for (let i = 0; i < 180; i += 1) {
      const angle = TAU * i / 180;
      const radius = 35 + 11 * Math.cos(5 * angle) + 7 * Math.sin(3 * angle) - 5 * Math.cos(2 * angle);
      points.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
    return points;
  }

  function makeSpiralRoom(turns, base, growth, width) {
    const revolutions = turns || 2.2;
    const inner = base || 12;
    const step = growth || 11;
    const thickness = width || 13;
    const count = 260;
    const left = [];
    const right = [];
    for (let i = 0; i <= count; i += 1) {
      const theta = revolutions * TAU * i / count;
      const radius = inner + step * theta;
      left.push([(radius + thickness / 2) * Math.cos(theta), (radius + thickness / 2) * Math.sin(theta)]);
      right.push([(radius - thickness / 2) * Math.cos(theta), (radius - thickness / 2) * Math.sin(theta)]);
    }
    return left.concat(right.reverse());
  }

  function makeCombRoom() {
    const points = [[-70, -45], [70, -45], [70, 45], [56, 45], [56, 12], [42, 12], [42, 45],
      [28, 45], [28, 12], [14, 12], [14, 45], [0, 45], [0, 12], [-14, 12], [-14, 45],
      [-28, 45], [-28, 12], [-42, 12], [-42, 45], [-56, 45], [-56, 12], [-70, 12]];
    return points;
  }

  function makeRingRoom() {
    const outer = 62;
    const inner = 48;
    const gap = 0.12;
    const start = -Math.PI / 2 + gap;
    const end = 3 * Math.PI / 2 - gap;
    const points = [];
    for (let i = 0; i <= 180; i += 1) {
      const angle = start + (end - start) * i / 180;
      points.push([outer * Math.cos(angle), outer * Math.sin(angle)]);
    }
    for (let i = 180; i >= 0; i -= 1) {
      const angle = start + (end - start) * i / 180;
      points.push([inner * Math.cos(angle), inner * Math.sin(angle)]);
    }
    return points;
  }

  function makeKochSnowflake(level, radius) {
    const depth = Math.max(1, Math.min(5, level || 3));
    const size = radius || 58;
    let points = [
      [size * Math.cos(-Math.PI / 2), size * Math.sin(-Math.PI / 2)],
      [size * Math.cos(Math.PI / 6), size * Math.sin(Math.PI / 6)],
      [size * Math.cos(5 * Math.PI / 6), size * Math.sin(5 * Math.PI / 6)],
    ];
    for (let iteration = 0; iteration < depth; iteration += 1) {
      const next = [];
      for (let index = 0; index < points.length; index += 1) {
        const a = points[index];
        const b = points[(index + 1) % points.length];
        const dx = (b[0] - a[0]) / 3;
        const dy = (b[1] - a[1]) / 3;
        const p1 = [a[0] + dx, a[1] + dy];
        const p2 = [a[0] + 2 * dx, a[1] + 2 * dy];
        const apex = [
          p1[0] + dx * Math.cos(-Math.PI / 3) - dy * Math.sin(-Math.PI / 3),
          p1[1] + dx * Math.sin(-Math.PI / 3) + dy * Math.cos(-Math.PI / 3),
        ];
        next.push(a, p1, apex, p2);
      }
      points = next;
    }
    return points;
  }

  function makeStarRoom(points, outer, inner) {
    return makeStar(points || 7, outer || 62, inner || 18);
  }

  function makePeaceRoom() {
    const outer = 45;
    const inner = 31;
    const gap = 0.11;
    const points = [];
    const start = -Math.PI / 2 + gap;
    const end = 3 * Math.PI / 2 - gap;
    for (let i = 0; i <= 180; i += 1) {
      const angle = start + (end - start) * i / 180;
      points.push([outer * Math.cos(angle), outer * Math.sin(angle)]);
    }
    const spokeAngles = [Math.PI / 2, 7 * Math.PI / 6, 11 * Math.PI / 6];
    for (let i = 180; i >= 0; i -= 1) {
      const angle = start + (end - start) * i / 180;
      let radius = inner;
      for (const spoke of spokeAngles) {
        let delta = Math.atan2(Math.sin(angle - spoke), Math.cos(angle - spoke));
        radius -= 22 * Math.exp(-(delta * delta) / 0.018);
      }
      points.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
    return points;
  }

  function boundsOf(points) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }

  function pointAtVertex(points, x, y, tolerance) {
    const limit = tolerance || 0.03;
    return points.some((point) => Math.hypot(point[0] - x, point[1] - y) < limit);
  }

  function edgesOf(points) {
    const edges = [];
    for (let i = 0; i < points.length; i += 1) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const length = Math.hypot(ex, ey);
      if (length < 1e-9) continue;
      edges.push({
        ax: a[0], ay: a[1], bx: b[0], by: b[1],
        nx: -ey / length, ny: ex / length, length,
      });
    }
    return edges;
  }

  function pointInPolygon(points, x, y) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
      const xi = points[i][0];
      const yi = points[i][1];
      const xj = points[j][0];
      const yj = points[j][1];
      if ((yi > y) !== (yj > y) &&
          x < (xj - xi) * (y - yi) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  function nearestHit(px, py, dx, dy, edges) {
    let best = null;
    for (const edge of edges) {
      const ex = edge.bx - edge.ax;
      const ey = edge.by - edge.ay;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((edge.ax - px) * ey - (edge.ay - py) * ex) / den;
      if (t <= 1e-8) continue;
      const u = ((edge.ax - px) * dy - (edge.ay - py) * dx) / den;
      if (u < -1e-8 || u > 1 + 1e-8) continue;
      const qx = px + dx * t;
      const qy = py + dy * t;
      const vertex = Math.hypot(qx - edge.ax, qy - edge.ay) < 0.01 ||
        Math.hypot(qx - edge.bx, qy - edge.by) < 0.01;
      if (!best || t < best.t) best = { t, edge, vertex };
    }
    return best;
  }

  function trace(room, source, options) {
    options = options || {};
    const rays = options.rays || 800;
    const depth = options.depth || 40;
    const edges = edgesOf(room);
    const paths = [];
    const segments = [];
    for (let i = 0; i < rays; i += 1) {
      const angle = (options.angleOffset || 0) + TAU * i / rays;
      let px = source.x;
      let py = source.y;
      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      const path = [[px, py]];
      for (let d = 0; d < depth; d += 1) {
        const hit = nearestHit(px, py, dx, dy, edges);
        if (!hit) break;
        const qx = px + dx * hit.t;
        const qy = py + dy * hit.t;
        if (!pointInPolygon(room, (px + qx) / 2, (py + qy) / 2)) break;
        path.push([qx, qy]);
        segments.push([px, py, qx, qy]);
        if (hit.vertex || pointAtVertex(room, qx, qy, 0.03)) break;
        const dot = dx * hit.edge.nx + dy * hit.edge.ny;
        dx -= 2 * dot * hit.edge.nx;
        dy -= 2 * dot * hit.edge.ny;
        const norm = Math.hypot(dx, dy) || 1;
        dx /= norm;
        dy /= norm;
        if (!pointInPolygon(room, qx + dx * 1e-4, qy + dy * 1e-4)) break;
        px = qx + dx * 1e-6;
        py = qy + dy * 1e-6;
      }
      paths.push(path);
    }
    return { paths, segments, edges };
  }

  function penroseWalls() {
    const walls = [];
    const line = (ax, ay, bx, by) => {
      const ex = bx - ax;
      const ey = by - ay;
      const length = Math.hypot(ex, ey);
      if (length < 1e-9) return;
      walls.push({ type: "line", ax, ay, bx, by, nx: -ey / length, ny: ex / length, length });
    };
    const arc = (cx, cy, rx, ry, a0, a1) => {
      walls.push({ type: "arc", cx, cy, rx, ry, a0, a1 });
    };

    line(-40, -10, -40, -2);
    line(-40, -2, -50, -2);
    line(-50, -2, -50, -10);
    arc(0, -10, 50, 30, Math.PI, TAU);
    line(50, -10, 50, -2);
    line(50, -2, 40, -2);
    line(40, -2, 40, -10);
    arc(40, 0, 5, 10, -Math.PI / 2, -3 * Math.PI / 2);
    line(40, 10, 40, 2);
    line(40, 2, 50, 2);
    line(50, 2, 50, 10);
    arc(0, 10, 50, 30, 0, Math.PI);
    line(-50, 10, -50, 2);
    line(-50, 2, -40, 2);
    line(-40, 2, -40, 10);
    arc(-40, 0, 5, 10, Math.PI / 2, -Math.PI / 2);
    return walls;
  }

  function angleInArc(theta, a0, a1) {
    const lo = Math.min(a0, a1);
    const hi = Math.max(a0, a1);
    let t = theta;
    while (t < lo) t += TAU;
    while (t > hi) t -= TAU;
    return t >= lo - 1e-9 && t <= hi + 1e-9;
  }

  function nearestHitWalls(px, py, dx, dy, walls) {
    let best = null;
    for (const wall of walls) {
      if (wall.type === "line") {
        const ex = wall.bx - wall.ax;
        const ey = wall.by - wall.ay;
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((wall.ax - px) * ey - (wall.ay - py) * ex) / den;
        const u = ((wall.ax - px) * dy - (wall.ay - py) * dx) / den;
        if (t > 1e-8 && u >= -1e-8 && u <= 1 + 1e-8) {
          if (!best || t < best.t) best = { t, nx: wall.nx, ny: wall.ny };
        }
      } else {
        const pxr = (px - wall.cx) / wall.rx;
        const pyr = (py - wall.cy) / wall.ry;
        const dxr = dx / wall.rx;
        const dyr = dy / wall.ry;
        const a = dxr * dxr + dyr * dyr;
        const b = 2 * (pxr * dxr + pyr * dyr);
        const c = pxr * pxr + pyr * pyr - 1;
        const disc = b * b - 4 * a * c;
        if (disc < 0) continue;
        const root = Math.sqrt(disc);
        for (const t of [(-b - root) / (2 * a), (-b + root) / (2 * a)]) {
          if (t <= 1e-8) continue;
          const x = px + dx * t;
          const y = py + dy * t;
          const theta = Math.atan2((y - wall.cy) / wall.ry, (x - wall.cx) / wall.rx);
          if (!angleInArc(theta, wall.a0, wall.a1)) continue;
          const nx = (x - wall.cx) / (wall.rx * wall.rx);
          const ny = (y - wall.cy) / (wall.ry * wall.ry);
          const length = Math.hypot(nx, ny);
          if (!best || t < best.t) best = { t, nx: nx / length, ny: ny / length };
        }
      }
    }
    return best;
  }

  function traceWalls(source, walls, rays, depth, angleOffset) {
    const segments = [];
    const paths = [];
    for (let i = 0; i < rays; i += 1) {
      const angle = (angleOffset || 0) + TAU * i / rays;
      let px = source.x;
      let py = source.y;
      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      const path = [[px, py]];
      for (let d = 0; d < depth; d += 1) {
        const hit = nearestHitWalls(px, py, dx, dy, walls);
        if (!hit) break;
        const qx = px + dx * hit.t;
        const qy = py + dy * hit.t;
        path.push([qx, qy]);
        segments.push([px, py, qx, qy]);
        const dot = dx * hit.nx + dy * hit.ny;
        dx -= 2 * dot * hit.nx;
        dy -= 2 * dot * hit.ny;
        const norm = Math.hypot(dx, dy) || 1;
        dx /= norm;
        dy /= norm;
        px = qx + dx * 1e-6;
        py = qy + dy * 1e-6;
      }
      paths.push(path);
    }
    return { paths, segments };
  }

  function pointInObstacle(obstacle, x, y) {
    if (!obstacle) return false;
    if (Array.isArray(obstacle)) return obstacle.some((item) => pointInObstacle(item, x, y));
    return (x - obstacle.x) ** 2 + (y - obstacle.y) ** 2 <= obstacle.r ** 2;
  }

  function nearestCirclesHit(px, py, dx, dy, obstacles) {
    let best = null;
    for (const obstacle of obstacles) {
      const hit = nearestCircleHit(px, py, dx, dy, obstacle);
      if (hit && (!best || hit.t < best.t)) best = hit;
    }
    return best;
  }

  function traceWithObstacles(room, source, obstacles, options) {
    options = options || {};
    const rays = options.rays || 800;
    const depth = options.depth || 40;
    const edges = edgesOf(room);
    const paths = [];
    const segments = [];
    for (let i = 0; i < rays; i += 1) {
      const angle = (options.angleOffset || 0) + TAU * i / rays;
      let px = source.x;
      let py = source.y;
      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      const path = [[px, py]];
      for (let d = 0; d < depth; d += 1) {
        const wallHit = nearestHit(px, py, dx, dy, edges);
        const circleHit = nearestCirclesHit(px, py, dx, dy, obstacles);
        let hit = null;
        let nx = 0;
        let ny = 0;
        if (wallHit && (!circleHit || wallHit.t < circleHit.t)) {
          hit = { t: wallHit.t };
          nx = wallHit.edge.nx;
          ny = wallHit.edge.ny;
        } else if (circleHit) {
          hit = { t: circleHit.t };
          nx = circleHit.nx;
          ny = circleHit.ny;
        }
        if (!hit) break;
        const qx = px + dx * hit.t;
        const qy = py + dy * hit.t;
        if (!pointInPolygon(room, (px + qx) / 2, (py + qy) / 2) ||
            pointInObstacle(obstacles, (px + qx) / 2, (py + qy) / 2)) break;
        path.push([qx, qy]);
        segments.push([px, py, qx, qy]);
        if (wallHit && wallHit.vertex) break;
        const dot = dx * nx + dy * ny;
        dx -= 2 * dot * nx;
        dy -= 2 * dot * ny;
        const norm = Math.hypot(dx, dy) || 1;
        dx /= norm;
        dy /= norm;
        if (!pointInPolygon(room, qx + dx * 1e-4, qy + dy * 1e-4) ||
            pointInObstacle(obstacles, qx + dx * 1e-4, qy + dy * 1e-4)) break;
        px = qx + dx * 1e-6;
        py = qy + dy * 1e-6;
      }
      paths.push(path);
    }
    return { paths, segments };
  }

  function nearestCircleHit(px, py, dx, dy, obstacle) {
    const ox = px - obstacle.x;
    const oy = py - obstacle.y;
    const b = 2 * (ox * dx + oy * dy);
    const c = ox * ox + oy * oy - obstacle.r * obstacle.r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    for (const t of [(-b - root) / 2, (-b + root) / 2]) {
      if (t <= 1e-8) continue;
      const x = px + dx * t;
      const y = py + dy * t;
      return {
        t,
        nx: (x - obstacle.x) / obstacle.r,
        ny: (y - obstacle.y) / obstacle.r,
      };
    }
    return null;
  }

  function traceWithObstacle(room, source, obstacle, options) {
    options = options || {};
    const rays = options.rays || 800;
    const depth = options.depth || 40;
    const edges = edgesOf(room);
    const paths = [];
    const segments = [];
    for (let i = 0; i < rays; i += 1) {
      const angle = (options.angleOffset || 0) + TAU * i / rays;
      let px = source.x;
      let py = source.y;
      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      const path = [[px, py]];
      for (let d = 0; d < depth; d += 1) {
        const wallHit = nearestHit(px, py, dx, dy, edges);
        const circleHit = nearestCircleHit(px, py, dx, dy, obstacle);
        let hit = null;
        let nx = 0;
        let ny = 0;
        if (wallHit && (!circleHit || wallHit.t < circleHit.t)) {
          hit = { t: wallHit.t };
          nx = wallHit.edge.nx;
          ny = wallHit.edge.ny;
        } else if (circleHit) {
          hit = { t: circleHit.t };
          nx = circleHit.nx;
          ny = circleHit.ny;
        }
        if (!hit) break;
        const qx = px + dx * hit.t;
        const qy = py + dy * hit.t;
        if (!pointInPolygon(room, (px + qx) / 2, (py + qy) / 2) ||
            pointInObstacle(obstacle, (px + qx) / 2, (py + qy) / 2)) break;
        path.push([qx, qy]);
        segments.push([px, py, qx, qy]);
        if (wallHit && wallHit.vertex) break;
        const dot = dx * nx + dy * ny;
        dx -= 2 * dot * nx;
        dy -= 2 * dot * ny;
        const norm = Math.hypot(dx, dy) || 1;
        dx /= norm;
        dy /= norm;
        if (!pointInPolygon(room, qx + dx * 1e-4, qy + dy * 1e-4) ||
            pointInObstacle(obstacle, qx + dx * 1e-4, qy + dy * 1e-4)) break;
        px = qx + dx * 1e-6;
        py = qy + dy * 1e-6;
      }
      paths.push(path);
    }
    return { paths, segments };
  }

  function traceRayWithObstacle(room, source, obstacle, angle, depth) {
    const edges = edgesOf(room);
    let px = source.x;
    let py = source.y;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    const path = [[px, py]];
    const segments = [];
    const hits = [];
    let total = 0;
    for (let index = 0; index < (depth || 12); index += 1) {
      const wallHit = nearestHit(px, py, dx, dy, edges);
      const circleHit = nearestCircleHit(px, py, dx, dy, obstacle);
      let hit = null;
      let nx = 0;
      let ny = 0;
      if (wallHit && (!circleHit || wallHit.t < circleHit.t)) {
        hit = { t: wallHit.t };
        nx = wallHit.edge.nx;
        ny = wallHit.edge.ny;
      } else if (circleHit) {
        hit = { t: circleHit.t };
        nx = circleHit.nx;
        ny = circleHit.ny;
      }
      if (!hit) break;
      const qx = px + dx * hit.t;
      const qy = py + dy * hit.t;
      const dot = dx * nx + dy * ny;
      const rx = dx - 2 * dot * nx;
      const ry = dy - 2 * dot * ny;
      path.push([qx, qy]);
      segments.push([px, py, qx, qy]);
      hits.push({ x: qx, y: qy, nx, ny, dx, dy, dot, rx, ry, index, distance: total + hit.t });
      if (!walls && (hit.vertex || pointAtVertex(room, qx, qy, 0.03))) break;
      total += hit.t;
      dx = rx;
      dy = ry;
      const norm = Math.hypot(dx, dy) || 1;
      dx /= norm;
      dy /= norm;
      if (!pointInPolygon(room, qx + dx * 1e-4, qy + dy * 1e-4) ||
          pointInObstacle(obstacle, qx + dx * 1e-4, qy + dy * 1e-4)) break;
      px = qx + dx * 1e-6;
      py = qy + dy * 1e-6;
    }
    return { path, segments, hits };
  }

  function traceRayWithObstacles(room, source, obstacles, angle, depth) {
    let px = source.x;
    let py = source.y;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    const path = [[px, py]];
    const segments = [];
    const hits = [];
    let total = 0;
    for (let index = 0; index < (depth || 12); index += 1) {
      const wallHit = nearestHit(px, py, dx, dy, edgesOf(room));
      const circleHit = nearestCirclesHit(px, py, dx, dy, obstacles);
      let hit = null; let nx = 0; let ny = 0;
      if (wallHit && (!circleHit || wallHit.t < circleHit.t)) { hit = { t: wallHit.t }; nx = wallHit.edge.nx; ny = wallHit.edge.ny; }
      else if (circleHit) { hit = { t: circleHit.t }; nx = circleHit.nx; ny = circleHit.ny; }
      if (!hit) break;
      const qx = px + dx * hit.t; const qy = py + dy * hit.t;
      if (!pointInPolygon(room, (px + qx) / 2, (py + qy) / 2) || pointInObstacle(obstacles, (px + qx) / 2, (py + qy) / 2)) break;
      const dot = dx * nx + dy * ny; const rx = dx - 2 * dot * nx; const ry = dy - 2 * dot * ny;
      path.push([qx, qy]); segments.push([px, py, qx, qy]);
      hits.push({ x: qx, y: qy, nx, ny, dx, dy, dot, rx, ry, index, distance: total + hit.t });
      if (wallHit && wallHit.vertex) break;
      total += hit.t; px = qx + rx * 1e-6; py = qy + ry * 1e-6; dx = rx; dy = ry;
    }
    return { path, segments, hits };
  }

  function traceRayWalls(source, walls, angle, depth) {
    let px = source.x;
    let py = source.y;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    const path = [[px, py]];
    const segments = [];
    const hits = [];
    let total = 0;
    for (let index = 0; index < (depth || 12); index += 1) {
      const hit = nearestHitWalls(px, py, dx, dy, walls);
      if (!hit) break;
      const qx = px + dx * hit.t;
      const qy = py + dy * hit.t;
      const dot = dx * hit.nx + dy * hit.ny;
      const rx = dx - 2 * dot * hit.nx;
      const ry = dy - 2 * dot * hit.ny;
      path.push([qx, qy]);
      segments.push([px, py, qx, qy]);
      hits.push({ x: qx, y: qy, nx: hit.nx, ny: hit.ny, dx, dy, dot, rx, ry, index, distance: total + hit.t });
      total += hit.t;
      dx = rx;
      dy = ry;
      const norm = Math.hypot(dx, dy) || 1;
      dx /= norm;
      dy /= norm;
      px = qx + dx * 1e-6;
      py = qy + dy * 1e-6;
    }
    return { path, segments, hits };
  }

  function traceRay(room, source, angle, depth, walls) {
    const edges = walls ? null : edgesOf(room);
    let px = source.x;
    let py = source.y;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    const path = [[px, py]];
    const segments = [];
    const hits = [];
    let total = 0;
    for (let d = 0; d < (depth || 12); d += 1) {
      const hit = walls
        ? nearestHitWalls(px, py, dx, dy, walls)
        : nearestHit(px, py, dx, dy, edges);
      if (!hit) break;
      const nx = walls ? hit.nx : hit.edge.nx;
      const ny = walls ? hit.ny : hit.edge.ny;
      const qx = px + dx * hit.t;
      const qy = py + dy * hit.t;
      if (!pointInPolygon(room, (px + qx) / 2, (py + qy) / 2)) break;
      const dot = dx * nx + dy * ny;
      const rx = dx - 2 * dot * nx;
      const ry = dy - 2 * dot * ny;
      path.push([qx, qy]);
      segments.push([px, py, qx, qy]);
      hits.push({ x: qx, y: qy, nx, ny, dx, dy, dot, rx, ry, index: d, distance: total + hit.t });
      total += hit.t;
      if (!pointInPolygon(room, qx + rx * 1e-4, qy + ry * 1e-4)) break;
      dx = rx;
      dy = ry;
      const norm = Math.hypot(dx, dy) || 1;
      dx /= norm;
      dy /= norm;
      px = qx + dx * 1e-6;
      py = qy + dy * 1e-6;
    }
    return { path, segments, hits };
  }

  class CoverageGrid {
    constructor(room, resolution, obstacle) {
      this.room = room;
      this.obstacle = obstacle || null;
      this.resolution = resolution || 260;
      const bounds = boundsOf(room);
      const pad = Math.max(bounds.width, bounds.height) * 0.02;
      this.minX = bounds.minX - pad;
      this.minY = bounds.minY - pad;
      this.size = Math.max(bounds.width, bounds.height) + 2 * pad;
      this.cell = this.size / this.resolution;
      this.interior = new Uint8Array(this.resolution * this.resolution);
      this.marked = new Uint8Array(this.resolution * this.resolution);
      this.interiorCount = 0;
      for (let gy = 0; gy < this.resolution; gy += 1) {
        for (let gx = 0; gx < this.resolution; gx += 1) {
          const x = this.minX + (gx + 0.5) * this.cell;
          const y = this.minY + (gy + 0.5) * this.cell;
          if (pointInPolygon(room, x, y) && !pointInObstacle(this.obstacle, x, y)) {
            this.interior[gy * this.resolution + gx] = 1;
            this.interiorCount += 1;
          }
        }
      }
    }

    reset() {
      this.marked.fill(0);
    }

    toGrid(x, y) {
      return [
        clamp(Math.floor((x - this.minX) / this.cell), 0, this.resolution - 1),
        clamp(Math.floor((y - this.minY) / this.cell), 0, this.resolution - 1),
      ];
    }

    markSegment(ax, ay, bx, by) {
      const [gx0, gy0] = this.toGrid(ax, ay);
      const [gx1, gy1] = this.toGrid(bx, by);
      const dx = gx1 - gx0;
      const dy = gy1 - gy0;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2));
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const gx = Math.round(gx0 + dx * t);
        const gy = Math.round(gy0 + dy * t);
        if (gx >= 0 && gx < this.resolution && gy >= 0 && gy < this.resolution) {
          this.marked[gy * this.resolution + gx] = 1;
        }
      }
    }

    finish() {
      let markedCount = 0;
      const darkCells = [];
      for (let gy = 0; gy < this.resolution; gy += 1) {
        for (let gx = 0; gx < this.resolution; gx += 1) {
          const index = gy * this.resolution + gx;
          if (!this.interior[index]) continue;
          if (this.marked[index]) markedCount += 1;
          else darkCells.push([gx, gy]);
        }
      }
      const coverage = this.interiorCount ? markedCount / this.interiorCount : 0;
      return {
        coverage,
        markedCount,
        interiorCount: this.interiorCount,
        darkCells,
        resolution: this.resolution,
        minX: this.minX,
        minY: this.minY,
        size: this.size,
        cell: this.cell,
      };
    }
  }

  function coverage(room, source, options) {
    options = options || {};
    const grid = new CoverageGrid(room, options.resolution || 240);
    const result = trace(room, source, {
      rays: options.rays || 1000,
      depth: options.depth || 35,
    });
    for (const segment of result.segments) {
      grid.markSegment(segment[0], segment[1], segment[2], segment[3]);
    }
    return grid.finish();
  }

  function randomPointInRoom(room, rng, obstacle) {
    const random = rng || Math.random;
    const bounds = boundsOf(room);
    for (let i = 0; i < 200; i += 1) {
      const x = bounds.minX + random() * bounds.width;
      const y = bounds.minY + random() * bounds.height;
      if (pointInPolygon(room, x, y) && !pointInObstacle(obstacle, x, y)) return { x, y };
    }
    return { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
  }

  const api = {
    TAU,
    clamp,
    makePenrose,
    makeRectangle,
    makeCircle,
    makeEllipse,
    makeTokarsky,
    makeCastro,
    makeCross,
    makeStar,
    makeUshapedRoom,
    makeHeart,
    makeKeyholeRoom,
    makeBlobRoom,
    makePeaceRoom,
    makeKochSnowflake,
    makeStarRoom,
    makeSpiralRoom,
    makeCombRoom,
    makeRingRoom,
    parseSvgPath,
    TOKARSKY_LIGHT: [20, 20],
    TOKARSKY_DARK: [60, 20],
    CASTRO_LIGHT: [20, 20],
    CASTRO_DARK: [60, 20],
    boundsOf,
    edgesOf,
    pointInPolygon,
    trace,
    penroseWalls,
    traceWalls,
    traceRay,
    traceRayWalls,
    nearestHitWalls,
    pointInObstacle,
    traceWithObstacle,
    traceWithObstacles,
    traceRayWithObstacles,
    traceRayWithObstacle,
    CoverageGrid,
    coverage,
    randomPointInRoom,
  };

  global.BilliardEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);




















