/* Liquid Glass navigation, from the Details Vault resource "Liquid Glass" (vault:liquid-glass).
   Kept as supplied: the material tokens, the 5 x 3 sampling and the 4.5:1 density loop, the SVG rim lens
   (Chromium), the spring-driven liquid menus (400/28, 240/22, 160/25 at 1/120 s), the stagger and the gliding
   link highlight. Adapted for this site: there is no photo wallpaper behind the bar (it floats over light
   pages), so the WebGL renderer, which only bends a wallpaper photo, is not included, and the sampler reads
   the page's paper colour instead of a photo. Everything else falls back exactly as the resource describes. */
function liquidGlassNavigation(scope = document, { backdropColour = [244, 245, 242] } = {}) {
  const events = new AbortController();
  const observers = [];

  /* ---------------------------------------------------------------- the material */
  const BEND = 2.64;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const PIECES = ["top", "bottom", "left", "right", "tl", "tr", "bl", "br"];
  let filterCount = 0;
  const MATERIAL = { tint: [20, 20, 24], thin: 0.16, dense: 0.38, brightness: 0.8 };
  const INK_ALPHA = 0.94;

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const smoothstep = (from, to, value) => {
    if (to <= from) return value >= to ? 1 : 0;
    const t = clamp((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };
  const half = (value) => Math.round(value * 2) / 2;

  function lensSupported() {
    if (typeof CSS === "undefined" || !CSS.supports?.("backdrop-filter", "url(#a)")) return false;
    const brands = navigator.userAgentData?.brands;
    if (brands?.length) return brands.some(({ brand }) => /chrom/i.test(brand));
    const agent = navigator.userAgent;
    return /Chrome\/\d/.test(agent) && !/Firefox|FxiOS/.test(agent);
  }

  /* ---------------------------------------------------------------- shape */
  function cornerExponent(style) {
    const raw = (style.getPropertyValue("corner-top-left-shape") || style.getPropertyValue("corner-shape") || "round").trim();
    const value = /^(superellipse\([^)]*\)|[a-z-]+)/i.exec(raw)?.[1]?.toLowerCase() || "round";
    let k = 1;
    const match = /superellipse\(\s*([^)\s]+)\s*\)/.exec(value);
    if (match) k = match[1] === "infinity" ? 6 : match[1] === "-infinity" ? -6 : Number.parseFloat(match[1]);
    else if (value === "squircle") k = 2;
    else if (value === "bevel") k = 0;
    else if (value === "square") k = 6;
    if (!Number.isFinite(k) || k < 0) k = 1;
    return Math.min(64, 2 ** k);
  }
  function cornerRadius(style, width, height) {
    const first = style.borderTopLeftRadius.split(" ")[0] || "0";
    const value = first.endsWith("%") ? (Number.parseFloat(first) / 100) * Math.min(width, height) : Number.parseFloat(first) || 0;
    return Math.max(0, Math.min(value, width / 2, height / 2));
  }
  function rimWidth(width, height) { return Math.max(4, Math.min(44, Math.min(width, height) / 3.5)); }

  const areas = new WeakMap();
  function setGlassArea(surface, area) { if (area) areas.set(surface, area); else areas.delete(surface); }
  function glassArea(surface) { return areas.get(surface)?.() ?? surface.getBoundingClientRect(); }

  function cornerCurve(radius, n, steps = 128) {
    const points = [];
    for (let i = 0; i <= steps; i += 1) {
      const angle = (i / steps) * (Math.PI / 2);
      points.push([radius - radius * Math.cos(angle) ** (2 / n), radius - radius * Math.sin(angle) ** (2 / n)]);
    }
    return points;
  }
  function insideCorner(x, y, radius, n) {
    if (x >= radius || y >= radius) return true;
    return ((radius - x) / radius) ** n + ((radius - y) / radius) ** n <= 1;
  }
  function nearestEdge(x, y, radius, curve) {
    let best = Infinity, qx = 0, qy = 0;
    const leftY = Math.max(y, radius);
    let distance = x * x + (y - leftY) ** 2;
    if (distance < best) [best, qx, qy] = [distance, 0, leftY];
    const topX = Math.max(x, radius);
    distance = (x - topX) ** 2 + y * y;
    if (distance < best) [best, qx, qy] = [distance, topX, 0];
    if (radius > 0 && x < radius + 1 && y < radius + 1) {
      for (let i = 0; i < curve.length - 1; i += 1) {
        const [ax, ay] = curve[i], [bx, by] = curve[i + 1];
        const ex = bx - ax, ey = by - ay, length = ex * ex + ey * ey || 1;
        const t = clamp(((x - ax) * ex + (y - ay) * ey) / length);
        const px = ax + ex * t, py = ay + ey * t;
        distance = (x - px) ** 2 + (y - py) ** 2;
        if (distance < best) [best, qx, qy] = [distance, px, py];
      }
    }
    const d = Math.sqrt(best);
    let nx = x - qx, ny = y - qy;
    const length = Math.hypot(nx, ny);
    if (length > 1e-6) { nx /= length; ny /= length; } else { nx = Math.SQRT1_2; ny = Math.SQRT1_2; }
    return { d, nx, ny };
  }

  /* ---------------------------------------------------------------- displacement maps */
  const encode = (value) => Math.round(128 + 127 * clamp(value, -1, 1));
  function canvasUrl(width, height, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    const image = context.createImageData(width, height);
    paint(image.data);
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/png");
  }
  function decodeUrl(url) { const image = new Image(); image.src = url; return image.decode().catch(() => undefined); }
  function slabProfile(rim) { const max = 1.1 * rim; return { max, at: (d) => (d >= rim ? 0 : max * (1 - d / rim) ** 2.6) }; }
  const slabCache = new Map();
  function slabTiles(radius, rim, n) {
    const key = `${radius}|${rim}|${n}`;
    if (slabCache.has(key)) return slabCache.get(key);
    const { max, at } = slabProfile(rim);
    const reach = Math.max(radius, rim);
    const size = Math.max(1, Math.ceil(reach));
    const band = Math.max(1, Math.ceil(rim));
    const curve = cornerCurve(radius, n);
    const dx = new Float32Array(size * size), dy = new Float32Array(size * size);
    const turnFrom = Math.max(radius, 2) * 0.25, turnTo = Math.max(radius, 2);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const px = x + 0.5, py = y + 0.5;
        if (!insideCorner(px, py, radius, n)) continue;
        const edge = nearestEdge(px, py, radius, curve);
        const magnitude = at(edge.d);
        if (magnitude <= 0) continue;
        let { nx, ny } = edge;
        if (radius < rim) {
          let vx = reach - px, vy = reach - py;
          const length = Math.hypot(vx, vy) || 1;
          vx /= length; vy /= length;
          const w = smoothstep(turnFrom, turnTo, edge.d);
          nx = nx * (1 - w) + vx * w; ny = ny * (1 - w) + vy * w;
          const turned = Math.hypot(nx, ny) || 1;
          nx /= turned; ny /= turned;
        }
        dx[y * size + x] = nx * magnitude; dy[y * size + x] = ny * magnitude;
      }
    }
    const corner = (flipX, flipY) => canvasUrl(size, size, (data) => {
      for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
        const sx = flipX ? size - 1 - x : x, sy = flipY ? size - 1 - y : y;
        const source = sy * size + sx, target = (y * size + x) * 4;
        data[target] = encode(((flipX ? -1 : 1) * dx[source]) / max);
        data[target + 1] = encode(((flipY ? -1 : 1) * dy[source]) / max);
        data[target + 2] = 128; data[target + 3] = 255;
      }
    });
    const strip = (vertical, inward) => canvasUrl(vertical ? 1 : band, vertical ? band : 1, (data) => {
      for (let i = 0; i < band; i += 1) {
        const d = inward > 0 ? i + 0.5 : band - i - 0.5;
        const value = encode((inward * at(d)) / max), target = i * 4;
        data[target] = vertical ? 128 : value; data[target + 1] = vertical ? value : 128;
        data[target + 2] = 128; data[target + 3] = 255;
      }
    });
    const urls = { top: strip(true, 1), bottom: strip(true, -1), left: strip(false, 1), right: strip(false, -1),
      tl: corner(false, false), tr: corner(true, false), bl: corner(false, true), br: corner(true, true) };
    const tiles = { kind: "slab", size, band, max, urls, ready: Promise.all(Object.values(urls).map(decodeUrl)) };
    slabCache.set(key, tiles);
    return tiles;
  }

  /* ---------------------------------------------------------------- lens filter */
  function svgNode(name, attributes = {}) {
    const node = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    return node;
  }
  function splitFor(rim) { return 0.15 - 0.06 * smoothstep(20, 44, rim); }
  function createFilter(id) {
    const svg = svgNode("svg", { width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    const filter = svgNode("filter", { id, "color-interpolation-filters": "sRGB" });
    const flood = svgNode("feFlood", { "flood-color": "rgb(128, 128, 128)", "flood-opacity": 1, result: "flat" });
    const images = Object.fromEntries(PIECES.map((name) => [name, svgNode("feImage", { result: name, preserveAspectRatio: "none", x: 0, y: 0, width: 0, height: 0 })]));
    const merge = svgNode("feMerge", { result: "map" });
    merge.append(svgNode("feMergeNode", { in: "flat" }));
    for (const name of PIECES) merge.append(svgNode("feMergeNode", { in: name }));
    const channels = [["r", "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"], ["g", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"], ["b", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]];
    const shifts = {};
    const passes = channels.flatMap(([channel, values]) => {
      shifts[channel] = svgNode("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: 0, xChannelSelector: "R", yChannelSelector: "G", result: `shift-${channel}` });
      return [shifts[channel], svgNode("feColorMatrix", { in: `shift-${channel}`, type: "matrix", values, result: `only-${channel}` })];
    });
    const redGreen = svgNode("feBlend", { in: "only-r", in2: "only-g", mode: "screen", result: "rg" });
    const all = svgNode("feBlend", { in: "rg", in2: "only-b", mode: "screen" });
    filter.append(flood, ...Object.values(images), merge, ...passes, redGreen, all);
    svg.append(filter);
    return { svg, images, shifts };
  }
  function setPiece(image, href, x, y, width, height) {
    if (!href || width <= 0 || height <= 0) { image.setAttribute("width", 0); image.setAttribute("height", 0); return; }
    if (image.getAttribute("href") !== href) image.setAttribute("href", href);
    image.setAttribute("x", x); image.setAttribute("y", y); image.setAttribute("width", width); image.setAttribute("height", height);
  }
  function createLens(surface, { host = document.body } = {}) {
    if (!lensSupported()) return null;
    let id;
    do { id = `glass-lens-${++filterCount}`; } while (document.getElementById(id));
    const { svg, images, shifts } = createFilter(id);
    host.append(svg);
    let tiles = null, key = "", rim = 0, width = 0, height = 0, fade = 1, attached = false, ticket = 0;
    function attach() { if (attached) return; attached = true; surface.style.setProperty("--glass-lens", `url(#${id})`); surface.toggleAttribute("data-glass-lensed", true); }
    function detach() { if (!attached) return; attached = false; surface.style.removeProperty("--glass-lens"); surface.toggleAttribute("data-glass-lensed", false); }
    function place() {
      const { size, band, urls } = tiles;
      const middleX = width - 2 * size, middleY = height - 2 * size;
      setPiece(images.top, urls.top, size, 0, middleX, band);
      setPiece(images.bottom, urls.bottom, size, height - band, middleX, band);
      setPiece(images.left, urls.left, 0, size, band, middleY);
      setPiece(images.right, urls.right, width - band, size, band, middleY);
      setPiece(images.tl, urls.tl, 0, 0, size, size);
      setPiece(images.tr, urls.tr, width - size, 0, size, size);
      setPiece(images.bl, urls.bl, 0, height - size, size, size);
      setPiece(images.br, urls.br, width - size, height - size, size, size);
    }
    function applyScale() {
      if (!tiles) return;
      const scale = 2 * tiles.max * fade * BEND, split = splitFor(rim);
      shifts.r.setAttribute("scale", (scale * (1 + split)).toFixed(2));
      shifts.g.setAttribute("scale", scale.toFixed(2));
      shifts.b.setAttribute("scale", (scale * (1 - split)).toFixed(2));
    }
    async function update(nextWidth, nextHeight) {
      width = nextWidth; height = nextHeight;
      const style = getComputedStyle(surface);
      if (Math.min(width, height) < 32 || style.willChange !== "auto" || surface.dataset.glassLens === "off") { ticket += 1; detach(); return; }
      const radius = half(cornerRadius(style, width, height));
      const n = Math.round(cornerExponent(style) * 1000) / 1000;
      const nextRim = half(rimWidth(width, height));
      const nextKey = `${radius}|${nextRim}|${n}`;
      if (nextKey !== key) {
        const current = (ticket += 1);
        const nextTiles = slabTiles(radius, nextRim, n);
        await nextTiles.ready;
        if (current !== ticket) return;
        tiles = nextTiles; key = nextKey; rim = nextRim;
      }
      place(); applyScale();
      if (!attached) {
        const current = ticket;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (current !== ticket) return;
      }
      attach();
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      const box = entry.borderBoxSize?.[0];
      update(box ? box.inlineSize : surface.offsetWidth, box ? box.blockSize : surface.offsetHeight);
    });
    observer.observe(surface, { box: "border-box" });
    return {
      id,
      setFade(value) { fade = value; applyScale(); },
      refresh() { key = ""; update(surface.offsetWidth, surface.offsetHeight); },
      destroy() { observer.disconnect(); ticket += 1; detach(); svg.remove(); },
    };
  }

  /* ---------------------------------------------------------------- sampling what is behind */
  const luma = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  function readBehind(rect, sample, columns = 5, rows = 3) {
    const points = [];
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) {
      const colour = sample(rect.left + (rect.width * (column + 0.5)) / columns, rect.top + (rect.height * (row + 0.5)) / rows);
      if (!colour) return null;
      points.push({ colour, l: luma(colour) });
    }
    points.sort((a, b) => a.l - b.l);
    const drop = points.length >= 9 ? 2 : 0;
    const kept = drop ? points.slice(drop, -drop) : points;
    const mean = [0, 1, 2].map((c) => kept.reduce((sum, point) => sum + point.colour[c], 0) / kept.length);
    return { l: luma(mean), texture: kept[kept.length - 1].l - kept[0].l, chroma: (Math.max(...mean) - Math.min(...mean)) / 255, darkest: kept[0].colour, brightest: kept[kept.length - 1].colour };
  }

  /* ---------------------------------------------------------------- contrast */
  const linear = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  function tintAlpha(material, density, scale) { return Math.min(0.94, (material.thin + (material.dense - material.thin) * density) * scale); }
  function inkContrast(colour, material, alpha, scale) {
    const lift = Math.min(1, scale);
    const brightness = 1 + (material.brightness - 1) * lift;
    const glass = colour.map((c, i) => alpha * material.tint[i] + (1 - alpha) * Math.min(255, c * brightness));
    const text = glass.map((c) => Math.min(255, c + INK_ALPHA * 255));
    const a = luminance(glass), b = luminance(text);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  /* ---------------------------------------------------------------- adaptation */
  function createAdapter(surfaces, { sampler, material = MATERIAL, target = 4.5, onDecide = null } = {}) {
    let source = sampler, frame = 0;
    const groups = new Map();
    surfaces.forEach((surface, index) => {
      const id = surface.dataset.glassGroup || surface.dataset.glassId || `surface-${index}`;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(surface);
    });
    const shows = (surface, rect) => rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth && (surface.checkVisibility?.({ visibilityProperty: true }) ?? true);
    const held = (members) => members.some((surface) => surface.hasAttribute("data-glass-hold"));
    function decide(members) {
      const rects = members.map(glassArea);
      const shown = members.map((surface, index) => shows(surface, rects[index]));
      if (!shown.includes(true)) return;
      const reads = rects.filter((_, index) => shown[index]).map((rect) => (source ? readBehind(rect, source.sample) : null));
      if (reads.some((read) => !read)) {
        for (const surface of members) { surface.style.setProperty("--glass-density", "1"); surface.style.setProperty("--glass-keep", "1"); }
        onDecide?.(); return;
      }
      const l = reads.reduce((sum, read) => sum + read.l, 0) / reads.length;
      const texture = reads.reduce((sum, read) => sum + read.texture, 0) / reads.length;
      const chroma = reads.reduce((sum, read) => sum + read.chroma, 0) / reads.length;
      let density = clamp(0.55 * l + 0.7 * texture + 0.3 * chroma);
      const keep = Math.max(0.45, 1 - 0.75 * chroma);
      const worst = reads.map((read) => read.brightest);
      const passes = (value) => worst.every((colour) => inkContrast(colour, material, tintAlpha(material, value, 1), 1) >= target);
      while (density < 1.8 && !passes(density)) density = Math.min(1.8, density + 0.05);
      for (const surface of members) { surface.style.setProperty("--glass-density", density.toFixed(3)); surface.style.setProperty("--glass-keep", keep.toFixed(3)); }
      onDecide?.();
    }
    function adapt() { source?.refreshPosition?.(); for (const members of groups.values()) if (!held(members)) decide(members); }
    function run() { frame = 0; adapt(); }
    return {
      setSampler(next) { source = next; },
      adapt,
      schedule() { if (!frame) frame = requestAnimationFrame(run); },
      decideFor(surface, { animate = true } = {}) {
        source?.refreshPosition?.();
        for (const members of groups.values()) {
          if (!members.includes(surface)) continue;
          if (animate) return decide(members);
          for (const member of members) member.toggleAttribute("data-glass-instant", true);
          decide(members);
          for (const member of members) { getComputedStyle(member).getPropertyValue("--glass-alpha"); member.removeAttribute("data-glass-instant"); }
          return;
        }
      },
      destroy() { cancelAnimationFrame(frame); frame = 0; },
    };
  }

  function createLiquidGlass(root = document) {
    const surfaces = [...root.querySelectorAll("[data-glass]")];
    const lenses = new Map();
    const adapter = createAdapter(surfaces);
    const listeners = new AbortController();
    const { signal } = listeners;
    let readyFrame = 0;
    for (const surface of surfaces) {
      if (surface.dataset.glassLens === "off") continue;
      const controller = createLens(surface);
      if (controller) lenses.set(surface, controller);
    }
    const resizeObserver = new ResizeObserver(() => adapter.schedule());
    for (const surface of surfaces) resizeObserver.observe(surface);
    window.addEventListener("resize", () => adapter.schedule(), { signal });
    window.addEventListener("scroll", () => adapter.schedule(), { passive: true, capture: true, signal });
    return {
      surfaces, adapter, renderer: null,
      lensFor: (surface) => lenses.get(surface) || null,
      setSampler(next) { adapter.setSampler(next); },
      ready() {
        adapter.adapt();
        cancelAnimationFrame(readyFrame);
        readyFrame = requestAnimationFrame(() => { readyFrame = 0; for (const surface of surfaces) surface.toggleAttribute("data-glass-ready", true); });
      },
      destroy() {
        listeners.abort(); cancelAnimationFrame(readyFrame); adapter.destroy();
        for (const surface of surfaces) surface.removeAttribute("data-glass-ready");
        resizeObserver.disconnect();
        for (const controller of lenses.values()) controller.destroy();
        lenses.clear();
      },
    };
  }

  /* ---------------------------------------------------------------- the liquid menu */
  const SUB_DT = 1 / 120, MAX_FRAME_DT = 1 / 30, WALK_STEP = 4, MAX_WALK_STEPS = 900, PATH_POINTS = 96, BLOB_PADDING = 44, EDGE = 16, LENS_FADE = 420;
  const EXPANDED = ["left", "top", "right", "bottom", "width", "box-sizing", "padding-top", "padding-right", "padding-bottom", "padding-left", "clip-path", "mask-image"];
  const format = (value) => Number(value.toFixed(2));
  function sdRoundRect(px, py, cx, cy, hw, hh, r, n = 2) {
    const w = Math.max(0.01, hw), h = Math.max(0.01, hh);
    const safeR = clamp(r, 0, Math.min(w, h));
    const qx = Math.abs(px - cx) - w + safeR, qy = Math.abs(py - cy) - h + safeR;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
    let corner = 0;
    if (ox > 0 || oy > 0) {
      if (n === 2) corner = Math.hypot(ox, oy);
      else { const m = Math.max(ox, oy); corner = m * ((ox / m) ** n + (oy / m) ** n) ** (1 / n); }
    }
    return corner + Math.min(Math.max(qx, qy), 0) - safeR;
  }
  function smin(a, b, k) { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - (h * h * h * k) / 6; }
  function traceOutline(field, seedX, seedY, maxRay) {
    function project(x, y) {
      for (let i = 0; i < 3; i += 1) {
        const distance = field(x, y);
        if (Math.abs(distance) < 0.005) break;
        const gx = field(x + 0.5, y) - field(x - 0.5, y), gy = field(x, y + 0.5) - field(x, y - 0.5);
        const squared = gx * gx + gy * gy;
        if (squared < 1e-9) break;
        x -= (distance * gx) / squared; y -= (distance * gy) / squared;
      }
      return { x, y };
    }
    let inside = 0, outside = -1;
    for (let i = 1; i <= 48; i += 1) {
      const distance = (i / 48) * maxRay;
      if (field(seedX + distance, seedY) >= 0) { outside = distance; break; }
      inside = distance;
    }
    if (outside < 0) outside = maxRay;
    for (let i = 0; i < 12; i += 1) { const mid = (inside + outside) / 2; if (field(seedX + mid, seedY) < 0) inside = mid; else outside = mid; }
    const startX = seedX + (inside + outside) / 2, startY = seedY;
    const closeDistance = WALK_STEP * WALK_STEP * 1.44;
    const points = [];
    let x = startX, y = startY;
    for (let i = 0; i < MAX_WALK_STEPS; i += 1) {
      const gx = field(x + 0.5, y) - field(x - 0.5, y), gy = field(x, y + 0.5) - field(x, y - 0.5);
      const length = Math.hypot(gx, gy) || 1;
      x += (-gy / length) * WALK_STEP; y += (gx / length) * WALK_STEP;
      const point = project(x, y);
      x = point.x; y = point.y;
      points.push(point);
      if (i > 4) { const dx = x - startX, dy = y - startY; if (dx * dx + dy * dy < closeDistance) break; }
    }
    const count = points.length;
    if (count < 5) return points;
    const smoothed = points.map((point, index) => {
      const previous = points[(index - 1 + count) % count], next = points[(index + 1) % count];
      return project(point.x * 0.5 + (previous.x + next.x) * 0.25, point.y * 0.5 + (previous.y + next.y) * 0.25);
    });
    const stride = Math.max(1, Math.round(count / PATH_POINTS));
    if (stride === 1) return smoothed;
    const decimated = [];
    for (let i = 0; i < count; i += stride) decimated.push(smoothed[i]);
    return decimated;
  }
  function buildPath(points, dx, dy) {
    const length = points.length;
    if (!length) return "";
    let path = `M ${format(points[0].x + dx)} ${format(points[0].y + dy)}`;
    for (let index = 0; index < length; index += 1) {
      const previous = points[(index - 1 + length) % length], current = points[index], next = points[(index + 1) % length], afterNext = points[(index + 2) % length];
      const cp1x = current.x + (next.x - previous.x) / 6, cp1y = current.y + (next.y - previous.y) / 6;
      const cp2x = next.x - (afterNext.x - current.x) / 6, cp2y = next.y - (afterNext.y - current.y) / 6;
      path += ` C ${format(cp1x + dx)} ${format(cp1y + dy)} ${format(cp2x + dx)} ${format(cp2y + dy)} ${format(next.x + dx)} ${format(next.y + dy)}`;
    }
    return `${path} Z`;
  }
  function createSprings(spec) {
    const keys = Object.keys(spec), value = {}, velocity = {}, target = {};
    for (const key of keys) { value[key] = spec[key].value ?? 0; target[key] = value[key]; velocity[key] = 0; }
    return {
      value,
      set(next) { for (const key in next) if (key in target) target[key] = next[key]; },
      snap() { for (const key of keys) { value[key] = target[key]; velocity[key] = 0; } },
      step(h) { for (const key of keys) { const { k, c } = spec[key]; velocity[key] += (k * (target[key] - value[key]) - c * velocity[key]) * h; value[key] += velocity[key] * h; } },
      atRest() { return keys.every((key) => { const { dist = 0.1, speed = 1 } = spec[key]; return Math.abs(target[key] - value[key]) < dist && Math.abs(velocity[key]) < speed; }); },
    };
  }
  const rectSpring = (k, c) => ({ k, c, dist: 0.1, speed: 1 });
  const unitSpring = (k, c) => ({ k, c, dist: 0.002, speed: 0.02 });
  const SPRINGS = { cx: rectSpring(400, 28), cy: rectSpring(400, 28), hw: rectSpring(240, 22), hh: rectSpring(400, 28), r: rectSpring(400, 28), shape: unitSpring(160, 25) };
  function morphRadius(progress, radius, hw, hh) {
    const maxR = Math.max(0, Math.min(hw, hh)), baseR = clamp(radius, 0, maxR);
    const resolve = clamp((progress - 0.3) / 0.55), ease = resolve * resolve * (3 - 2 * resolve);
    return baseR + (maxR - baseR) * Math.sin(Math.PI * clamp(progress)) * (1 - ease);
  }
  function readRadius(element, width, height) {
    const raw = getComputedStyle(element).borderTopLeftRadius.split(" ")[0];
    const parsed = Number.parseFloat(raw);
    let radius = 0;
    if (Number.isFinite(parsed)) radius = raw.trim().endsWith("%") ? (parsed / 100) * Math.min(width, height) : parsed;
    return clamp(radius, 0, Math.min(width, height) / 2);
  }
  const readCorner = (element) => clamp(cornerExponent(getComputedStyle(element)), 1, 8);
  const readPadding = (style) => ({ top: Number.parseFloat(style.paddingTop) || 0, right: Number.parseFloat(style.paddingRight) || 0, bottom: Number.parseFloat(style.paddingBottom) || 0, left: Number.parseFloat(style.paddingLeft) || 0 });
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function createLiquidPanel({ root, trigger, panel, lens = null, onShow = null, onRest = null }) {
    const springs = createSprings(SPRINGS);
    let maskId;
    do { maskId = `liquid-mask-${++filterCount}`; } while (document.getElementById(maskId));
    const maskSvg = svgNode("svg", { width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
    maskSvg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    const mask = svgNode("mask", { id: maskId, maskUnits: "userSpaceOnUse", maskContentUnits: "userSpaceOnUse", x: 0, y: 0, "mask-type": "alpha" });
    const maskPath = svgNode("path", { fill: "white" });
    mask.append(maskPath); maskSvg.append(mask); root.append(maskSvg);
    let geometry = null, frame = 0, resizeFrame = 0, fadeFrame = 0, lastTime = 0, open = false, moving = false, expanded = false;

    function choosePlacement() {
      panel.dataset.placement = "bottom";
      const below = panel.getBoundingClientRect();
      const overflowBelow = below.bottom - (window.innerHeight - EDGE);
      if (overflowBelow <= 0) return;
      panel.dataset.placement = "top";
      const overflowAbove = EDGE - panel.getBoundingClientRect().top;
      if (overflowAbove > 0 && overflowAbove >= overflowBelow) panel.dataset.placement = "bottom";
    }
    function measure() {
      choosePlacement();
      const rootBox = root.getBoundingClientRect(), triggerBox = trigger.getBoundingClientRect(), panelBox = panel.getBoundingClientRect();
      const width = trigger.offsetWidth || triggerBox.width, height = trigger.offsetHeight || triggerBox.height;
      const left = triggerBox.left + triggerBox.width / 2 - rootBox.left - width / 2;
      const top = triggerBox.top + triggerBox.height / 2 - rootBox.top - height / 2;
      const t = { left, top, width, height, right: left + width, bottom: top + height };
      const pw = panel.offsetWidth, ph = panel.offsetHeight, pl = panelBox.left - rootBox.left, pt = panelBox.top - rootBox.top;
      const p = { left: pl, top: pt, width: pw, height: ph, right: pl + pw, bottom: pt + ph };
      const boxLeft = Math.min(t.left, p.left) - BLOB_PADDING, boxTop = Math.min(t.top, p.top) - BLOB_PADDING;
      const boxRight = Math.max(t.right, p.right) + BLOB_PADDING, boxBottom = Math.max(t.bottom, p.bottom) + BLOB_PADDING;
      geometry = {
        placement: panel.dataset.placement,
        neckK: Math.max(8, Math.min(width, height) * 0.8),
        padding: readPadding(getComputedStyle(panel)),
        trigger: { ...t, cx: t.left + width / 2, cy: t.top + height / 2, hw: width / 2, hh: height / 2, r: readRadius(trigger, width, height), n: readCorner(trigger) },
        panel: { ...p, cx: p.left + p.width / 2, cy: p.top + p.height / 2, hw: p.width / 2, hh: p.height / 2, r: readRadius(panel, p.width, p.height), n: readCorner(panel) },
        box: { left: boxLeft, top: boxTop, width: Math.ceil(boxRight - boxLeft), height: Math.ceil(boxBottom - boxTop) },
      };
    }
    function landing() {
      const box = panel.getBoundingClientRect(), { box: b, panel: p } = geometry;
      return new DOMRect(box.left + p.left - b.left, box.top + p.top - b.top, p.width, p.height);
    }
    function expand() {
      if (expanded) return;
      expanded = true;
      const { box, panel: p, padding } = geometry, { style } = panel;
      style.left = `${box.left}px`; style.top = `${box.top}px`; style.right = "auto"; style.bottom = "auto";
      style.boxSizing = "border-box"; style.width = `${box.width}px`;
      style.paddingTop = `${padding.top + p.top - box.top}px`;
      style.paddingRight = `${padding.right + box.left + box.width - p.right}px`;
      style.paddingBottom = `${padding.bottom + box.top + box.height - p.bottom}px`;
      style.paddingLeft = `${padding.left + p.left - box.left}px`;
      mask.setAttribute("width", String(box.width)); mask.setAttribute("height", String(box.height));
      style.maskImage = `url("#${maskId}")`;
      setGlassArea(panel, landing);
    }
    function collapse() { if (!expanded) return; expanded = false; for (const name of EXPANDED) panel.style.removeProperty(name); setGlassArea(panel, null); }
    function setTarget(isOpen) { const { cx, cy, hw, hh, r } = isOpen ? geometry.panel : geometry.trigger; springs.set({ cx, cy, hw, hh, r, shape: isOpen ? 1 : 0 }); }
    function render() {
      const s = springs.value, { trigger: t, panel: target, box } = geometry;
      const progress = clamp(s.shape);
      const neck = geometry.neckK * 4 * progress * (1 - progress);
      const radius = morphRadius(progress, s.r, s.hw, s.hh);
      const corner = t.n + (target.n - t.n) * progress;
      const field = (x, y) => smin(sdRoundRect(x, y, t.cx, t.cy, t.hw, t.hh, t.r, t.n), sdRoundRect(x, y, s.cx, s.cy, s.hw, s.hh, radius, corner), neck);
      const points = traceOutline(field, s.cx, s.cy, Math.hypot(box.width, box.height) + WALK_STEP);
      const path = buildPath(points, -box.left, -box.top);
      maskPath.setAttribute("d", path);
      panel.style.clipPath = `path("${path}")`;
    }
    function fadeLens(on) {
      cancelAnimationFrame(fadeFrame); fadeFrame = 0;
      if (!lens) return;
      if (!on || reduceMotion.matches) { lens.setFade(on ? 1 : 0); return; }
      const start = performance.now();
      const step = (now) => { const t = clamp((now - start) / LENS_FADE); lens.setFade(1 - (1 - t) ** 3); fadeFrame = t < 1 ? requestAnimationFrame(step) : 0; };
      fadeFrame = requestAnimationFrame(step);
    }
    function startMoving() {
      cancelAnimationFrame(fadeFrame); fadeFrame = 0;
      if (moving) return;
      moving = true;
      panel.toggleAttribute("data-glass-hold", true);
      panel.toggleAttribute("data-liquid-edgeless", true);
      lens?.setFade(0);
    }
    function stopMoving() { moving = false; panel.removeAttribute("data-glass-hold"); panel.removeAttribute("data-liquid-edgeless"); }
    function finishClose() { stopMoving(); collapse(); panel.removeAttribute("data-open"); delete panel.dataset.content; }
    function settle() {
      if (!open) { finishClose(); return; }
      stopMoving(); collapse(); fadeLens(true); onRest?.();
    }
    function tick(now) {
      frame = 0;
      const dt = Math.min((now - lastTime) / 1000, MAX_FRAME_DT) || SUB_DT;
      lastTime = now;
      const steps = Math.max(1, Math.ceil(dt / SUB_DT)), h = dt / steps;
      for (let i = 0; i < steps; i += 1) springs.step(h);
      if (springs.atRest()) { springs.snap(); render(); settle(); return; }
      render();
      frame = requestAnimationFrame(tick);
    }
    function kick() {
      if (reduceMotion.matches) { cancelAnimationFrame(frame); frame = 0; springs.snap(); render(); settle(); return; }
      if (frame) return;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
    function reveal(state) {
      if (state === "in") {
        const items = [...panel.children].filter((child) => !child.matches(".glass-over"));
        const opensBelow = geometry.placement !== "top";
        items.forEach((item, index) => {
          const farRank = opensBelow ? items.length - index : index + 1;
          const nearRank = opensBelow ? index + 1 : items.length - index;
          item.style.setProperty("--in-delay", `${8 + Math.min(farRank, 8) * 12}ms`);
          item.style.setProperty("--out-delay", `${Math.min(nearRank, 8) * 16}ms`);
        });
      }
      panel.dataset.content = state;
    }
    function openPanel() {
      if (open) return;
      open = true;
      const fromRest = !moving;
      collapse();
      panel.toggleAttribute("data-open", true);
      measure(); onShow?.(); startMoving(); expand();
      if (fromRest) { setTarget(false); springs.snap(); }
      render(); setTarget(true); reveal("in"); kick();
    }
    function closePanel({ instant = false } = {}) {
      if (!open) return;
      open = false;
      startMoving(); reveal("out"); setTarget(false);
      if (instant) { cancelAnimationFrame(frame); frame = 0; springs.snap(); finishClose(); return; }
      if (!expanded) { expand(); render(); }
      kick();
    }
    function refresh() {
      if (!panel.hasAttribute("data-open") || !panel.getClientRects().length) return;
      const keep = expanded;
      collapse(); measure(); setTarget(open);
      if (!moving) springs.snap();
      if (keep) { expand(); render(); }
      if (moving) kick();
    }
    window.addEventListener("resize", () => { if (resizeFrame) return; resizeFrame = requestAnimationFrame(() => { resizeFrame = 0; refresh(); }); }, { passive: true, signal: events.signal });
    return {
      open: openPanel, close: closePanel, isOpen: () => open, refresh,
      destroy() { open = false; for (const id of [frame, resizeFrame, fadeFrame]) cancelAnimationFrame(id); if (panel.hasAttribute("data-open")) finishClose(); maskSvg.remove(); },
    };
  }

  /* ---------------------------------------------------------------- the navigation */
  function initMenus(glass) {
    const pairs = [...scope.querySelectorAll("[data-dropdown-toggle]")]
      .map((toggle) => ({ toggle, panel: document.getElementById(toggle.getAttribute("aria-controls")) }))
      .filter(({ panel }) => panel?.hasAttribute("data-dropdown"));
    if (!pairs.length) return [];
    const { signal } = events;
    for (const pair of pairs) {
      pair.liquid = createLiquidPanel({
        root: pair.panel.closest("[data-site-header]") || pair.panel.parentElement,
        trigger: pair.toggle, panel: pair.panel, lens: glass.lensFor(pair.panel),
        onShow: () => glass.adapter.decideFor(pair.panel, { animate: false }),
        onRest: () => glass.adapter.decideFor(pair.panel),
      });
    }
    const isOpen = ({ toggle }) => toggle.getAttribute("aria-expanded") === "true";
    function setOpen(pair, open, { focus = false } = {}) {
      pair.toggle.setAttribute("aria-expanded", String(open));
      pair.panel.inert = !open;
      if (open) { for (const other of pairs) if (other !== pair && isOpen(other)) setOpen(other, false); pair.liquid.open(); return; }
      pair.liquid.close();
      if (focus) pair.toggle.focus();
    }
    for (const pair of pairs) {
      pair.toggle.addEventListener("click", () => setOpen(pair, !isOpen(pair)), { signal });
      setOpen(pair, false);
      pair.panel.addEventListener("click", (event) => { if (event.target.closest("a[href]")) setOpen(pair, false, { focus: true }); }, { signal });
    }
    document.addEventListener("keydown", (event) => { if (event.key !== "Escape") return; const open = pairs.find(isOpen); if (open) setOpen(open, false, { focus: true }); }, { signal });
    document.addEventListener("pointerdown", (event) => {
      if (!(event.target instanceof Element)) return;
      for (const pair of pairs) {
        if (!isOpen(pair)) continue;
        if (pair.panel.contains(event.target) || pair.toggle.contains(event.target)) continue;
        setOpen(pair, false);
      }
    }, { signal });
    return pairs.map(({ liquid }) => liquid);
  }
  function initNavHover() {
    const { signal } = events;
    for (const nav of scope.querySelectorAll(".site-nav")) {
      const list = nav.querySelector(".nav-links"), pill = nav.querySelector("[data-nav-hover]");
      const links = list ? [...list.querySelectorAll(".nav-link")] : [];
      if (!pill || !links.length) continue;
      let current = null;
      const place = (link) => {
        const navBox = nav.getBoundingClientRect(), box = link.getBoundingClientRect();
        pill.style.width = `${box.width}px`; pill.style.height = `${box.height}px`;
        pill.style.transform = `translate3d(${box.left - navBox.left}px, ${box.top - navBox.top}px, 0)`;
      };
      const show = (link) => {
        if (link === current) return;
        if (current) place(link);
        else { pill.toggleAttribute("data-instant", true); place(link); void pill.offsetWidth; pill.toggleAttribute("data-instant", false); }
        current = link;
        pill.toggleAttribute("data-shown", true);
      };
      const hide = () => { current = null; pill.toggleAttribute("data-shown", false); };
      for (const link of links) {
        link.addEventListener("pointerenter", (event) => { if (event.pointerType !== "touch") show(link); }, { signal });
        link.addEventListener("focus", () => { if (link.matches(":focus-visible")) show(link); }, { signal });
      }
      list.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") hide(); }, { signal });
      list.addEventListener("focusout", (event) => { if (!list.contains(event.relatedTarget)) hide(); }, { signal });
      const observer = new ResizeObserver(() => { if (current) place(current); });
      observer.observe(list); observers.push(observer);
      nav.toggleAttribute("data-nav-hover-ready", true);
    }
  }

  /* ---------------------------------------------------------------- setup */
  const glass = createLiquidGlass(scope);
  const menus = initMenus(glass);
  initNavHover();
  // The pages behind the bar are light paper, so the sampler reads that colour; the adapter then raises the
  // dark tint's density toward the 4.5:1 target exactly as it would over a bright photo.
  glass.setSampler({ sample: () => backdropColour, refreshPosition() {} });
  glass.ready();
  return { destroy() { events.abort(); for (const observer of observers) observer.disconnect(); for (const menu of menus) menu.destroy(); glass.destroy(); } };
}
