
// Each theme renders the whole card body: its own main view plus the shared
// sections (styled by the theme's CSS).

function entityAttr(entityId) {
  return entityId ? `data-entity="${escapeHtml(entityId)}"` : "";
}

// A title built around the card's name ("Power · {name}"): the words around
// the name are marked, so a narrow card can show the name alone.
function titleWithExtras(template, name) {
  const [before, after = ""] = fill(template, { name: "\u0001" }).split("\u0001");
  const extra = (text) => (text ? `<span class="extra">${escapeHtml(text)}</span>` : "");
  return `${extra(before)}${escapeHtml(name)}${extra(after)}`;
}

function liveBadge(m) {
  const state = m.status.state;
  return `<span class="sfc-badge ${state}"><i></i>${escapeHtml(m.t[state])}</span>`;
}

function gridEntityId(m) {
  const ids = m.ids.live;
  if (m.live.importActive) return ids.gridImport || ids.grid;
  if (m.live.exportActive) return ids.gridExport || ids.grid;
  return ids.grid || ids.gridImport || ids.gridExport;
}

function batteryEntityId(m) {
  return m.ids.live.soc || m.ids.live.battery || m.ids.live.discharge;
}

function batteryStatus(m) {
  return m.live.chargeActive ? m.t.charging : m.live.dischargeActive ? m.t.discharging : m.t.idle;
}

function gridStatus(m) {
  if (m.live.gridOff) return m.t.gridOff;
  return m.live.importActive ? m.t.importing : m.live.exportActive ? m.t.exporting : m.t.balanced;
}

function batteryWhen(m) {
  const f = m.forecast;
  if (f.mode === "charging") return { label: m.t.chipFull, value: formatWhen(f.at, m.locale) };
  if (f.mode === "discharging") return { label: m.t.chipLasts, value: formatWhen(f.at, m.locale) };
  if (isNum(f.stored)) return { label: m.t.chipStored, value: formatEnergy(f.stored, m.locale) };
  return { label: m.t.battery, value: formatPercent(f.soc, m.locale) };
}

// The inverter at the centre of a theme: its measured output when known,
// otherwise what it delivers from the panels and the battery.
function inverterHub(m) {
  const inverter = m.system?.inverter;
  if (inverter) return { power: Math.abs(inverter.power), share: inverter.share };
  const { live } = m;
  return { power: Math.max(0, live.solar + live.discharge - live.charge), share: null };
}

// Battery label for a theme's battery node: "Battery 37%".
function batteryLabel(m) {
  return isNum(m.live.soc) ? `${m.t.battery} ${formatPercent(m.live.soc, m.locale)}` : m.t.battery;
}

// When the battery will be full or reach the reserve, with an arrow.
function batteryWhenShort(m) {
  const f = m.forecast;
  return f.at ? `${f.mode === "charging" ? "▲" : "▼"} ${formatWhen(f.at, m.locale)}` : "";
}

function clockText(m) {
  return formatClock(m.now, m.locale);
}

function flowPath(d, active, reverse, cls, extra = "") {
  return `<path class="sfc-flow-base ${cls}" d="${d}" ${extra}/>`
    + (active ? `<path class="sfc-flow ${cls} ${reverse ? "rev" : ""}" d="${d}" ${extra}/>` : "");
}

// --------------------------------------------------------------------------
// Diorama: an isometric house whose sky follows the time of day.
// --------------------------------------------------------------------------

function dioramaSky(now) {
  const h = now.getHours() + now.getMinutes() / 60;
  if (h < 5.5 || h >= 21) return { phase: "night", sky: ["#0b1630", "#253563"], ground: ["#4a6b57", "#3a5747", "#2f4a3b"] };
  if (h < 8) return { phase: "dawn", sky: ["#f2a07a", "#fde3c4"], ground: ["#bfe3c6", "#a9d6b2", "#98c9a2"] };
  if (h < 17.5) return { phase: "day", sky: ["#7fc3f0", "#bfe4f8"], ground: ["#bfe3c6", "#a9d6b2", "#98c9a2"] };
  return { phase: "dusk", sky: ["#e7855c", "#f6c48d"], ground: ["#b3d6b6", "#9bc8a3", "#8bbb94"] };
}

// The Diorama's electric car: a picture of a white electric saloon seen from
// the scene's angle, front to the lower left (a WebP with transparency,
// 200 × 139). It becomes a blob URL once, so the card's HTML only carries
// that short address on every refresh.
const EV_CAR_WEBP = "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";
let evCarUrl = null;

function evCarImage() {
  if (evCarUrl) return evCarUrl;
  try {
    const bytes = Uint8Array.from(atob(EV_CAR_WEBP), (c) => c.charCodeAt(0));
    evCarUrl = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  } catch (error) {
    evCarUrl = `data:image/webp;base64,${EV_CAR_WEBP}`;
  }
  return evCarUrl;
}

// The car in the scene: its shadow, the picture painted in `ev.color`
// (multiplied, so the glass and wheels stay dark) and dimmed at night, and a
// glow at the charging port while it charges.
// `ev` with its own picture (`ev.image`, #181): drawn in the same box with the
// same shadow and charging light; at night its own night picture, or the
// day one dimmed; `ev.mirror` flips a car facing the other way.
function evCarSvg(night, color, charging, box = [244, 274, 84, 58.2], ev = null) {
  if (ev?.image) return ownCarSvg(night, charging, box, ev);
  const paint = typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? color : "#ffffff";
  const rgb = [1, 3, 5].map((i) => parseInt(paint.slice(i, i + 2), 16) / 255);
  const k = night ? 0.55 : 1;
  const tint = rgb.some((v) => v < 0.99) || night;
  const [x, y, w, h] = box;
  let out = `<ellipse cx="${x + w * 0.5}" cy="${y + h * 0.83}" rx="${w * 0.44}" ry="${h * 0.2}" fill="rgba(0,0,0,.18)" transform="rotate(-22 ${x + w * 0.5} ${y + h * 0.83})"/>`;
  if (tint) {
    out += `<filter id="dio-ev-paint" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${rgb[0] * k} 0 0 0 0  0 ${rgb[1] * k} 0 0 0  0 0 ${rgb[2] * k} 0 0  0 0 0 1 0"/></filter>`;
  }
  out += `<image href="${evCarImage()}" x="${x}" y="${y}" width="${w}" height="${h}" ${tint ? 'filter="url(#dio-ev-paint)"' : ""}/>`;
  if (charging) out += `<circle cx="${x + w * 0.935}" cy="${y + h * 0.3}" r="${(w * 0.026).toFixed(1)}" fill="#2fd39a"/><circle cx="${x + w * 0.935}" cy="${y + h * 0.3}" r="${(w * 0.055).toFixed(1)}" fill="#2fd39a" opacity=".3"/>`;
  return out;
}

function ownCarSvg(night, charging, box, ev) {
  const [x, y, w, h] = box;
  const href = night && ev.imageNight ? ev.imageNight : ev.image;
  const dim = night && !ev.imageNight;
  let out = `<ellipse cx="${x + w * 0.5}" cy="${y + h * 0.83}" rx="${w * 0.44}" ry="${h * 0.2}" fill="rgba(0,0,0,.18)" transform="rotate(${ev.mirror ? 22 : -22} ${x + w * 0.5} ${y + h * 0.83})"/>`;
  if (dim) out += '<filter id="dio-ev-dim" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".55 0 0 0 0  0 .55 0 0 0  0 0 .55 0 0  0 0 0 1 0"/></filter>';
  out += `<image href="${escapeHtml(href)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" ${dim ? 'filter="url(#dio-ev-dim)"' : ""} ${ev.mirror ? `transform="translate(${2 * x + w} 0) scale(-1 1)"` : ""}/>`;
  const px = x + w * (ev.mirror ? 0.065 : 0.935);
  if (charging) out += `<circle cx="${px}" cy="${y + h * 0.3}" r="${(w * 0.026).toFixed(1)}" fill="#2fd39a"/><circle cx="${px}" cy="${y + h * 0.3}" r="${(w * 0.055).toFixed(1)}" fill="#2fd39a" opacity=".3"/>`;
  return out;
}

function dioramaScene(m) {
  const S = 26;
  const CX = 250;
  const CY = 205;
  const P = (x, y, z = 0) => [CX + (x - y) * S * 0.866, CY + (x + y) * S * 0.5 - z * S];
  const pts = (...ps) => ps.map((p) => P(...p).map((v) => v.toFixed(1)).join(",")).join(" ");
  const poly = (fill, ...ps) => `<polygon points="${pts(...ps)}" fill="${fill}"/>`;
  const box = (x, y, w, d, h, top, left, right, z = 0) =>
    poly(left, [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h])
    + poly(right, [x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h])
    + poly(top, [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]);
  const sky = dioramaSky(m.now);
  const night = sky.phase === "night";
  const h = m.now.getHours() + m.now.getMinutes() / 60;
  let g = "";
  const w = m.weather;
  const clear = !w || w.sun !== false;
  // Overcast skies turn grey.
  if (w?.grey) g += `<rect x="0" y="0" width="520" height="360" fill="${night ? "#0a0f1c" : "#8d99a8"}" opacity="${w.grey}"/>`;
  if (night) {
    if (clear) {
      const stars = [[40, 30], [90, 70], [150, 24], [210, 52], [300, 28], [360, 64], [460, 36], [500, 80], [120, 110], [260, 96]];
      g += stars.map(([x, y], i) => `<circle class="dio-star" style="--d:${(i * 0.7) % 4}s" cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.8}" fill="#fff" opacity="${0.5 + (i % 4) * 0.12}"/>`).join("");
      g += '<circle cx="430" cy="62" r="17" fill="#f4f1dc"/><circle cx="438" cy="56" r="15" fill="#253563" opacity=".9"/>';
    }
  } else if (clear) {
    const p = clamp((h - 6) / 14, 0, 1);
    const sx = 70 + p * 380;
    const sy = 140 - Math.sin(Math.PI * p) * 100;
    g += `<circle class="dio-glow" cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="44" fill="#ffe27a" opacity=".22"/><circle cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" r="26" fill="#ffe27a"/>`;
  }
  // Clouds drift across the sky; more and darker ones in bad weather.
  const cloudCount = w ? w.clouds : night ? 0 : 3;
  const cloudFill = w?.grey ? (night ? "#4a5468" : "#dfe4ea") : night ? "#5a6886" : "#fff";
  // Heights and sizes; the drift spreads them across the sky.
  const cloudSpots = [[70, 1], [48, 1.3], [105, 0.8], [88, 1.1], [36, 1.4], [122, 0.9]];
  for (let i = 0; i < cloudCount; i++) {
    const [y, k] = cloudSpots[i];
    const x = 0;
    const speed = (w?.wind ? 40 : 90) + i * 17;
    g += `<g class="dio-cloud" style="--t:${speed}s;--d:${loopPhase(speed, speed * (0.2 + (0.6 * i) / cloudCount))}" fill="${cloudFill}" opacity="${w?.grey ? 0.95 : 0.85}">
      <g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="0" cy="0" rx="34" ry="12"/><ellipse cx="18" cy="-8" rx="22" ry="12"/><ellipse cx="-16" cy="-4" rx="16" ry="9"/></g></g>`;
  }
  if (w?.rain) {
    const drops = w.rain > 1 ? 70 : 36;
    g += `<g class="dio-rain ${w.rain > 1 ? "heavy" : ""}" stroke="${night ? "#7f95c2" : "#7d93ad"}" stroke-width="1.4" stroke-linecap="round">`
      + Array.from({ length: drops }, (_, i) => {
        const x = (i * 137) % 540 - 10;
        const y = (i * 61) % 260;
        return `<line style="--d:-${((i * 0.37) % 1.2).toFixed(2)}s" x1="${x}" y1="${y}" x2="${x - 4}" y2="${y + 12}"/>`;
      }).join("") + "</g>";
  }
  if (w?.snow) {
    g += '<g class="dio-snow" fill="#fff">' + Array.from({ length: 40 }, (_, i) => {
      const x = (i * 131) % 520;
      const y = (i * 53) % 260;
      return `<circle style="--d:-${((i * 0.53) % 6).toFixed(2)}s" cx="${x}" cy="${y}" r="${i % 3 ? 1.6 : 2.4}"/>`;
    }).join("") + "</g>";
  }
  if (w?.fog) {
    g += '<g class="dio-fog" fill="#eef1f4">'
      + [[60, 150], [200, 185], [360, 165], [120, 230]].map(([x, y], i) => `<rect style="--d:-${i * 5}s" x="${x - 150}" y="${y}" width="300" height="18" rx="9" opacity=".45"/>`).join("")
      + "</g>";
  }
  if (w?.lightning) g += '<rect class="dio-flash" x="0" y="0" width="520" height="360" fill="#fff"/>';
  g += poly(sky.ground[0], [-4, -3, 0], [7, -3, 0], [7, 6, 0], [-4, 6, 0]);
  g += poly(sky.ground[1], [-4, 6, 0], [7, 6, 0], [7, 6, -0.35], [-4, 6, -0.35]);
  g += poly(sky.ground[2], [7, -3, 0], [7, 6, 0], [7, 6, -0.35], [7, -3, -0.35]);
  // House, clickable for the inverter details.
  const windows = night ? "#ffd86b" : "#9fd3f5";
  g += `<g class="sfc-click" data-action="inverter">`;
  g += box(0, 0, 4, 3, 2.2, "#f4efe6", "#f8f4ec", "#e3dccd");
  g += poly("#c7865a", [1.5, 3, 0], [2.3, 3, 0], [2.3, 3, 1.3], [1.5, 3, 1.3]);
  g += poly(windows, [0.4, 3, 0.9], [1.1, 3, 0.9], [1.1, 3, 1.6], [0.4, 3, 1.6]);
  g += poly(windows, [2.8, 3, 0.9], [3.6, 3, 0.9], [3.6, 3, 1.6], [2.8, 3, 1.6]);
  g += poly(windows, [4, 0.6, 0.9], [4, 1.4, 0.9], [4, 1.4, 1.6], [4, 0.6, 1.6]);
  g += poly("#d9573f", [-0.2, 3.2, 2.2], [4.2, 3.2, 2.2], [4.2, 1.5, 3.5], [-0.2, 1.5, 3.5]);
  g += poly("#e8e0d2", [4.2, -0.2, 2.2], [4.2, 3.2, 2.2], [4.2, 1.5, 3.5]);
  // PV modules on the front slope, one per optimizer when known.
  const panelList = m.panels?.panels || [];
  const count = m.config.showSolar ? clamp(panelList.length || Math.round(positiveNumber(m.config.pv_panels) || 8), 1, 24) : 0;
  const rows = count > 16 ? 3 : count > 8 ? 2 : 1;
  const cols = Math.max(1, Math.ceil(count / rows));
  const slope = (s) => [3.0 - 1.25 * s, 2.32 + 0.96 * s];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const k = r * cols + c;
      if (k >= count) continue;
      const x0 = 0.15 + c * (3.7 / cols);
      const x1 = x0 + 3.7 / cols - 0.07;
      const [ya, za] = slope(r / rows + 0.02);
      const [yb, zb] = slope((r + 1) / rows - 0.02);
      const weak = panelList[k]?.weak;
      g += poly(weak ? "#e8902c" : "#1f3d6b", [x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]);
      const [yc, zc] = slope(r / rows + 0.06);
      const [yd, zd] = slope((r + 1) / rows - 0.06);
      g += poly(weak ? "#f2b36a" : "#2c5591", [x0 + 0.05, yc, zc], [x1 - 0.05, yc, zc], [x1 - 0.05, yd, zd], [x0 + 0.05, yd, zd]);
    }
  }
  g += "</g>";
  // Battery cabinet with its charge level.
  if (m.config.showBattery) {
    g += `<g class="sfc-click" ${entityAttr(batteryEntityId(m))}>`;
    g += box(-2.6, 1.6, 1.0, 0.8, 1.6, "#e6f6ef", "#d4efe3", "#b9e2d0");
    const level = isNum(m.live.soc) ? clamp(m.live.soc, 0, 100) / 100 : 0;
    g += poly("#cfe7dc", [-2.45, 2.4, 0.3], [-1.75, 2.4, 0.3], [-1.75, 2.4, 1.3], [-2.45, 2.4, 1.3]);
    g += poly((m.config.clear_flow === true && socColor(m.live.soc)) || (level < 0.2 ? "#f26b5b" : "#1fbf86"), [-2.45, 2.4, 0.3], [-1.75, 2.4, 0.3], [-1.75, 2.4, 0.3 + level], [-2.45, 2.4, 0.3 + level]);
    g += "</g>";
  }
  // A heat pump (`heat_pump:`) in front of the house, under the window.
  if (m.heatPump) {
    g += `<g class="sfc-click" ${entityAttr(m.heatPump.entityId)}>`;
    g += box(0.25, 3.15, 1.0, 0.45, 0.62, "#f3f5f7", "#e6eaee", "#cfd6dd");
    g += `<circle cx="${P(0.62, 3.6, 0.31)[0]}" cy="${P(0.62, 3.6, 0.31)[1]}" r="5.2" fill="#46505b"/>`;
    g += "</g>";
  }
  // Pylon.
  const base = P(6, 1.2);
  const top = P(6, 1.2, 5.2);
  g += `<g stroke="#6e7f93" stroke-width="2.2" fill="none" class="sfc-click" ${entityAttr(gridEntityId(m))}>
    <path d="M${base[0] - 14} ${base[1]} L${top[0]} ${top[1]} L${base[0] + 14} ${base[1]}"/>
    <path d="M${top[0] - 22} ${top[1] + 16} H${top[0] + 22} M${top[0] - 16} ${top[1] + 40} H${top[0] + 16} M${base[0] - 9} ${base[1] - 30} L${base[0] + 9} ${base[1] - 60} M${base[0] + 9} ${base[1] - 30} L${base[0] - 9} ${base[1] - 60}"/>
  </g>`;
  // Flows.
  const roof = P(2, 2.4, 2.9);
  const inside = P(2, 1.5, 1.0);
  const bat = P(-1.6, 2.0, 1.2);
  const wallL = P(0, 2.0, 1.0);
  const pole = P(6, 1.2, 4.7);
  const wallR = P(4, 1.0, 1.9);
  const L = m.live;
  // `clear_flow` (#173): an arrow where each live flow goes.
  const route = (d, active, reverse, cls) => flowPath(d, active, reverse, cls) + (m.config.clear_flow === true && active ? srArrow(d, reverse, cls, 0.42, "dio-arrow") : "");
  g += '<g fill="none" stroke-linecap="round">';
  g += route(`M${roof} Q${roof[0] + 40} ${roof[1] + 30} ${inside}`, L.solarActive, false, "pv");
  if (m.config.showBattery) g += route(`M${bat} Q${(bat[0] + wallL[0]) / 2} ${bat[1] - 30} ${wallL}`, L.chargeActive || L.dischargeActive, L.chargeActive, "battery");
  g += route(`M${pole} Q${(pole[0] + wallR[0]) / 2} ${pole[1] + 30} ${wallR}`, L.importActive || L.exportActive, L.exportActive, "grid");
  if (m.heatPump) g += route(`M${P(1.25, 3.0, 0.9)} Q${P(1.3, 3.2, 0.8)} ${P(1.0, 3.38, 0.62)}`, m.heatPump.active, false, "load");
  if (m.ev) {
    const plug = P(4, 2.6, 0.7);
    const port = P(4.5, 2.05, 0.42);
    g += route(`M${plug} Q${(plug[0] + port[0]) / 2 + 6} ${Math.max(plug[1], port[1]) + 10} ${port}`, m.ev.charging, false, "load");
  }
  g += "</g>";
  // An electric car in front of the house, with its charger on the wall.
  const ev = m.ev;
  if (ev) {
    g += `<g class="sfc-click" ${entityAttr(ev.entityId)}>`;
    g += poly("#3a4a5c", [4, 2.35, 0.45], [4, 2.85, 0.45], [4, 2.85, 1.15], [4, 2.35, 1.15]);
    g += poly(ev.charging ? "#2fd39a" : "#8a99aa", [4, 2.5, 0.85], [4, 2.7, 0.85], [4, 2.7, 0.95], [4, 2.5, 0.95]);
    g += evCarSvg(night, ev.color, ev.charging, undefined, ev);
    g += "</g>";
  }
  const tree = ev ? P(3, 5.6) : P(5.6, 4.6);
  g += `<rect x="${tree[0] - 3}" y="${tree[1] - 26}" width="6" height="26" fill="#8a6b4a"/><circle cx="${tree[0]}" cy="${tree[1] - 38}" r="18" fill="${night ? "#3f7a55" : "#5fb878"}"/><circle cx="${tree[0] + 10}" cy="${tree[1] - 30}" r="12" fill="${night ? "#356a49" : "#4fa868"}"/>`;
  return { svg: g, sky };
}

// Diorama's showroom style (the default since 2.2.0, #150; `diorama_style:
// classic` brings back the drawn scene): a rendered
// house in the style of an EV maker's app, by day and by night (WebP,
// 1000 × 671, blob URLs as for the car). Flows run over the picture; the
// points below are in the picture's own pixels (2000 × 1342).
const SHOWROOM_WEBP = {
  day: "UklGRkw2AABXRUJQVlA4IEA2AABQkwGdASroA58CPqFOoU2mJCqsInCJgYAUCWlu+ltR+30/XY4+v+kufm1d7Xzg/8Hj49PPgW53XYT///IeeF+IbPvihrmru+cOTtLk+Lx6fsf/SyR6dZ3tt5PL5H6j/2ndDtHlc6/N7N/zP+L9BT8U/kn+S/q/rlQsei1B35t/jPTxntf1ej7078CU1Ro91Bf5UJ3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD965W//7Xv9bG60Twfvng/fPB++eD988H754P3zwfvng/fPB++X8pbP2cDf/ZHuUHyuZMxMJIMGiETq1hCRFwfvng/fPB++eD988H754P3zwfvnaD/NLf+84TTlP8lqjb9CDshv/gwHa6XhUA4aZmAcVB1awhIi4P3zwfvng/fPB++eD988H752if38ZSg4Q8Gu9B/sHlO//89GCg+fE/jNQEHuNgYNIf6HgWZo6pBFhQdWsISIuD988H753BedB1awhIi4KHmB//Lp8pzMgTthOCTvDifTKHqeg2Ui8vs4s8AgtSs3/3Us9XKnw61ZnHDJ0coiLg/fPB++eD988H754P3zwfvng/Vfr7V++af/0573vgHXjy0vXcbkEZQLj/+ECpe47w3/9SBbAtQhbXA8UC8YEFBhwAU8ZN8eyXn0/TwXh4dWsISIuD988H754P3zwfvng/fL/BqW/Gmi3wZ6DhIMf+mS4IBN1xey0hj+TgURv1Stk/yTZGJg//bAP3bawfuzz4IgbhkBZA9KR9bc1IWKdZzLB++eCHpVNevCLCg6tYQkRcH+zl++eD1XrwU//irPPilyfL6mR+wcdPYR7sH8Xv/9qqf5ukJrs21LZkeYU+U4MjWvSN0/sAWGtALL/7Kxxv/hg/TbrXr+H9dqQa1VuPRdta0fRDrGrqNbrYQdkpWvvjH4L988H754P30AaFwfvl/dgK/m5Wt91P777b/4IKExOA+4x0dlpLqYfkX/2GPp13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58qH1nTzH9574b+/N5v6On+EFAvDjqebZjJN8GI00BwJf4j7Nqsmw9y4Fza3zwgqP3zwfvng/fPB++dp9Sz979ElkTVtbav39SpVBAuTPFCgqS+wTDUCxOJzfCyKCwc9H2eEzP2iM8bOIJwjBwywnKi2l2H3gdiP+yBNguBhzGw5NyCbLvb7fj7PrPoiLg/fPB++eD988H754P3pDpxsNqx/4x0H9xBW8R6Ftye85/pR+kP/5N/6qv/9CXOhQdWsISIuD988H754P3zwgCpDswVSE0AHLxFXRNkvnQdX9j7rN////gwPA+mGHnoiLg/fPB++eD988H754P3zwfvV/CCRqjWU52VMWdSR8qAcDEuHGVbq+N3Ly7f5R5n4+iIuD988H754P3zwfvng/fPB++eEcJw/lLVunK+A2wErIg8P2ob//P6uBuHwGdSZ0KDq1hCRFwfvng/fPB++eD988H754P1m4By1byifaS8Q0Y5xj//v3GJP/17xp1awhIi4P3zwfvng/fPB++eD988H754P3zwRXV61fIfWS7Z3NtTmxW3AdCg6tYQkRcH754P3zwfvng/fPB++eD988H77bgRE8H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD988H754P3zwfvng/fPB++eD98uAAP7/SNMQAAAzgAAAAAAAAAAAAAAAAAAAAg2kQvYu6bdgGZdwkIjWDqHw54Pc2q3jkrwxD3wOVONL5S+h6NWxbV0UC/85btHTuwqAAABdzX22dIMi+BEmvVxMIoXWYgHR6lpDhrxn0NmNNa1TxMMXh8WkT1L70tmkEPNA6auXykCTEP5w0xty7W/KIt9PGcm9p99DUlbLHCCBBarM/neEyPFLRqAMg9suLFZgQBpSEQAABK2yfhT1qhaWLxhcCd0mCbRm6znxJyQWW++FKwlV1AO2HS0wR2z/HQaey2qWzfcRAwsRciKVqTRekWZ4Wwv+oR3Aotb9S2jhQ7JJ3ggYDmfsOgY+7GM3cxm7cxIcjiIVTqGIgPXjuOE2TUch7a+ZlVxbQXB6P+ijd/XrVuaJz5foNWewL+dJZRbvprYGXtxDNOGmwAAArecJcJESap3akPV/RzEs5NXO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",
  night: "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",
};
const showroomUrls = {};

function showroomImage(kind) {
  if (showroomUrls[kind]) return showroomUrls[kind];
  try {
    const bytes = Uint8Array.from(atob(SHOWROOM_WEBP[kind]), (c) => c.charCodeAt(0));
    showroomUrls[kind] = URL.createObjectURL(new Blob([bytes], { type: "image/webp" }));
  } catch (error) {
    showroomUrls[kind] = `data:image/webp;base64,${SHOWROOM_WEBP[kind]}`;
  }
  return showroomUrls[kind];
}

// The showroom scene in the picture's own pixels (2000 × 1342), cropped to
// the house. Live flows are thin glowing lines with a running pulse. The
// values (`showroom_labels`) are either a strip along the bottom of the
// picture (`bar`, the default) or small chips with an icon beside each
// element (`icons`).
const SR_VIEW = [140, 30, 1720, 1312];
const SR_ICONS = {
  pylon: '<svg viewBox="0 0 24 24"><path d="M12 2 7.5 22M12 2l4.5 20M7 7h10M5.5 12h13M9.2 7l6.3 5M14.8 7l-6.3 5M8.4 12l7.6 6M15.6 12 8 18"/></svg>',
  heatPump: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="14.5" cy="12" r="4"/><path d="M14.5 9.5v5M12 12h5M5.5 9.5h3M5.5 12h3M5.5 14.5h3"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M3 17v-4.5L5.5 7h13l2.5 5.5V17"/><path d="M3 13h18M5 17h2M17 17h2"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
};

// An arrowhead where a showroom route ends, pointing the way the power goes
// (#173): at the path's end, or at its start when the power runs back.
function srArrow(d, reverse, cls, size = 1, kind = "sr-arrow") {
  const n = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
  const [tx, ty, fx, fy] = reverse ? [n[0], n[1], n[2], n[3]] : [n[n.length - 2], n[n.length - 1], n[n.length - 4], n[n.length - 3]];
  const a = Math.atan2(ty - fy, tx - fx);
  const at = (dx, dy) => `${(tx + dx * Math.cos(a) - dy * Math.sin(a)).toFixed(1)} ${(ty + dx * Math.sin(a) + dy * Math.cos(a)).toFixed(1)}`;
  return `<path class="${kind} ${cls}" d="M${at(0, 0)}L${at(-52 * size, -24 * size)}L${at(-36 * size, 0)}L${at(-52 * size, 24 * size)}Z"/>`;
}

// A battery level's colour, in 10% steps from red (empty) through yellow
// to green (full) (#173).
function socColor(soc) {
  if (!isNum(soc)) return null;
  return `hsl(${Math.round(clamp(soc, 0, 100) / 10) * 12} 80% 45%)`;
}

// The battery cabinet in the showroom picture (#173): its front face lit in
// the colour of the battery level and filled up to it, so it is easy to find
// and its charge is plain to see.
function srBattery(soc) {
  const colour = socColor(soc) || "#8a99aa";
  const level = isNum(soc) ? clamp(soc, 0, 100) / 100 : 0;
  const up = 94 * level;
  return `<g class="sr-bat" style="--sr-soc:${colour}">
    <path class="sr-bat-glow" d="M783 868L842 890V1003L783 983Z"/>
    <path class="sr-bat-well" d="M793 882L833 897V988L793 974Z"/>
    ${level > 0 ? `<path class="sr-bat-fill" d="M793 ${(974 - up).toFixed(1)}L833 ${(988 - up).toFixed(1)}V988L793 974Z"/>` : ""}
  </g>`;
}

// The heat pump's outdoor unit in the showroom picture: a light grey casing
// with a dark fan grille, shaded like the house, dimmed at night.
function srHeatPump(night) {
  const { poly, box } = scIso(468, 905, 24);
  const fan = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2) * 0.62 + 0.35, 0.5, 1.05 + Math.sin((i / 16) * Math.PI * 2) * 0.62]);
  const hub = Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * Math.PI * 2) * 0.16 + 0.35, 0.5, 1.05 + Math.sin((i / 10) * Math.PI * 2) * 0.16]);
  return `<g class="sr-hp" ${night ? 'opacity=".62"' : ""}>
    <ellipse cx="478" cy="925" rx="62" ry="15" fill="rgba(0,0,0,.14)"/>
    ${box(-1.7, -0.5, 3.4, 1.0, 2.1, "#f7f8f9", "#eceff2", "#d3d9df")}
    ${poly("#434c56", ...fan)}${poly("#9aa5b1", ...hub)}
    ${poly("#d9dee3", [-1.45, 0.5, 0.35], [-0.75, 0.5, 0.35], [-0.75, 0.5, 1.75], [-1.45, 0.5, 1.75])}
  </g>`;
}

function showroomScene(m, night) {
  const { t, locale, live: L } = m;
  const icons = m.config.showroom_labels === "icons";
  // `clear_flow`: arrows on the flows and the battery cabinet in its level's
  // colour (#173); off by default, so the picture stays realistic.
  const clear = m.config.clear_flow === true;
  const [X0, Y0, W, H] = SR_VIEW;
  const pos = (x, y) => `left:${(((x - X0) / W) * 100).toFixed(2)}%;top:${(((y - Y0) / H) * 100).toFixed(2)}%`;
  let flows = "";
  // A route carrying power: a faint line and a pulse running the way it flows.
  const flow = (cls, d, active, reverse) => {
    if (!active) return;
    flows += `<path class="sr-line ${cls}" d="${d}"/><path class="sr-pulse ${cls} ${reverse ? "rev" : ""}" d="${d}" pathLength="100" filter="url(#sr-glow)"/>${clear ? srArrow(d, reverse, cls) : ""}`;
  };
  // [class, icon, name, value, note, entity, chip anchor [x, y], chip placement],
  // by kind; put in `showroom_order` below.
  const byKind = {};
  if (m.config.showSolar) {
    flow("pv", "M1060 440 Q1150 620 1135 870", L.solarActive, false);
    byKind.solar = ["pv", MINI_ICONS.sun, t.solar, formatPower(L.solar, locale), "", m.ids.live.solar, [1000, 285], "u"];
  }
  if (m.config.showBattery) {
    flow("battery", "M840 935 Q990 990 1125 910", L.chargeActive || L.dischargeActive, L.chargeActive);
    const note = L.dischargeActive ? `−${formatPower(L.discharge, locale)}` : L.chargeActive ? `+${formatPower(L.charge, locale)}` : t.idle.toLowerCase();
    byKind.battery = ["battery", L.chargeActive ? MINI_ICONS.charge : MINI_ICONS.discharge, t.battery, formatPercent(L.soc, locale), note, batteryEntityId(m), [770, 935], "l", null, clear ? socColor(L.soc) : null];
  }
  flow("grid", "M1683 392 Q1560 560 1412 566 Q1300 700 1140 880", L.importActive || L.exportActive, L.exportActive);
  const gridValue = L.importActive ? L.gridImport : L.exportActive ? L.gridExport : Math.abs(L.grid);
  byKind.grid = ["grid", SR_ICONS.pylon, t.grid, formatPower(gridValue, locale), gridStatus(m).toLowerCase(), gridEntityId(m), [1740, 330], "ul"];
  byKind.home = ["load", MINI_ICONS.home, t.home, formatPower(L.load, locale), "", m.ids.live.load, [1050, 1060], "d"];
  let car = "";
  if (m.ev) {
    flow("load", "M1150 910 Q1270 985 1400 960", m.ev.charging, false);
    const value = m.ev.charging ? formatPower(m.ev.power, locale) : isNum(m.ev.soc) ? formatPercent(m.ev.soc, locale) : t.idle;
    // Always "EV" beside the others' kinds; a name of the car is its tooltip.
    byKind.ev = ["ev", SR_ICONS.car, t.evShort, value, m.ev.charging && isNum(m.ev.soc) ? formatPercent(m.ev.soc, locale) : "", m.ev.entityId, [1580, 1110], "d", m.ev.name];
    car = evCarSvg(night, m.ev.color, m.ev.charging, [1330, 805, 380, 264], m.ev);
  }
  // A heat pump (`heat_pump:`, #173): its outdoor unit on the ground by the
  // left wall, a short line from the wall while it runs.
  let heatPump = "";
  const hp = m.heatPump;
  if (hp) {
    flow("load", "M610 880 Q575 902 530 896", hp.active, false);
    byKind.heat_pump = ["load", SR_ICONS.heatPump, hp.name || t.heatPump, formatPower(hp.power, locale), "", hp.entityId, [470, 985], "d"];
    heatPump = srHeatPump(night);
  }
  const items = showroomOrder(m.config).map((kind) => byKind[kind]).filter(Boolean);
  const tip = (name, extra) => escapeHtml(extra ? `${name} · ${extra}` : name);
  const tags = icons
    ? items.map(([cls, icon, name, value, note, id, [x, y], place, extra, tint]) => `
      <button class="sr-chip ${cls} at-${place}" style="${pos(x, y)}${tint ? `;--sr-c:${tint}` : ""}" title="${tip(name, extra)}" ${entityAttr(id)}><span class="sr-ic">${icon}</span><b>${escapeHtml(value)}</b>${note ? `<em>${escapeHtml(note)}</em>` : ""}</button>`).join("")
    : `<div class="sr-strip">${items.map(([cls, icon, name, value, note, id, , , extra, tint]) => `
      <button class="sr-cell ${cls}" ${tint ? `style="--sr-c:${tint}"` : ""} title="${tip(name, extra)}" ${entityAttr(id)}><span class="sr-ic">${icon}</span><small>${escapeHtml(name)}</small><b>${escapeHtml(value)}</b>${note ? `<em>${escapeHtml(note)}</em>` : ""}</button>`).join("")}</div>`;
  const svg = `<svg viewBox="${SR_VIEW.join(" ")}" aria-hidden="true">
      <defs><filter id="sr-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="2000" height="1342"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <image href="${showroomImage(night ? "night" : "day")}" x="0" y="0" width="2000" height="1342" preserveAspectRatio="none"/>
      ${clear && m.config.showBattery ? srBattery(L.soc) : ""}${heatPump}${car}<g fill="none">${flows}</g>
    </svg>`;
  return { svg, tags };
}

// The day so far below the scene: today's tiles (`today`) and where the
// home's power came from (`sources`) and where today's solar went
// (`production`). Diorama, Aurora and Schematic (#163, #173).
function todayOverview(m) {
  const { t, locale } = m;
  const when = batteryWhen(m);
  const today = m.today;
  const load = today.load;
  const imported = isNum(today.gridImport) ? today.gridImport : 0;
  const fromBattery = isNum(today.discharge) ? today.discharge : 0;
  // Virtual storage: the import balanced by export within the same hour.
  const fromVirtual = m.virtualStorage?.day ? clamp(m.virtualStorage.day.balanced, 0, imported) : 0;
  const fromGrid = imported - fromVirtual;
  // Shares of everything that came in. The grid can bring more than the home
  // used (a battery charged from it at night), so they are scaled to add up
  // to 100%.
  const parts = [Math.max(0, load - imported - fromBattery), fromBattery, fromVirtual, fromGrid];
  const inflow = Math.max(load, parts.reduce((sum, v) => sum + v, 0));
  const shares = isNum(load) && load > 0.05 ? parts.map((v) => clamp((v / inflow) * 100, 0, 100)) : null;
  const ownShare = todayOwnShare(m);
  const showChips = sectionShown(m, "today");
  const showShare = Boolean(shares) && sectionShown(m, "sources");
  // Where today's solar went (#163): the home, the battery, the grid. Export
  // and charging are capped by the production, so a battery charged from the
  // grid at night does not count as solar.
  const solar = today.solar;
  const exported = isNum(today.gridExport) ? clamp(today.gridExport, 0, solar) : 0;
  const charged = isNum(today.charge) && m.config.showBattery ? clamp(today.charge, 0, solar - exported) : 0;
  const production = m.config.showSolar && isNum(solar) && solar > 0.05
    ? [solar - exported - charged, charged, exported].map((v) => clamp((v / solar) * 100, 0, 100))
    : null;
  // Off unless `sections:` lists it: one more bar is not for everyone.
  const showProduction = Boolean(production) && Boolean(m.sections?.includes("production"));
  const productionParts = [["load", t.home], ["battery", t.battery], ["grid", t.grid]];
  return `
    ${showChips || showShare || showProduction ? `<div class="dio-bottom">
      ${showChips ? `<div class="dio-chips">
        ${m.config.showSolar
          ? `<button class="dio-chip sun" ${entityAttr(m.ids.energy.solar)}><small>${escapeHtml(t.chipRoof)}</small><b>${escapeHtml(formatEnergy(today.solar, locale))}</b>${pvForecastNote(m) ? `<em>${escapeHtml(pvForecastNote(m))}</em>` : ""}</button>`
          : `<button class="dio-chip grid" ${entityAttr(m.ids.energy.gridImport)}><small>${escapeHtml(t.gridImport)}</small><b>${escapeHtml(formatEnergy(today.gridImport, locale))}</b></button>`}
        ${m.config.showBattery
          ? `<button class="dio-chip bat" ${entityAttr(batteryEntityId(m))}><small>${escapeHtml(when.label)}</small><b>${escapeHtml(when.value)}</b></button>`
          : `<button class="dio-chip grid" ${entityAttr(m.ids.energy.gridExport)}><small>${escapeHtml(t.gridExport)}</small><b>${escapeHtml(formatEnergy(today.gridExport, locale))}</b></button>`}
        <button class="dio-chip home" ${entityAttr(m.ids.energy.load)}><small>${escapeHtml(t.chipHome)}</small><b>${escapeHtml(formatEnergy(today.load, locale))}</b></button>
      </div>` : ""}
      ${showShare ? `
        <div class="dio-share">
          <header>${escapeHtml(t.whereFrom)}<span>${escapeHtml(t.autarky.toLowerCase())} ${escapeHtml(formatPercent(ownShare, locale))}</span></header>
          <div class="dio-track">${[["pv", t.solar], ["battery", t.battery], ["vstore", t.vsShort], ["grid", t.grid]]
            .map(([cls, name], i) => `<div class="${cls}" style="width:${shares[i]}%" title="${escapeHtml(`${name} ${formatPercent(shares[i], locale)}`)}"></div>`).join("")}</div>
          <div class="dio-legend">${[["pv", t.solar], ["battery", t.battery], ["vstore", t.vsShort], ["grid", t.grid]]
            .map(([cls, name], i) => (shares[i] >= 0.5 ? `<span class="${cls}">${escapeHtml(name)} ${escapeHtml(formatPercent(shares[i], locale))}</span>` : "")).join("")}</div>
        </div>` : ""}
      ${showProduction ? `
        <div class="dio-share production">
          <header>${escapeHtml(t.whereTo)}<span>${escapeHtml(t.selfUse.toLowerCase())} ${escapeHtml(formatPercent(100 - production[2], locale))}</span></header>
          <div class="dio-track">${productionParts
            .map(([cls, name], i) => `<div class="${cls}" style="width:${production[i]}%" title="${escapeHtml(`${name} ${formatPercent(production[i], locale)}`)}"></div>`).join("")}</div>
          <div class="dio-legend">${productionParts
            .map(([cls, name], i) => (production[i] >= 0.5 ? `<span class="${cls}">${escapeHtml(name)} ${escapeHtml(formatPercent(production[i], locale))}</span>` : "")).join("")}</div>
        </div>` : ""}
    </div>` : ""}`;
}

function renderDiorama(m) {
  const { t, locale, live } = m;
  const { svg, sky } = dioramaScene(m);
  const showroom = m.config.diorama_style !== "classic";
  const photoNight = showroom && (sky.phase === "night" || m.dark);
  const room = showroom ? showroomScene(m, photoNight) : null;
  const pill = (x, y, cls, value, note, entityId) => `
    <button class="dio-pill ${cls}" style="left:${((x / 520) * 100).toFixed(1)}%;top:${((y / 360) * 100).toFixed(1)}%" ${entityAttr(entityId)}>
      <i class="${cls}"></i>${escapeHtml(value)} <small>${escapeHtml(note)}</small>
    </button>`;
  const batteryNote = live.dischargeActive ? `−${formatPower(live.discharge, locale)}` : live.chargeActive ? `+${formatPower(live.charge, locale)}` : t.idle;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  return `
    ${sectionShown(m, "flow") ? `<div class="dio-scene ${showroom ? `showroom ${photoNight ? "night" : "day"}` : ""} ${m.config.clear_flow === true ? "clear" : ""}" style="--sky-a:${sky.sky[0]};--sky-b:${sky.sky[1]}">
      ${room ? room.svg : `<svg viewBox="0 0 520 360" aria-hidden="true">${svg}</svg>`}
      ${room ? '<div class="dio-head">' : ""}<div class="dio-title"><h1>${escapeHtml(m.name)}</h1>${liveBadge(m)}</div>
      <div class="dio-clock">${escapeHtml(clockText(m))}${isNum(m.weather?.temperature) ? ` <button class="dio-temp" ${entityAttr(m.weather.entityId)}>${escapeHtml(`${formatNumber(m.weather.temperature, locale, 0)}${m.weather.unit}`)}</button>` : ""}</div>${room ? "</div>" : ""}
      ${room ? room.tags : `
      ${m.config.showSolar ? pill(288, 78, "pv", formatPower(live.solar, locale), t.fromRoof, m.ids.live.solar) : ""}
      ${m.config.showBattery ? pill(22, 208, "battery", formatPercent(live.soc, locale), batteryNote, batteryEntityId(m)) : ""}
      ${pill(378, 240, "grid", formatPower(gridValue, locale), live.gridOff ? t.gridOff.toLowerCase() : `${live.exportActive ? "↑ " : live.importActive ? "↓ " : ""}${t.grid.toLowerCase()}`, gridEntityId(m))}
      ${pill(m.ev ? 70 : 120, 296, "load", formatPower(live.load, locale), t.inHome, m.ids.live.load)}
      ${m.heatPump ? pill(22, 158, "load", formatPower(m.heatPump.power, locale), (m.heatPump.name || t.heatPump).toLowerCase(), m.heatPump.entityId) : ""}
      ${m.ev ? pill(342, 294, "load", m.ev.charging ? formatPower(m.ev.power, locale) : isNum(m.ev.soc) ? formatPercent(m.ev.soc, locale) : t.idle,
        m.ev.charging && isNum(m.ev.soc) ? formatPercent(m.ev.soc, locale) : m.ev.name || t.evCar, m.ev.entityId) : ""}`}
    </div>` : ""}
    ${todayOverview(m)}
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// Aurora: neon rings on a night sky.
// --------------------------------------------------------------------------

function renderAurora(m) {
  const { t, locale, live } = m;
  const W = 476;
  const H = 330;
  const pos = (x, y) => `left:${((x / W) * 100).toFixed(2)}%;top:${((y / H) * 100).toFixed(2)}%`;
  const ring = (cls, x, y, label, value, unit, note, entityId, extra = "") => {
    const [number, u] = value;
    return `
      <button class="aur-node ${cls}" style="${pos(x, y)}" ${entityId === "inverter" ? 'data-action="inverter"' : entityAttr(entityId)}>
        <span class="aur-ring">${extra}<span><small>${escapeHtml(label)}</small><b>${escapeHtml(number)}</b><small>${escapeHtml(unit || u)}</small></span></span>
        ${note ? `<em>${escapeHtml(note)}</em>` : ""}
      </button>`;
  };
  const soc = isNum(live.soc) ? clamp(live.soc, 0, 100) : 0;
  const socArc = `<svg class="aur-soc" viewBox="0 0 110 110"><circle cx="55" cy="55" r="52"/><circle class="on" cx="55" cy="55" r="52" stroke-dasharray="${(soc / 100 * 326.7).toFixed(1)} 326.7" transform="rotate(-90 55 55)"/></svg>`;
  const f = m.forecast;
  const batteryNote = f.mode === "charging" || f.mode === "discharging" ? `${f.mode === "charging" ? t.chipFull : t.chipLasts} ${formatWhen(f.at, locale)}` : batteryStatus(m);
  const batteryFlow = live.dischargeActive ? -live.discharge : live.charge;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  const flowLabel = (x, y, cls, active, value) => active
    ? `<text class="aur-flow-label ${cls}" x="${x}" y="${y}">${escapeHtml(formatPower(value, locale))}</text>` : "";
  const sub = [m.config.showSolar && positiveNumber(m.config.pv_capacity) && `${formatNumber(positiveNumber(m.config.pv_capacity), locale, 1)} kWp`,
    f.capacity && formatEnergy(f.capacity, locale)].filter(Boolean).join(" · ");
  return `
    <div class="aur-grain"></div>
    <header class="aur-header">
      <div><h1>${escapeHtml(m.name)}</h1>${sub ? `<div class="aur-sub">${escapeHtml(sub)}</div>` : ""}</div>
      <div class="aur-live ${m.status.state}"><i></i>${escapeHtml(m.t[m.status.state])} ${escapeHtml(clockText(m))}</div>
    </header>
    <div class="aur-stage">
      <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
        <defs><filter id="aur-glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
        <g fill="none" stroke-linecap="round">
          ${m.config.showSolar ? flowPath("M238 104 L238 147", live.solarActive, false, "pv", 'filter="url(#aur-glow)"') : ""}
          ${m.config.showBattery ? flowPath("M108 165 Q165 148 220 165", live.chargeActive || live.dischargeActive, live.chargeActive, "battery", 'filter="url(#aur-glow)"') : ""}
          ${flowPath("M256 165 Q311 148 368 165", live.importActive || live.exportActive, live.importActive, "grid", 'filter="url(#aur-glow)"')}
          ${flowPath("M238 183 L238 236", live.loadActive, false, "load", 'filter="url(#aur-glow)"')}
        </g>
        ${flowLabel(248, 130, "pv", live.solarActive, live.solar)}
        ${flowLabel(132, 146, "battery", live.chargeActive || live.dischargeActive, Math.abs(batteryFlow))}
        ${flowLabel(300, 146, "grid", live.importActive || live.exportActive, gridValue)}
      </svg>
      ${m.config.showSolar ? ring("pv", 238, 58, t.legendPv, powerParts(live.solar, locale), "", pvForecastNote(m) || (live.solarActive ? "" : t.idle), m.ids.live.solar) : ""}
      ${!m.config.showBattery ? "" : ring("battery", 62, 165, t.legendSoc, [formatPercent(live.soc, locale), ""], batteryFlow ? `${batteryFlow < 0 ? "−" : "+"}${formatPower(Math.abs(batteryFlow), locale)}` : t.idle, batteryNote, batteryEntityId(m), socArc)}
      ${ring("grid", 414, 165, t.grid, powerParts(gridValue, locale), "", gridStatus(m), gridEntityId(m))}
      ${ring("home", 238, 282, t.home, powerParts(live.load, locale), "", "", m.ids.live.load)}
      <button class="aur-hub" style="${pos(238, 165)}" data-action="inverter" title="${escapeHtml(t.inverterDetails)}">${MINI_ICONS.chip}</button>
    </div>
    ${todayOverview(m)}
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// Paper: an editorial page with a Sankey diagram of where the power goes.
// --------------------------------------------------------------------------

// Where the power comes from right now, as shares that add up to 100%.
// Sources are allocated to the uses in proportion, as in the Sankey.
function liveSources(m) {
  const { live } = m;
  const items = [
    ["pv", m.t.solar, m.config.showSolar ? live.solar : 0, m.ids.live.solar],
    ["battery", m.t.battery, live.discharge, batteryEntityId(m)],
    ["grid", m.t.grid, live.gridImport, gridEntityId(m)],
  ];
  const total = items.reduce((sum, [, , value]) => sum + (value > ACTIVE_W ? value : 0), 0);
  const shares = items.map(([, , value]) => (total > 0 && value > ACTIVE_W ? (value / total) * 100 : 0));
  const rounded = shares.map(Math.round);
  const drift = 100 - rounded.reduce((a, b) => a + b, 0);
  if (total > 0 && drift) rounded[shares.indexOf(Math.max(...shares))] += drift;
  return { items, total, shares: rounded };
}

function sankeyHtml(m) {
  const { live, t, locale } = m;
  const sources = liveSources(m).items.filter(([, , value]) => value > ACTIVE_W);
  const sinks = [
    ["load", t.home, live.load, m.ids.live.load],
    ["battery", t.battery, live.charge, batteryEntityId(m)],
    ["grid", t.grid, live.gridExport, gridEntityId(m)],
  ].filter(([, , value]) => value > ACTIVE_W);
  if (!sources.length || !sinks.length) return `<div class="pap-quiet">${escapeHtml(t.idle)}</div>`;
  // Balance both sides: what goes in but is not measured going out is the
  // inverter's losses and own use; the reverse is an unmeasured source.
  const sourceTotal = sources.reduce((s, [, , v]) => s + v, 0);
  const sinkTotal = sinks.reduce((s, [, , v]) => s + v, 0);
  if (sourceTotal - sinkTotal > ACTIVE_W) sinks.push(["loss", t.losses, sourceTotal - sinkTotal, null]);
  if (sinkTotal - sourceTotal > ACTIVE_W) sources.push(["other", t.otherSource, sinkTotal - sourceTotal, null]);
  const total = Math.max(sourceTotal, sinkTotal);
  const W = 468;
  const H = 200;
  const gap = 14;
  const scale = (H - gap * (Math.max(sources.length, sinks.length) - 1)) / total;
  const stack = (items) => {
    let y = 0;
    return items.map(([kind, label, value, entityId]) => {
      const node = { kind, label, value, entityId, y, h: Math.max(2, value * scale), used: 0 };
      y += node.h + gap;
      return node;
    });
  };
  const left = stack(sources);
  const right = stack(sinks);
  let ribbons = "";
  let flows = "";
  // Each source feeds every use in proportion to the use's share.
  for (const s of left) {
    for (const k of right) {
      const h = ((s.value * k.value) / total) * scale;
      if (h < 0.5) continue;
      const y0 = s.y + s.used;
      const y1 = k.y + k.used;
      s.used += h;
      k.used += h;
      ribbons += `<path class="pap-ribbon ${s.kind}" d="M10 ${y0.toFixed(1)} C${W / 2} ${y0.toFixed(1)} ${W / 2} ${y1.toFixed(1)} ${W - 10} ${y1.toFixed(1)} L${W - 10} ${(y1 + h).toFixed(1)} C${W / 2} ${(y1 + h).toFixed(1)} ${W / 2} ${(y0 + h).toFixed(1)} 10 ${(y0 + h).toFixed(1)} Z"/>`;
      // Dots running along the middle of the ribbon, source to use.
      if (h >= 3) {
        const a = y0 + h / 2;
        const b = y1 + h / 2;
        flows += `<path class="sfc-flow pap-flow" d="M14 ${a.toFixed(1)} C${W / 2} ${a.toFixed(1)} ${W / 2} ${b.toFixed(1)} ${W - 14} ${b.toFixed(1)}"/>`;
      }
    }
  }
  const bars = left.map((s) => `<rect class="pap-node ${s.kind}" x="0" y="${s.y.toFixed(1)}" width="10" height="${s.h.toFixed(1)}"/>`).join("")
    + right.map((k) => `<rect class="pap-node sink ${k.kind}" x="${W - 10}" y="${k.y.toFixed(1)}" width="10" height="${k.h.toFixed(1)}"/>`).join("");
  const label = (node, side) => `
    <button class="pap-label ${side} ${node.kind}" style="top:${((Math.max(0, node.y + node.h / 2 - 16) / H) * 100).toFixed(1)}%" ${entityAttr(node.entityId)}>
      <b>${escapeHtml(formatPower(node.value, locale))}</b>${escapeHtml(node.label)}${node.kind === "battery" && isNum(live.soc) ? ` · ${escapeHtml(formatPercent(live.soc, locale))}` : ""}
    </button>`;
  return `
    <div class="pap-cols"><span>${escapeHtml(t.sankeyFrom)}</span><span>${escapeHtml(t.sankeyTo)}</span></div>
    <div class="pap-sankey">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="pap-fade" x1="0" x2="1" y1="0" y2="0">
            <stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff"/>
            <stop offset=".6" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/>
          </linearGradient>
          <mask id="pap-mask" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#pap-fade)"/></mask>
        </defs>
        ${ribbons}<g mask="url(#pap-mask)">${flows}</g>${bars}</svg>
      ${left.map((n) => label(n, "left")).join("")}
      ${right.map((n) => label(n, "right")).join("")}
    </div>`;
}

// One or two sentences about the moment, as HTML with <em> highlights.
// Used by Paper and by the crawl of the Galaxy theme.
function liveSentence(m) {
  const { t, locale, live } = m;
  let lede = "";
  const sourcesNow = liveSources(m);
  if (live.load > ACTIVE_W && sourcesNow.total > 0) {
    const names = [t.paperSun, t.paperBattery, t.paperGrid];
    const parts = sourcesNow.shares.map((pct, i) => [names[i], pct]).filter(([, pct]) => pct > 0);
    lede = parts.length === 1
      ? fill(t.paperOnly, { source: `<em>${parts[0][0]}</em>` })
      : fill(t.paperMix, { parts: parts.map(([name, pct]) => `${name} <em>${pct}%</em>`).join(", ") });
  }
  const f = m.forecast;
  if (f.mode === "discharging") lede += ` ${fill(t.paperLasts, { time: `<em>${formatWhen(f.at, locale)}</em>` })}`;
  if (f.mode === "charging") lede += ` ${fill(t.paperFull, { time: `<em>${formatWhen(f.at, locale)}</em>` })}`;
  if (live.gridOff) lede += ` <em>${escapeHtml(t.gridOff)}.</em>`;
  if (live.exportActive) lede += ` ${fill(t.paperExport, { power: `<em>${formatPower(live.gridExport, locale)}</em>` })}`;
  return lede.trim().replace(/<(?!\/?em>)/g, "&lt;");
}

function renderPaper(m) {
  const { t, locale, live } = m;
  const load = live.load;
  const lede = liveSentence(m);
  const date = m.now.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  return `
    <div class="pap-eyebrow"><span>${escapeHtml(m.name)}</span><span>${escapeHtml(date)} · ${escapeHtml(clockText(m))} ${liveBadge(m)}</span></div>
    <h1 class="pap-headline" ${entityAttr(m.ids.live.load)}>${escapeHtml(fill(t.paperHeadline, { power: formatPower(load, locale) }))}</h1>
    ${lede ? `<p class="pap-lede">${lede}</p>` : ""}
    <hr>
    ${sankeyHtml(m)}
    ${m.hasDetails ? `<button type="button" class="sfc-link pap-inverter" data-action="inverter">${escapeHtml(t.inverterDetails)} →</button>` : ""}
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// LCARS: a starship operations panel.
// --------------------------------------------------------------------------

function lcarsSegments(value, max, count = 16) {
  const on = isNum(value) && value > ACTIVE_W ? clamp(Math.ceil((value / max) * count), 1, count) : 0;
  return Array.from({ length: count }, (_, i) => (i < on ? `<i class="on" style="--i:${i};--n:${on - 1}"></i>` : "<i></i>")).join("");
}

function renderLcars(m) {
  const { t, locale, live } = m;
  const max = Math.max(3000, (positiveNumber(m.config.pv_capacity) || 0) * 1000, live.solar, live.load, live.charge, live.discharge, live.gridImport, live.gridExport);
  const row = (cls, label, value, entityId) => `
    <button class="lc-row ${cls}" ${entityAttr(entityId)}>
      <span class="lc-label">${escapeHtml(label)}</span>
      <span class="lc-track">${lcarsSegments(value, max)}</span>
      <span class="lc-value">${escapeHtml(isNum(value) ? `${formatNumber(value / 1000, locale, value < 100 ? 3 : 2)} kW` : "—")}</span>
    </button>`;
  const cellsOn = isNum(live.soc) ? Math.round(clamp(live.soc, 0, 100) / 10) : 0;
  const f = m.forecast;
  const status = m.systemStatus;
  const autarkyToday = formatPercent(todayOwnShare(m), locale);
  const code = String(m.station || "47").replace(/\D/g, "").slice(-5).padStart(5, "0");
  const side = [
    ...(m.panels ? [["c1", "01", t.lcarsPanels, 'data-action="panels"']] : []),
    ...(m.config.showBattery ? [["c2", "02", t.battery, entityAttr(batteryEntityId(m))]] : []),
    ["c3", "03", t.grid, entityAttr(gridEntityId(m))],
    ["c4", "04", t.inverter, 'data-action="inverter"'],
    ["c5", "05", t.home, entityAttr(m.ids.live.load)],
  ];
  return `
    <div class="lc-frame">
      <div class="lc-elbow top"><span>${escapeHtml(`${code.slice(0, 2)}-${code.slice(2)}`)}</span></div>
      <div class="lc-topbar"><h1>${titleWithExtras(t.lcarsTitle, m.name)}</h1><i class="b1"></i><i class="b2"></i><i class="b3"></i></div>
      <nav class="lc-side">
        ${side.map(([cls, num, label, attr]) => `<button class="${cls}" ${attr}><small>${num}-${(label.length * 7) % 10}</small>${escapeHtml(label)}</button>`).join("")}
        <span class="lc-fill"></span>
      </nav>
      <div class="lc-main ${m.config.wide ? "wide" : ""}">
        <div class="lc-panel">
        ${m.config.showSolar ? row("pv", t.lcarsPvIn, live.solar, m.ids.live.solar) : ""}
        ${!m.config.showBattery ? "" : row(live.chargeActive ? "battery rev" : "battery", live.chargeActive ? t.lcarsBatIn : t.lcarsBatOut, live.chargeActive ? live.charge : live.discharge, batteryEntityId(m))}
        ${row(live.exportActive ? "grid rev" : "grid", live.gridOff ? t.gridOff : live.exportActive ? t.lcarsGridOut : t.lcarsGridIn, live.exportActive ? live.gridExport : live.gridImport, gridEntityId(m))}
        ${row("home", t.lcarsHome, live.load, m.ids.live.load)}
        <div class="lc-soc ${m.config.showBattery ? "" : "no-battery"}">
          ${m.config.showBattery ? `<div class="lc-cells">${Array.from({ length: 10 }, (_, i) => `<i class="${i < cellsOn ? "on" : ""}"></i>`).join("")}</div>` : ""}
          <div class="lc-readout">
            ${m.config.showBattery ? `
            <div><span>${escapeHtml(t.stateOfCharge)}</span><b>${escapeHtml(formatPercent(live.soc, locale))}</b></div>
            <div><span>${escapeHtml(t.stored)}</span><b>${escapeHtml(isNum(f.stored) ? formatEnergy(f.stored, locale) : "—")}</b></div>
            <div><span>${escapeHtml(f.mode === "charging" ? t.chipFull : t.autonomy)}</span><b>${escapeHtml(f.at ? formatWhen(f.at, locale) : "—")}</b></div>` : `
            <div><span>${escapeHtml(t.consumption)}</span><b>${escapeHtml(formatEnergy(m.today.load, locale))}</b></div>
            <div><span>${escapeHtml(t.gridImport)}</span><b>${escapeHtml(formatEnergy(m.today.gridImport, locale))}</b></div>
            <div><span>${escapeHtml(t.gridExport)}</span><b>${escapeHtml(formatEnergy(m.today.gridExport, locale))}</b></div>`}
            <div><span>${escapeHtml(t.autarkyToday)}</span><b>${escapeHtml(autarkyToday)}</b></div>
          </div>
        </div>
        <div class="lc-status ${status}">${escapeHtml(live.gridOff && status === "warn" ? t.gridOff : t[`status${status[0].toUpperCase()}${status.slice(1)}`])}</div>
        </div>
        <div class="sfc-sections">${standardSections(m)}</div>
      </div>
      <div class="lc-elbow bottom"></div>
      <div class="lc-botbar"><span>${escapeHtml(clockText(m))}</span><i></i><span>${escapeHtml(m.t[m.status.state])}</span></div>
    </div>`;
}

// --------------------------------------------------------------------------
// Atlantis: a holographic power core.
// --------------------------------------------------------------------------

function renderAtlantis(m) {
  const { t, locale, live } = m;
  // The core is the inverter; its ring shows the load against rated power.
  const hub = inverterHub(m);
  const arc = (((hub.share ?? 0) / 100) * 603.2).toFixed(1);
  const batteryFlow = live.dischargeActive ? live.discharge : live.charge;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  const ticks = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    const r1 = 128;
    const r2 = i % 6 ? 134 : 140;
    return `<line x1="${(Math.cos(a) * r1).toFixed(1)}" y1="${(Math.sin(a) * r1).toFixed(1)}" x2="${(Math.cos(a) * r2).toFixed(1)}" y2="${(Math.sin(a) * r2).toFixed(1)}"/>`;
  }).join("");
  const label = (style, small, value, note, entityId, cls = "") => `
    <button class="atl-label ${cls}" style="${style}" ${entityId === "inverter" ? 'data-action="inverter"' : entityAttr(entityId)}>
      ${small ? `<small>${escapeHtml(small)}</small>` : ""}<b>${escapeHtml(value)}</b>${note ? `<small>${escapeHtml(note)}</small>` : ""}
    </button>`;
  return `
    <div class="atl-scan"></div>
    <header class="atl-header">
      <div><h1>${escapeHtml(t.coreTitle)}</h1><div class="atl-sub">${escapeHtml(m.name)} · ${escapeHtml(t.sector)} ${escapeHtml(String(m.station || "—"))} · ${escapeHtml(clockText(m))}</div></div>
      <div class="atl-glyphs ${m.status.state}">◇ ⟡ ◈ ⟐</div>
    </header>
    <div class="atl-core">
      <svg viewBox="0 0 480 330" aria-hidden="true">
        <defs>
          <filter id="atl-glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
          <radialGradient id="atl-fill" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#7ff3ff" stop-opacity=".55"/><stop offset=".6" stop-color="#00b6e6" stop-opacity=".18"/><stop offset="1" stop-color="#00b6e6" stop-opacity="0"/></radialGradient>
        </defs>
        <g transform="translate(240 165)" fill="none">
          <g class="atl-ticks">${ticks}</g>
          <circle r="104" class="atl-thin"/>
          <circle r="96" class="atl-track"/>
          <circle r="96" class="atl-arc ${live.chargeActive ? "charging" : ""}" stroke-dasharray="${arc} 603.2" transform="rotate(-90)" filter="url(#atl-glow)"/>
          <circle r="72" fill="url(#atl-fill)" class="atl-pulse ${live.chargeActive ? "charging" : live.dischargeActive ? "discharging" : ""}"/>
          <path d="M0 -62 L54 -31 L54 31 L0 62 L-54 31 L-54 -31 Z" class="atl-crystal" filter="url(#atl-glow)"/>
        </g>
        <g fill="none" stroke-linecap="round" filter="url(#atl-glow)">
          ${m.config.showSolar ? flowPath("M240 18 L240 69", live.solarActive, false, "pv") : ""}
          ${m.config.showBattery ? flowPath("M60 165 L144 165", live.chargeActive || live.dischargeActive, live.chargeActive, "battery") : ""}
          ${flowPath("M420 165 L336 165", live.importActive || live.exportActive, live.exportActive, "grid")}
          ${flowPath("M240 261 L240 312", live.loadActive, false, "load")}
        </g>
      </svg>
      <button class="atl-center" data-action="inverter" title="${escapeHtml(t.inverterDetails)}">
        <small>${escapeHtml(t.inverter)}</small><b>${escapeHtml(formatPower(hub.power, locale))}</b>
        ${isNum(hub.share) ? `<small>${escapeHtml(formatPercent(hub.share, locale))}</small>` : ""}
      </button>
      ${m.config.showSolar ? label("left:50%;top:3%", "", formatPower(live.solar, locale), pvForecastNote(m) || t.sun, m.ids.live.solar, "pv") : ""}
      ${!m.config.showBattery ? "" : label("left:10%;top:50%", batteryLabel(m), formatPower(batteryFlow, locale), [live.chargeActive ? t.absorbing : live.dischargeActive ? t.supplying : t.idle, batteryWhenShort(m)].filter(Boolean).join(" "), batteryEntityId(m))}
      ${label("left:90%;top:50%", t.grid, formatPower(gridValue, locale), gridStatus(m), gridEntityId(m), "grid")}
      ${label("left:50%;top:97%", "", formatPower(live.load, locale), t.home, m.ids.live.load, "load")}
    </div>
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// Expanse: a ship's power distribution display with orbital trajectories.
// --------------------------------------------------------------------------

function renderExpanse(m) {
  const { t, locale, live } = m;
  const W = 480;
  const H = 330;
  const pos = (x, y) => `left:${((x / W) * 100).toFixed(2)}%;top:${((y / H) * 100).toFixed(2)}%`;
  const batteryFlow = live.dischargeActive ? live.discharge : live.charge;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  const box = (cls, x, y, code, label, value, note, attr) => `
    <button class="exp-box ${cls}" style="${pos(x, y)}" ${attr}>
      <span class="exp-code">${escapeHtml(code)}</span><small>${escapeHtml(label)}</small>
      <b>${escapeHtml(value)}</b>${note ? `<em>${escapeHtml(note)}</em>` : ""}
    </button>`;
  const soc = isNum(live.soc) ? clamp(live.soc, 0, 100) : 0;
  const minSoc = clamp(m.forecast.minSoc ?? 10, 0, 100);
  const segments = Array.from({ length: 25 }, (_, i) => {
    const from = i * 4;
    return `<i class="${from < soc ? "on" : ""} ${from < minSoc ? "reserve" : ""}"></i>`;
  }).join("");
  const f = m.forecast;
  const code = String(m.station || "").replace(/\D/g, "").slice(-4).padStart(4, "0");
  return `
    <div class="exp-grid"></div>
    <header class="exp-header">
      <div class="exp-tag">${escapeHtml(code)}</div>
      <div class="exp-title"><h1>${escapeHtml(m.name)}</h1><span>${escapeHtml(t.expanseTitle)}</span></div>
      <div class="exp-clock ${m.status.state}"><small>${escapeHtml(m.t[m.status.state])}</small><b>${escapeHtml(clockText(m))}</b></div>
    </header>
    <div class="exp-stage">
      <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
        <g class="exp-orbits" fill="none">
          <ellipse cx="240" cy="165" rx="210" ry="128"/><ellipse cx="240" cy="165" rx="150" ry="92"/>
          <line x1="20" y1="165" x2="460" y2="165"/><line x1="240" y1="22" x2="240" y2="308"/>
        </g>
        <g fill="none" stroke-linecap="round">
          ${m.config.showSolar ? flowPath("M150 72 Q218 72 222 140", live.solarActive, false, "pv") : ""}
          ${flowPath("M330 72 Q262 72 258 140", live.importActive || live.exportActive, live.exportActive, "grid")}
          ${m.config.showBattery ? flowPath("M150 258 Q218 258 222 190", live.chargeActive || live.dischargeActive, live.chargeActive, "battery") : ""}
          ${flowPath("M330 258 Q262 258 258 190", live.loadActive, true, "load")}
        </g>
        <g transform="translate(240 165)" fill="none">
          <circle r="34" class="exp-ring"/>
          <circle r="27" class="exp-spin"/>
          <path d="M-8 0 H8 M0 -8 V8" class="exp-cross"/>
        </g>
      </svg>
      <button class="exp-core" style="${pos(240, 165)}" data-action="inverter" title="${escapeHtml(t.inverterDetails)}"></button>
      ${m.config.showSolar ? box("pv", 92, 72, "SOL-01", t.solar, formatPower(live.solar, locale), pvForecastNote(m) || (live.solarActive ? "" : t.idle), entityAttr(m.ids.live.solar)) : ""}
      ${box("grid", 388, 72, "GRD-02", t.grid, formatPower(gridValue, locale), gridStatus(m), entityAttr(gridEntityId(m)))}
      ${!m.config.showBattery ? "" : box("battery", 92, 258, "BAT-03", t.battery, formatPower(batteryFlow, locale), batteryStatus(m), entityAttr(batteryEntityId(m)))}
      ${box("load", 388, 258, "HAB-04", t.home, formatPower(live.load, locale), "", entityAttr(m.ids.live.load))}
    </div>
    ${m.config.showBattery ? `
    <button class="exp-soc" ${entityAttr(batteryEntityId(m))}>
      <span class="exp-soc-head"><small>${escapeHtml(t.stateOfCharge)}</small><b>${escapeHtml(formatPercent(live.soc, locale))}</b>
        <em>${escapeHtml(f.at ? `${f.mode === "charging" ? t.chipFull : t.chipLasts} ${formatWhen(f.at, locale)}` : isNum(f.stored) ? formatEnergy(f.stored, locale) : "")}</em></span>
      <span class="exp-soc-bar">${segments}</span>
    </button>` : ""}
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// Foundation: a radiant of slowly turning orbits that forecasts the battery.
// --------------------------------------------------------------------------

// A negative start offset that follows the wall clock, so a looping
// animation continues where it was when the card re-renders.
function loopPhase(seconds, shift = 0) {
  return `-${(((Date.now() / 1000) + shift) % seconds).toFixed(2)}s`;
}

// One orbit of the radiant: a still ellipse with a planet travelling the
// whole way round it (SVG motion, so it follows the ellipse exactly).
function foundationOrbit(rx, ry, angle, r, seconds, reverse, m) {
  const path = reverse
    ? `M${rx} 0 A${rx} ${ry} 0 1 0 ${-rx} 0 A${rx} ${ry} 0 1 0 ${rx} 0`
    : `M${rx} 0 A${rx} ${ry} 0 1 1 ${-rx} 0 A${rx} ${ry} 0 1 1 ${rx} 0`;
  const still = m.config.animation === false || (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const planet = still
    ? `<circle cx="${rx}" r="${r}"/>`
    : `<circle r="${r}"><animateMotion dur="${seconds}s" begin="${loopPhase(seconds)}" repeatCount="indefinite" path="${path}"/></circle>`;
  return `<g class="fnd-orbit" transform="rotate(${angle})"><ellipse rx="${rx}" ry="${ry}"/>${planet}</g>`;
}

function renderFoundation(m) {
  const { t, locale, live } = m;
  const W = 480;
  const H = 340;
  const pos = (x, y) => `left:${((x / W) * 100).toFixed(2)}%;top:${((y / H) * 100).toFixed(2)}%`;
  const batteryFlow = live.dischargeActive ? live.discharge : live.charge;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  const node = (cls, x, y, label, value, note, attr) => `
    <button class="fnd-node ${cls}" style="${pos(x, y)}" ${attr}>
      <small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b>${note ? `<em>${escapeHtml(note)}</em>` : ""}
    </button>`;
  // Points on the orbits; a fixed pattern so the picture is stable between renders.
  const stars = Array.from({ length: 46 }, (_, i) => {
    const a = i * 2.39996;
    const r = 30 + ((i * 37) % 120);
    return `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r * 0.62).toFixed(1)}" r="${i % 7 ? 0.8 : 1.6}"/>`;
  }).join("");
  const f = m.forecast;
  const forecast = !m.config.showBattery
    ? liveSentence(m) || escapeHtml(t.galaxyQuiet)
    : f.mode === "discharging"
      ? fill(t.paperLasts, { time: `<em>${formatWhen(f.at, locale)}</em>` })
      : f.mode === "charging"
        ? fill(t.paperFull, { time: `<em>${formatWhen(f.at, locale)}</em>` })
        : escapeHtml(t.foundationSteady);
  return `
    <div class="fnd-dust"></div>
    <header class="fnd-header">
      <small>${escapeHtml(t.foundationTitle)}</small>
      <h1>${escapeHtml(m.name)}</h1>
      <span>${escapeHtml(m.now.toLocaleDateString(locale, { day: "numeric", month: "long" }))} · ${escapeHtml(clockText(m))} ${liveBadge(m)}</span>
    </header>
    <div class="fnd-stage">
      <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
        <defs>
          <radialGradient id="fnd-sphere" cx="50%" cy="45%" r="50%"><stop offset="0" stop-color="#fff4d6"/><stop offset=".35" stop-color="#e8c47a" stop-opacity=".7"/><stop offset="1" stop-color="#b8862e" stop-opacity="0"/></radialGradient>
          <filter id="fnd-glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <g transform="translate(240 170)" fill="none">
          ${foundationOrbit(150, 58, 0, 2.5, 48, false, m)}
          ${foundationOrbit(128, 74, 32, 2, 70, true, m)}
          ${foundationOrbit(128, 74, -32, 2, 95, false, m)}
          <g class="fnd-stars">${stars}</g>
          <circle r="62" fill="url(#fnd-sphere)" class="fnd-sphere"/>
          <circle r="44" class="fnd-ring"/>
        </g>
        <g fill="none" stroke-linecap="round" filter="url(#fnd-glow)">
          ${m.config.showSolar ? flowPath("M240 48 L240 120", live.solarActive, false, "pv") : ""}
          ${m.config.showBattery ? flowPath("M108 170 L190 170", live.chargeActive || live.dischargeActive, live.chargeActive, "battery") : ""}
          ${flowPath("M372 170 L290 170", live.importActive || live.exportActive, live.exportActive, "grid")}
          ${flowPath("M240 292 L240 220", live.loadActive, true, "load")}
        </g>
      </svg>
      <button class="fnd-center" style="${pos(240, 170)}" data-action="inverter" title="${escapeHtml(t.inverterDetails)}">
        <b>${escapeHtml(formatPower(inverterHub(m).power, locale))}</b><small>${escapeHtml(t.inverter)}</small>
      </button>
      ${m.config.showSolar ? node("pv", 240, 22, t.sun, formatPower(live.solar, locale), pvForecastNote(m), entityAttr(m.ids.live.solar)) : ""}
      ${!m.config.showBattery ? "" : node("battery", 60, 170, batteryLabel(m), formatPower(batteryFlow, locale), batteryStatus(m), entityAttr(batteryEntityId(m)))}
      ${node("grid", 420, 170, t.grid, formatPower(gridValue, locale), gridStatus(m), entityAttr(gridEntityId(m)))}
      ${node("load", 240, 318, t.home, formatPower(live.load, locale), "", entityAttr(m.ids.live.load))}
    </div>
    <p class="fnd-forecast"><small>${escapeHtml(t.foundationForecast)}</small>${forecast.replace(/<(?!\/?em>)/g, "&lt;")}</p>
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// Galaxy: a targeting computer flying down a trench, with an opening crawl.
// --------------------------------------------------------------------------

function renderGalaxy(m) {
  const { t, locale, live } = m;
  const W = 480;
  const H = 300;
  const pos = (x, y) => `left:${((x / W) * 100).toFixed(2)}%;top:${((y / H) * 100).toFixed(2)}%`;
  const batteryFlow = live.dischargeActive ? live.discharge : live.charge;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  const readout = (cls, x, y, label, value, note, attr) => `
    <button class="gal-readout ${cls}" style="${pos(x, y)}" ${attr}>
      <small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b>${note ? `<em>${escapeHtml(note)}</em>` : ""}
    </button>`;
  const crawl = liveSentence(m) || escapeHtml(t.galaxyQuiet);
  const soc = isNum(live.soc) ? clamp(live.soc, 0, 100) : 0;
  const lock = m.config.showBattery && soc <= (m.forecast.minSoc ?? 10) + 1 ? "low" : "";
  return `
    <div class="gal-stars"></div>
    <header class="gal-header">
      <small>${escapeHtml(t.galaxyTitle)}</small>
      <h1>${escapeHtml(m.name)}</h1>
      <div class="gal-crawl"><p>${crawl}</p></div>
    </header>
    <div class="gal-scope">
      <svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
        <g class="gal-trench" fill="none">
          ${[0, 1, 2, 3].map((i) => `<rect class="gal-warp" style="--d:${i}" x="190" y="115" width="100" height="70"/>`).join("")}
          <rect x="190" y="115" width="100" height="70" class="gal-target ${lock}"/>
          <path d="M240 100 V125 M240 175 V200 M175 150 H200 M280 150 H305" class="gal-cross ${lock}"/>
        </g>
        <g fill="none" stroke-linecap="round">
          ${m.config.showSolar ? flowPath("M14 12 L190 115", live.solarActive, false, "pv") : ""}
          ${flowPath("M466 12 L290 115", live.importActive || live.exportActive, live.exportActive, "grid")}
          ${m.config.showBattery ? flowPath("M14 288 L190 185", live.chargeActive || live.dischargeActive, live.chargeActive, "battery") : ""}
          ${flowPath("M466 288 L290 185", live.loadActive, true, "load")}
        </g>
      </svg>
      <button class="gal-center" style="${pos(240, 150)}" data-action="inverter" title="${escapeHtml(t.inverterDetails)}">
        <b>${escapeHtml(formatPower(inverterHub(m).power, locale))}</b>
        <small>${escapeHtml(t.inverter)}</small>
      </button>
      ${m.config.showSolar ? readout("pv", 62, 118, t.solar, formatPower(live.solar, locale), pvForecastNote(m), entityAttr(m.ids.live.solar)) : ""}
      ${!m.config.showBattery ? "" : readout(`battery ${lock}`, 62, 182, batteryLabel(m), formatPower(batteryFlow, locale), batteryStatus(m), entityAttr(batteryEntityId(m)))}
      ${readout("grid", 418, 118, t.grid, formatPower(gridValue, locale), gridStatus(m), entityAttr(gridEntityId(m)))}
      ${readout("load", 418, 182, t.home, formatPower(live.load, locale), "", entityAttr(m.ids.live.load))}
      <div class="gal-hud"><span>${escapeHtml(clockText(m))}</span><span class="${m.status.state}">${escapeHtml(m.t[m.status.state])}</span></div>
    </div>
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// Gate: a gate control room. Nine chevrons show the battery level, the
// dialing computer lists every flow, MALP telemetry is the energy section.
// --------------------------------------------------------------------------

// The compact gate: a smaller gate whose four chevrons are the connection
// points of the panels, grid, home and battery, each linked to a picture in
// a corner; the other five chevrons show the battery level. Chevron i sits
// at -90° + 40° × i. The wide layout keeps all nine chevrons for the level.
const GATE_PORTS = { pv: 8, grid: 1, load: 3, battery: 6 };
const GATE_LEVEL = [0, 2, 4, 5, 7];
const GATE_SCALE = 0.66;
const GATE_ICONS = { pv: [-258, -196], grid: [258, -196], load: [258, 176], battery: [-258, 176] };

// The 39 gate symbols, clockwise from the point of origin at the top,
// traced from a drawing of the gate: outlines in a cell of ±24 units,
// negative y pointing out of the ring.
const GATE_GLYPHS = [
  "M0.0 -2.0 -15.8 18.5 -16.0 20.5 -9.1 20.5 -9.8 17.5 -9.0 15.5 -3.0 6.7 1.0 2.6 2.5 3.8 11.1 16.0 11.5 17.5 10.5 19.5 10.8 20.5 17.5 20.6 17.5 18.5 5.0 2.0 1.8 -2.0 0.0 -2.0Z",
  "M10.0 -13.5 8.5 -13.0 8.4 -12.0 11.0 -9.5 14.1 -4.5 10.5 1.8 9.0 2.8 -3.0 3.3 -10.1 -1.5 -10.0 -10.0 -12.5 -9.9 -13.8 -9.0 -12.9 0.0 -4.6 6.0 -6.7 15.5 -6.0 17.9 -3.0 18.1 10.0 16.2 12.4 15.0 12.5 4.5 17.3 -4.5 12.4 -13.0 10.0 -13.5ZM4.5 6.0 0.0 6.3 -1.4 7.0 -3.1 13.0 -3.0 15.0 9.5 13.1 9.5 6.5 8.0 5.7 4.5 6.0Z",
  "M9.5 -14.3 8.8 -13.5 8.7 -8.5 8.0 -7.3 -6.0 -4.4 -14.3 -3.5 -14.3 -1.0 -13.5 -0.1 -5.0 -1.8 -3.5 -0.8 -2.2 4.5 -7.9 19.0 -6.5 20.6 -4.5 20.2 -1.4 10.5 1.0 5.9 7.0 4.2 8.8 4.5 8.9 8.5 6.0 12.0 7.0 13.7 8.5 13.9 11.8 10.5 16.2 3.0 16.4 0.0 11.9 -4.0 11.3 -13.5 10.5 -14.4 9.5 -14.3ZM6.0 -4.0 -0.5 -2.4 -0.7 -1.0 0.5 2.1 2.0 2.4 8.5 0.6 8.5 -4.0 6.0 -4.0ZM12.5 0.5 11.8 1.5 12.0 3.5 13.3 2.0 12.5 0.5Z",
  "M-6.0 -14.2 -6.8 -13.0 -5.5 -11.5 10.5 -11.1 11.9 -12.5 10.5 -13.9 -6.0 -14.2ZM-5.0 -7.2 -5.5 -5.3 -3.0 -4.1 -2.5 -3.0 -1.0 9.0 -6.5 15.0 -7.1 17.0 -6.4 18.0 -4.0 18.6 5.0 19.3 6.0 17.0 2.4 8.5 3.9 -3.0 4.5 -3.7 7.0 -4.1 7.4 -6.0 2.5 -7.1 -5.0 -7.2ZM-0.5 12.9 -2.5 15.6 2.0 16.1 1.0 13.4 -0.5 12.9Z",
  "M2.5 -14.7 2.0 -14.5 2.5 -7.5 -10.0 -5.4 -12.5 -5.6 -13.5 -4.5 -13.0 -2.0 4.5 -4.1 15.0 6.1 16.5 6.2 17.8 5.0 17.7 4.0 6.7 -5.5 2.5 -14.7ZM2.0 -0.0 0.8 1.0 -0.2 8.0 1.0 9.8 2.5 9.0 3.6 2.0 3.3 0.5 2.0 -0.0ZM0.0 12.3 -5.9 17.0 -6.3 19.5 -4.0 20.6 5.0 21.4 6.2 20.0 5.7 18.5 2.1 13.0 0.0 12.3ZM0.0 15.9 -1.4 17.0 -1.3 18.0 1.7 18.0 1.2 16.5 0.0 15.9Z",
  "M-1.0 -18.5 -2.2 -17.0 -5.5 -7.1 -16.0 -2.2 -16.8 -1.0 -16.0 0.3 -15.0 0.4 -3.5 -4.6 -0.3 -13.0 0.5 -13.7 1.7 -13.0 17.2 2.0 6.5 14.4 6.4 18.5 7.0 19.8 8.0 20.0 9.1 19.0 9.7 15.0 20.9 2.5 18.7 -13.5 18.0 -15.2 16.0 -16.2 2.0 -18.6 -1.0 -18.5ZM4.5 -15.1 5.2 -13.5 16.5 -3.0 17.3 -3.0 15.5 -13.0 4.5 -15.1Z",
  "M-11.0 -15.6 -11.9 -14.0 -11.5 -13.1 -9.0 -11.9 -3.0 -7.2 -3.6 1.5 -2.8 3.5 11.0 13.4 12.5 13.5 13.5 12.0 13.0 10.8 -0.5 1.6 0.2 -6.5 -0.4 -9.0 -9.0 -15.4 -11.0 -15.6Z",
  "M16.0 -8.0 10.5 -7.1 9.3 -5.5 12.3 0.0 15.0 2.7 17.3 1.5 20.8 -6.5 19.0 -8.4 16.0 -8.0ZM15.0 -5.1 13.2 -4.0 15.0 -1.6 16.8 -4.5 15.0 -5.1ZM-6.0 -2.0 -12.5 -1.2 -14.5 0.0 -14.0 2.5 -9.0 9.0 -6.7 8.0 -3.5 0.5 -4.0 -1.4 -6.0 -2.0ZM-10.0 1.3 -10.6 2.5 -8.5 4.4 -7.7 3.5 -7.5 1.5 -10.0 1.3Z",
  "M-9.5 -20.6 -9.6 -18.5 -9.0 -17.7 -2.6 -17.5 -1.5 -7.6 3.5 -1.2 11.4 5.0 9.8 12.0 8.5 13.6 5.5 13.9 2.5 9.0 0.0 9.7 -0.3 11.5 4.5 17.0 11.0 15.9 12.7 12.0 14.5 3.7 6.5 -2.2 0.9 -9.5 1.0 -16.5 2.5 -16.6 7.5 -14.3 8.5 -14.9 8.9 -16.5 -0.5 -20.8 -9.5 -20.6Z",
  "M-3.5 -12.3 -4.8 -11.0 -7.5 -4.5 -6.0 -2.7 1.0 -5.9 2.5 -7.5 2.0 -9.1 -3.5 -12.3ZM-4.0 -9.1 -4.7 -8.0 -4.0 -6.6 -2.4 -8.0 -4.0 -9.1ZM11.5 -2.2 10.4 -1.0 7.5 6.4 0.0 11.8 -4.5 11.8 -6.5 10.4 -8.3 7.0 -7.0 0.5 -7.7 -0.5 -9.0 -0.6 -11.2 6.5 -10.8 9.0 -6.5 14.4 0.5 14.7 10.0 8.7 18.0 7.6 19.0 6.0 18.6 4.5 13.9 -1.5 11.5 -2.2ZM12.5 2.4 11.6 5.0 14.3 5.0 14.1 3.5 12.5 2.4Z",
  "M-7.0 -17.0 -8.7 -15.0 -1.4 -4.0 5.0 13.5 6.0 14.3 7.5 14.2 8.3 13.5 13.8 -4.0 13.7 -6.5 11.5 -7.3 1.0 -6.3 -4.6 -14.5 -5.1 -17.0 -7.0 -17.0ZM7.0 -4.1 3.0 -3.2 2.3 -2.5 6.5 8.2 7.5 6.6 10.5 -3.5 9.5 -4.2 7.0 -4.1ZM-4.5 -3.6 -5.5 -2.5 -5.3 -1.5 -3.5 2.2 -2.0 2.5 -1.1 1.5 -2.2 -1.5 -3.5 -3.4 -4.5 -3.6Z",
  "M-4.5 -19.1 -12.0 -11.4 -12.8 -9.5 -11.5 -7.9 -6.0 -5.8 -4.9 -4.0 -4.1 1.0 -6.0 2.5 -7.6 6.5 -7.3 7.5 -5.5 7.9 -3.4 6.0 -1.1 13.5 1.5 15.2 4.0 15.6 14.3 8.5 14.9 4.5 16.3 1.5 15.5 0.3 14.0 0.5 11.9 4.0 11.5 7.2 4.0 12.4 3.0 12.6 1.5 11.9 -3.0 -7.0 -2.3 -8.5 3.2 -13.5 3.9 -15.5 3.0 -16.7 -1.5 -19.1 -4.5 -19.1ZM-3.5 -16.1 -8.5 -10.5 -7.6 -9.5 -6.0 -9.4 -0.5 -13.9 -0.5 -15.4 -3.5 -16.1Z",
  "M-8.0 -20.2 -12.2 -3.0 -11.5 -1.5 -9.0 -0.9 7.5 -2.2 9.1 -1.5 -0.7 15.0 0.0 16.5 2.0 17.1 13.4 -3.5 12.5 -4.7 11.0 -5.2 -8.5 -4.1 -8.7 -5.5 -6.0 -16.5 -4.5 -18.5 -5.9 -20.0 -8.0 -20.2Z",
  "M13.5 -4.1 11.6 -2.0 15.2 2.5 15.0 3.8 -10.0 12.0 -12.5 11.8 -13.1 13.0 -12.5 15.6 -11.5 15.9 -6.0 13.5 18.5 5.8 19.4 4.5 19.4 3.0 13.5 -4.1ZM-12.5 -3.0 -13.3 0.5 -12.5 1.9 -11.5 2.3 -3.0 -0.1 -1.8 -1.5 -2.0 -2.1 -4.0 -2.3 -9.0 -1.4 -12.5 -3.0Z",
  "M2.0 -12.0 -14.5 -5.6 -15.8 -4.5 -15.9 -3.5 -15.0 -2.6 -12.5 -3.2 -11.0 -2.6 8.0 12.0 12.0 13.8 13.2 12.0 13.6 2.0 4.8 -11.0 3.5 -12.0 2.0 -12.0ZM1.0 -8.6 -7.5 -5.2 -8.1 -4.0 10.1 9.5 11.0 6.5 10.6 2.5 3.3 -8.0 2.5 -8.7 1.0 -8.6Z",
  "M0.5 -17.2 -2.6 -14.0 -3.7 -7.5 -7.6 -2.0 -9.5 7.5 -6.5 10.3 -0.5 10.0 8.0 6.0 14.8 -4.0 14.2 -7.5 11.1 -15.5 0.5 -17.2ZM3.0 -14.0 2.8 -13.5 5.0 -11.7 10.5 -8.4 9.0 -13.2 3.0 -14.0ZM0.5 -11.2 -0.2 -10.5 -1.2 -6.0 -4.7 -1.5 -6.4 6.0 -5.5 7.4 0.0 6.8 6.5 3.5 10.8 -3.0 10.0 -4.5 0.5 -11.2Z",
  "M-11.5 -17.1 -12.9 -16.0 -17.7 -8.0 -17.3 -6.5 -15.0 -5.7 -11.5 -12.7 -10.0 -13.1 11.7 6.5 11.0 7.7 2.5 9.8 -0.3 9.5 0.5 13.2 1.5 13.5 4.0 12.3 14.0 10.1 15.9 9.0 16.3 7.5 15.0 5.8 -9.0 -16.1 -11.5 -17.1Z",
  "M-19.5 -11.7 -20.5 -10.9 -20.5 -9.5 -10.0 7.1 2.0 12.3 13.0 10.5 13.1 9.0 10.9 7.5 9.8 4.0 11.2 -0.5 13.4 -2.0 9.0 -2.5 6.9 3.0 7.5 8.5 5.5 9.2 1.5 9.2 -7.9 4.5 -3.5 0.0 -1.4 -7.0 -1.8 -8.5 -3.7 -8.5 -6.3 -1.0 -10.0 1.2 -18.0 -10.7 -19.5 -11.7Z",
  "M7.5 -17.7 6.7 -17.0 5.3 -13.0 -6.6 -8.0 -9.7 -3.0 -9.5 -2.0 -8.0 -1.5 -5.5 -3.5 1.4 1.5 1.5 2.8 -2.1 13.5 -2.1 15.0 -1.0 15.8 0.5 14.5 5.0 2.0 16.0 -4.5 17.3 -6.5 18.5 -12.0 18.0 -12.9 17.0 -13.1 15.8 -12.0 13.7 -6.5 4.5 -1.2 2.5 -1.4 -3.2 -5.5 -2.5 -6.7 7.5 -10.8 9.2 -16.5 7.5 -17.7ZM-13.5 4.4 -14.5 6.0 -13.5 9.7 -12.5 10.7 -10.5 10.6 -8.2 8.0 -8.0 6.0 -9.5 4.9 -13.5 4.4Z",
  "M-4.5 -18.7 -15.5 -12.3 -16.4 -11.0 -15.9 -9.0 -5.5 4.5 14.0 17.0 15.5 17.1 16.1 16.0 15.3 14.5 -2.8 2.5 -1.7 -16.5 -2.5 -18.5 -4.5 -18.7ZM-6.0 -14.7 -12.9 -10.0 -7.2 -2.0 -6.0 -1.4 -4.7 -13.5 -5.0 -14.6 -6.0 -14.7Z",
  "M7.5 -17.0 5.0 -15.1 -17.0 -12.3 -18.5 -11.5 -18.1 -9.0 -11.2 -3.0 -6.9 2.5 -6.0 7.5 -8.5 10.5 -9.1 13.5 -7.7 16.5 -5.5 17.9 -2.5 18.1 0.1 16.5 1.2 14.5 1.3 11.5 0.0 9.2 -3.0 6.9 -4.2 1.5 -5.5 -0.8 -13.5 -9.5 5.0 -12.3 8.5 -10.6 10.0 -10.8 13.1 -13.0 13.4 -15.0 9.5 -17.3 7.5 -17.0ZM-4.0 10.5 -5.5 11.2 -6.3 13.0 -5.5 14.5 -3.5 15.3 -2.1 14.5 -1.4 12.5 -2.5 10.8 -4.0 10.5Z",
  "M-12.5 -15.6 -13.1 -13.0 -10.1 4.5 -8.5 4.9 -6.7 3.5 -8.1 -1.5 -7.5 -2.9 0.0 -4.8 0.6 0.0 2.2 3.5 2.1 8.0 4.4 11.5 4.3 16.0 6.0 16.9 10.0 15.6 11.4 14.0 11.7 12.0 10.4 10.0 10.6 6.5 8.1 3.0 8.2 -1.0 5.8 -5.0 5.0 -10.0 2.0 -12.3 -10.0 -15.8 -12.5 -15.6ZM-9.5 -12.5 -9.2 -7.5 -8.0 -5.9 1.9 -8.5 0.0 -9.9 -9.5 -12.5ZM3.5 -1.6 3.6 0.0 5.0 1.4 5.1 -1.0 4.5 -1.8 3.5 -1.6ZM5.5 5.2 5.1 7.5 7.0 9.1 7.4 7.0 5.5 5.2Z",
  "M0.5 -15.2 -19.6 10.5 -20.6 12.5 -20.0 13.7 -18.5 14.1 -14.5 12.9 15.0 3.2 16.9 2.0 17.4 0.5 16.6 -1.0 3.1 -15.0 0.5 -15.2ZM1.0 -11.6 -14.6 8.5 -14.6 9.5 13.1 0.5 12.5 -1.2 2.5 -11.7 1.0 -11.6Z",
  "M2.5 -21.0 1.0 -20.7 0.6 -20.0 1.7 -10.0 1.8 -0.5 -3.0 15.0 -4.5 18.0 -2.5 19.4 -0.9 18.5 4.9 -0.5 4.2 -20.0 2.5 -21.0Z",
  "M-1.0 -21.0 -4.0 -20.2 -4.5 -18.5 -3.5 -17.6 1.0 -17.8 7.0 -11.5 8.0 -1.2 1.0 5.3 -4.5 1.2 -9.5 -5.1 -11.5 -4.8 -15.5 -2.0 -17.0 0.5 -15.5 2.3 -2.5 10.0 3.0 16.0 5.0 16.9 6.8 15.5 9.6 11.0 13.8 3.5 14.5 1.0 10.8 -4.0 9.4 -13.0 2.5 -20.4 -1.0 -21.0ZM-11.0 -1.5 -12.5 -0.5 -12.6 0.5 -5.5 4.5 -9.5 -0.9 -11.0 -1.5ZM10.0 0.9 1.8 9.0 2.0 10.5 4.0 12.8 5.3 12.5 11.2 2.5 11.0 1.0 10.0 0.9Z",
  "M-4.5 -16.5 -6.3 -15.0 -18.9 6.5 -18.0 8.7 -6.0 16.2 -4.5 16.5 -2.8 15.5 4.0 4.1 8.5 3.1 12.5 0.9 18.5 -6.1 20.6 -7.5 19.3 -10.0 18.0 -10.7 11.5 -2.0 7.5 0.4 5.5 0.5 4.2 -0.5 -2.4 -15.0 -4.5 -16.5ZM-4.5 -11.6 -15.4 6.0 -14.6 7.5 -5.0 13.0 -4.0 12.3 1.9 2.0 -3.5 -10.9 -4.5 -11.6Z",
  "M-5.5 -2.1 -9.8 16.5 -9.7 17.5 -8.5 18.2 -6.3 17.5 -6.5 15.5 -4.1 4.0 1.7 -2.0 -5.5 -2.1Z",
  "M-8.0 -19.0 -11.5 -17.5 -12.7 -16.0 -12.1 -9.5 -16.1 3.0 -15.0 5.5 -6.0 12.8 -4.8 12.0 -5.2 10.5 -13.0 3.0 -8.0 -12.5 -5.6 -13.0 12.5 -9.4 14.4 -10.5 13.0 -12.1 -1.5 -15.0 -5.0 -18.9 -8.0 -19.0ZM9.5 -0.5 8.1 0.5 5.8 6.0 5.8 7.5 7.0 8.9 13.6 7.0 14.9 5.5 14.6 4.0 12.7 1.5 11.0 -0.3 9.5 -0.5Z",
  "M-14.0 -18.1 -16.3 -12.0 -16.1 -10.0 -12.0 -7.6 -7.0 -8.8 -4.9 -8.0 -3.6 -5.5 -5.5 -3.0 -5.8 -1.5 -3.3 1.0 -3.3 6.0 -0.5 8.4 6.0 11.2 6.5 17.0 7.5 18.6 9.5 19.4 11.5 18.9 12.9 16.5 11.0 7.9 7.5 5.4 0.0 2.4 -1.1 -3.0 -0.4 -6.0 -1.0 -7.5 -3.1 -10.5 -5.0 -11.6 -12.6 -11.0 -13.2 -12.0 -11.9 -17.0 -12.5 -18.1 -14.0 -18.1Z",
  "M11.0 -10.5 9.5 -8.2 3.5 -4.8 -3.0 -3.5 -7.1 -4.0 -13.0 -6.7 -16.5 -9.1 -18.5 -8.2 -19.1 -7.0 -17.9 -5.5 -17.1 -1.5 -14.9 11.0 -15.8 13.0 -15.2 14.0 -12.5 14.9 -11.0 12.2 -2.3 5.5 5.5 3.7 13.0 4.7 15.0 6.1 16.6 5.0 17.2 3.5 15.7 1.5 13.7 -6.5 14.5 -9.5 13.0 -10.5 11.0 -10.5ZM10.0 -5.1 4.5 -2.2 -0.0 -1.0 -0.4 1.0 0.5 1.7 5.0 0.9 12.0 1.5 12.4 0.5 11.5 -3.7 10.0 -5.1ZM-14.0 -3.8 -14.5 -3.0 -12.6 8.5 -12.0 9.0 -6.0 4.0 -5.6 1.5 -6.5 -0.5 -14.0 -3.8Z",
  "M1.5 -15.0 -1.5 2.6 -4.0 4.0 -19.5 9.1 -20.6 10.5 -20.0 12.5 -7.5 21.6 -0.9 21.5 1.6 5.5 15.5 0.6 17.5 -0.3 18.2 -1.5 17.5 -2.3 14.0 -2.1 2.5 1.6 2.2 -1.0 4.0 -11.5 2.8 -14.5 1.5 -15.0ZM-3.5 6.8 -14.5 10.4 -16.0 12.0 -5.0 19.9 -4.0 20.0 -1.9 7.5 -2.5 6.6 -3.5 6.8Z",
  "M-6.0 -21.0 -12.7 -9.5 -11.5 -7.2 -4.6 -2.0 -7.0 3.5 -8.2 9.5 -6.5 19.0 -5.5 20.2 -3.2 19.0 -5.3 10.0 -4.0 3.5 -2.7 4.0 2.1 16.0 3.5 17.6 5.7 17.0 9.8 9.5 9.1 8.0 0.0 -2.4 -9.4 -9.5 -3.3 -19.0 -4.1 -20.5 -6.0 -21.0ZM0.5 2.8 0.4 4.0 3.5 12.1 4.5 13.0 6.0 11.0 6.1 9.0 0.5 2.8Z",
  "M-5.5 -15.1 -7.3 -13.0 -11.3 10.5 -14.9 14.5 -15.0 15.9 -13.5 16.7 -10.5 14.5 -9.0 14.3 7.0 17.2 10.0 18.4 10.7 17.5 11.0 14.3 7.5 14.5 6.0 13.0 10.2 -9.5 9.9 -11.5 8.5 -12.7 -5.5 -15.1ZM-3.5 -12.1 -4.5 -11.5 -5.0 -9.7 -8.3 11.0 -7.0 11.8 2.5 13.2 4.2 7.0 7.1 -9.5 6.0 -10.2 -3.5 -12.1Z",
  "M3.5 -17.1 -0.5 -15.4 -1.3 -10.0 -0.7 -8.5 1.0 -7.7 5.8 -8.5 3.7 3.0 4.5 3.9 6.0 4.1 7.4 3.5 9.3 -11.0 5.5 -16.1 3.5 -17.1ZM2.5 -13.7 1.6 -12.0 2.5 -10.8 4.1 -11.5 4.6 -12.5 3.9 -13.5 2.5 -13.7ZM-6.0 -5.1 -8.2 -3.5 -8.4 -0.5 -7.3 2.0 -10.1 7.5 -7.0 11.0 -10.2 16.5 -7.8 21.5 -6.0 21.8 -4.7 21.5 -7.0 16.5 -4.3 12.0 -3.9 10.0 -6.1 6.0 -5.4 2.5 -3.5 1.0 -2.8 -1.0 -3.5 -4.1 -6.0 -5.1Z",
  "M0.0 -19.8 -1.6 -18.5 -1.7 -17.5 5.5 -6.9 5.9 -3.0 3.5 2.0 -4.5 9.7 -5.3 11.5 -4.0 16.7 -0.6 21.5 1.5 21.8 3.2 21.5 -1.6 15.0 -2.3 12.0 5.9 3.5 8.0 -0.5 9.0 -5.0 8.1 -8.0 1.6 -19.5 0.0 -19.8Z",
  "M3.0 -17.3 2.2 -16.0 3.5 -6.5 2.4 0.5 -1.5 6.0 -11.0 11.5 -10.5 13.6 -9.5 14.5 0.5 8.0 5.2 1.5 6.4 -6.0 5.6 -16.5 5.0 -17.2 3.0 -17.3ZM2.0 17.9 0.7 19.5 1.0 21.5 7.5 21.5 7.5 19.5 6.5 18.0 2.0 17.9Z",
  "M-8.0 -19.3 -9.7 -17.5 -9.4 -16.5 -5.2 -13.5 1.0 -7.0 2.8 -8.0 3.5 -9.0 3.1 -10.0 -5.6 -17.5 -6.5 -19.1 -8.0 -19.3ZM2.0 -2.7 1.1 -1.0 2.2 5.0 3.0 6.5 4.0 6.7 5.1 5.0 4.2 -1.5 3.5 -2.7 2.0 -2.7ZM2.0 13.5 -1.3 17.0 -2.3 19.5 0.0 21.0 5.0 21.4 6.2 20.0 6.2 18.5 4.2 14.0 3.0 13.2 2.0 13.5Z",
  "M-5.5 -18.8 -7.0 -17.5 -7.1 -16.5 2.7 -6.0 4.3 -3.0 7.4 10.0 7.5 17.0 5.6 21.5 9.0 21.6 10.2 17.5 10.1 7.5 6.4 -5.5 -4.0 -18.6 -5.5 -18.8Z",
  "M-15.0 -12.0 -16.8 -10.0 -15.0 -8.2 -11.4 -1.5 -9.5 -0.6 -6.5 -2.1 -5.3 -1.5 -3.0 14.6 -0.5 14.4 0.2 13.5 -2.5 -4.0 11.0 -5.9 12.0 -5.5 10.3 -1.5 11.2 13.0 9.6 17.0 10.5 18.1 13.0 18.8 15.0 18.3 15.5 17.0 13.9 12.0 13.3 -1.0 16.0 -6.5 15.5 -8.7 14.0 -9.2 -3.0 -7.2 -9.5 -4.2 -12.8 -10.0 -13.1 -12.0 -14.0 -12.5 -15.0 -12.0Z",
];

// The ring, chevrons and event horizon, centred on 0,0 at full size.
function gateRingMarkup(m, { lit, active, ports, id }) {
  // Symbol i sits at -90° + i × 360°/39; the source cell (67 px of ring) is
  // scaled to this ring's 22 units.
  let g = "";
  for (let i = 0; i < 39; i++) {
    const a = -Math.PI / 2 + (i / 39) * Math.PI * 2;
    const b = a + Math.PI / 39;
    g += `<path d="${GATE_GLYPHS[i]}" class="${i ? "" : "origin"}" transform="translate(${(Math.cos(a) * 214).toFixed(1)} ${(Math.sin(a) * 214).toFixed(1)}) rotate(${((a * 180) / Math.PI + 90).toFixed(1)}) scale(0.33)"/>`
      + `<line x1="${(Math.cos(b) * 203).toFixed(1)}" y1="${(Math.sin(b) * 203).toFixed(1)}" x2="${(Math.cos(b) * 225).toFixed(1)}" y2="${(Math.sin(b) * 225).toFixed(1)}" class="gt-seam"/>`;
  }
  const portOf = ports ? Object.fromEntries(Object.entries(GATE_PORTS).map(([kind, i]) => [i, kind])) : {};
  let chevrons = "";
  for (let i = 0; i < 9; i++) {
    const angle = -90 + i * 40;
    const a = (angle * Math.PI) / 180;
    const kind = portOf[i];
    const port = kind && ports[kind];
    const cls = !ports ? (i < lit ? "on" : "")
      : port ? `port ${kind} ${port[0] ? "on" : ""}` : kind ? "unused" : GATE_LEVEL.indexOf(i) < lit ? "on" : "";
    chevrons += `<g class="gt-chevron ${cls}" transform="translate(${(Math.cos(a) * 252).toFixed(1)} ${(Math.sin(a) * 252).toFixed(1)}) rotate(${angle + 90})">
      <path d="M-16 -27 L16 -27 L13 -19 L-13 -19 Z" class="gt-chevron-clamp"/>
      <path d="M-28 -18 L28 -18 L24 -8 L9 20 L-9 20 L-24 -8 Z" class="gt-chevron-body"/>
      <path d="M-24 -8 L-9 20 M24 -8 L9 20 M-28 -18 L28 -18" class="gt-chevron-rib"/>
      <path d="M-19 -11 L19 -11 L0 17 Z" class="gt-chevron-recess"/>
      <path d="M-14 -8 L14 -8 L0 12 Z" class="gt-chevron-light"/></g>`;
  }
  const spin = m.live.chargeActive ? "cw" : m.live.dischargeActive ? "ccw" : "";
  const ripples = Array.from({ length: 6 }, (_, i) => `<circle r="${(i + 1) * 26}" style="--d:${loopPhase(6, i)}"/>`).join("");
  return `
    <g class="gt-horizon ${active ? "open" : ""}"><circle r="190" class="gt-eh" fill="url(#gt-eh-${id})"/><g class="gt-ripples">${ripples}</g></g>
    <circle r="220" class="gt-ring-base"/>
    <circle r="246" class="gt-ring-edge"/><circle r="194" class="gt-ring-edge"/>
    <circle r="214" class="gt-ring-track"/>
    <g class="gt-glyphs ${spin}" style="--d:${loopPhase(180)}">${g}</g>
    ${chevrons}`;
}

// Each gate gets its own gradient ids: both are in the card, and a gradient
// inside the hidden one would not paint the visible one.
const gateDefs = (id) => `<defs>
  <radialGradient id="gt-eh-${id}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#e6fbff" stop-opacity=".95"/><stop offset=".35" stop-color="#5fc8ff" stop-opacity=".75"/><stop offset=".8" stop-color="#1b5fb8" stop-opacity=".55"/><stop offset="1" stop-color="#0a2a5c" stop-opacity=".2"/></radialGradient>
  <linearGradient id="gt-zpm-${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff7a18"/><stop offset="1" stop-color="#ffd27a"/></linearGradient>
</defs>`;

// Wide layout: the full gate, nine chevrons for the battery level.
// Wide layout: the full gate, nine chevrons for the battery level, with
// the corner pictures beside it (viewBox -400…400 × -300…300).
const GATE_FULL_ICONS = { pv: [-345, -232], grid: [345, -232], load: [345, 196], battery: [-345, 196] };

function gateFull(m, lit, active) {
  const icons = Object.entries(GATE_FULL_ICONS)
    .filter(([kind]) => (kind !== "pv" || m.config.showSolar) && (kind !== "battery" || m.config.showBattery))
    .map(([kind, [x, y]]) => `<g transform="translate(${x} ${y})">${gateIcon(kind, m, "full")}</g>`).join("");
  return `<svg class="gt-svg" viewBox="-400 -300 800 600" aria-hidden="true">${gateDefs("full")}${icons}${gateRingMarkup(m, { lit, active, ports: null, id: "full" })}</svg>`;
}

// Pictures for the corners, drawn around 0,0 within about ±40.
function gateIcon(kind, m, id) {
  const { live } = m;
  if (kind === "pv") {
    // An array of solar cells on a stand.
    const cells = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) cells.push(`<path d="M${-30 + c * 15 + r * 3} ${-18 + r * 11} h13 l2 9 h-13 z"/>`);
    return `<g class="gt-icon pv ${live.solarActive ? "on" : ""}"><path class="gt-icon-stand" d="M0 15 V30 M-12 30 H12"/><g class="gt-icon-cells">${cells.join("")}</g></g>`;
  }
  if (kind === "battery") {
    // A zero point module: a crystal filled to the battery level.
    const level = isNum(live.soc) ? clamp(live.soc, 0, 100) / 100 : 0;
    const top = 30 - level * 56;
    return `<g class="gt-icon battery ${live.chargeActive || live.dischargeActive ? "on" : ""}">
      <clipPath id="gt-zpm-clip-${id}"><path d="M-11 -28 L11 -28 L16 -20 L16 22 L11 30 L-11 30 L-16 22 L-16 -20 Z"/></clipPath>
      <path class="gt-zpm-glass" d="M-11 -28 L11 -28 L16 -20 L16 22 L11 30 L-11 30 L-16 22 L-16 -20 Z"/>
      <rect clip-path="url(#gt-zpm-clip-${id})" x="-16" y="${top.toFixed(1)}" width="32" height="${(30 - top).toFixed(1)}" fill="url(#gt-zpm-${id})" class="gt-zpm-core"/>
      <path class="gt-zpm-band" d="M-14 -34 H14 V-28 H-14 Z M-14 30 H14 V36 H-14 Z"/>
      <path class="gt-zpm-edge" d="M0 -28 V30"/></g>`;
  }
  if (kind === "grid") {
    // A dial home device: rings of glyph keys round a red dome.
    // Seen from the front and above: a pedestal, a round console with two
    // rings of nineteen keys, and the red dome in the middle.
    const ring = (rx, ry, w, cy) => Array.from({ length: 19 }, (_, i) => {
      const a = (i / 19) * Math.PI * 2 - Math.PI / 2;
      const x = Math.cos(a) * rx;
      const y = cy + Math.sin(a) * ry;
      return `<rect x="${(x - w / 2).toFixed(1)}" y="${(y - w * 0.22).toFixed(1)}" width="${w}" height="${(w * 0.44).toFixed(1)}" rx="1" transform="rotate(${((a * 180) / Math.PI + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }).join("");
    return `<g class="gt-icon grid ${live.importActive || live.exportActive ? "on" : ""}">
      <ellipse class="gt-dhd-foot" cx="0" cy="32" rx="24" ry="5"/>
      <path class="gt-dhd-stand" d="M-34 -2 C-30 14 -14 18 -12 30 L12 30 C14 18 30 14 34 -2 Z"/>
      <ellipse class="gt-dhd-rim" cx="0" cy="-2" rx="42" ry="15"/>
      <ellipse class="gt-dhd-top" cx="0" cy="-4" rx="40" ry="13.5"/>
      <g class="gt-dhd-keys outer">${ring(33, 10.5, 6, -4)}</g>
      <g class="gt-dhd-keys inner">${ring(21, 6.5, 4.4, -4)}</g>
      <ellipse class="gt-dhd-dome" cx="0" cy="-5" rx="11" ry="5.5"/>
      <ellipse class="gt-dhd-shine" cx="-3" cy="-7" rx="4" ry="1.6"/></g>`;
  }
  // The base inside the mountain.
  return `<g class="gt-icon load ${live.loadActive ? "on" : ""}">
    <path class="gt-sgc-mountain" d="M-40 28 L-16 -18 L-4 -8 L10 -30 L40 28 Z"/>
    <path class="gt-sgc-door" d="M-12 28 V8 H12 V28"/><path class="gt-sgc-door-line" d="M0 8 V28"/>
    <path class="gt-sgc-lights" d="M-26 20 h4 M-18 14 h4 M18 16 h4 M26 22 h4"/></g>`;
}

// Compact layout: a smaller gate with the corner pictures linked to their
// connection chevrons.
function gateCompact(m, lit, active) {
  const { live, config } = m;
  const ports = {
    pv: config.showSolar && [live.solarActive, false],
    grid: [live.importActive || live.exportActive, live.exportActive],
    load: [live.loadActive, true],
    battery: config.showBattery && [live.chargeActive || live.dischargeActive, live.chargeActive],
  };
  let lines = "";
  let icons = "";
  for (const [kind, index] of Object.entries(GATE_PORTS)) {
    const port = ports[kind];
    if (!port) continue;
    const angle = ((-90 + index * 40) * Math.PI) / 180;
    const tip = [Math.cos(angle) * 276 * GATE_SCALE, Math.sin(angle) * 276 * GATE_SCALE];
    const [x, y] = GATE_ICONS[kind];
    const start = [x + (x < 0 ? 44 : -44), y + (y < 0 ? 18 : -14)];
    lines += flowPath(`M${start[0]} ${start[1]} Q${((start[0] + tip[0]) / 2).toFixed(0)} ${start[1]} ${tip[0].toFixed(1)} ${tip[1].toFixed(1)}`, port[0], port[1], kind);
    icons += `<g transform="translate(${x} ${y})">${gateIcon(kind, m, "compact")}</g>`;
  }
  return `<svg class="gt-svg" viewBox="-330 -280 660 560" aria-hidden="true">${gateDefs("compact")}
    <g class="gt-lines" fill="none" stroke-linecap="round">${lines}</g>
    ${icons}
    <g transform="scale(${GATE_SCALE})">${gateRingMarkup(m, { lit, active, ports, id: "compact" })}</g></svg>`;
}

function renderGate(m) {
  const { t, locale, live, config } = m;
  const f = m.forecast;
  const hub = inverterHub(m);
  const soc = isNum(live.soc) ? clamp(live.soc, 0, 100) : null;
  const pvCapacity = positiveNumber(config.pv_capacity);
  // Chevrons: the battery level in nine steps; without a battery, the
  // inverter's load (or the panels' share of their size).
  const level = config.showBattery && isNum(soc) ? soc
    : isNum(hub.share) ? hub.share
      : pvCapacity ? clamp((live.solar / (pvCapacity * 1000)) * 100, 0, 100) : 0;
  const active = live.loadActive || live.solarActive;
  const atReserve = config.showBattery && isNum(soc) && soc <= f.minSoc + 1;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  const batteryFlow = live.dischargeActive ? live.discharge : live.charge;
  const max = Math.max(1000, (pvCapacity || 0) * 1000, live.solar, live.load, live.charge, live.discharge, live.gridImport, live.gridExport);
  const rows = [
    config.showSolar && ["pv", t.solar, live.solar, live.solarActive, pvForecastNote(m) || (pvCapacity ? fill(t.gateOfCapacity, { pct: formatNumber((live.solar / (pvCapacity * 1000)) * 100, locale, 0), size: `${formatNumber(pvCapacity, locale, 1)} kWp` }) : ""), m.ids.live.solar],
    config.showBattery && ["battery", t.battery, batteryFlow, live.chargeActive || live.dischargeActive, batteryStatus(m), batteryEntityId(m)],
    ["grid", t.grid, gridValue, live.importActive || live.exportActive, gridStatus(m), gridEntityId(m)],
    ["load", t.home, live.load, live.loadActive, t.consumption, m.ids.live.load],
    ["inverter", t.inverter, hub.power, hub.power > ACTIVE_W, isNum(hub.share) ? fill(t.gateOfCapacity, { pct: formatNumber(hub.share, locale, 0), size: formatPower(m.system.inverter.rated, locale) }) : "", "inverter"],
  ].filter(Boolean);
  const locked = rows.filter((r) => r[3]).length;
  const status = atReserve ? ["alert", t.gateReserve]
    : live.chargeActive ? ["on", t.gateInbound]
      : live.dischargeActive ? ["on", t.gateOutbound]
        : live.exportActive ? ["on", t.gateExport]
          : live.importActive ? ["on", t.gateImport]
            : ["", t.gateIdle];
  const kv = (label, value) => `<div class="gt-kv"><small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b></div>`;
  const own = formatPercent(todayOwnShare(m), locale);
  const corner = (cls, pos, label, value) => `<div class="gt-node ${cls}" style="${pos}">${escapeHtml(label)}<b>${escapeHtml(value)}</b></div>`;
  const values = {
    pv: [t.solar, formatPower(live.solar, locale), m.ids.live.solar],
    grid: [t.grid, formatPower(gridValue, locale), gridEntityId(m)],
    battery: [t.battery, `${live.dischargeActive ? "−" : live.chargeActive ? "+" : ""}${formatPower(batteryFlow, locale)}`, batteryEntityId(m)],
    load: [t.home, formatPower(live.load, locale), m.ids.live.load],
  };
  // Readouts under the corner pictures of the compact gate (viewBox -330…330 × -280…280).
  // A readout under a corner picture; positions follow each gate's viewBox.
  const label = (kind, wide = false) => {
    const [x, y] = (wide ? GATE_FULL_ICONS : GATE_ICONS)[kind];
    const [w, h] = wide ? [800, 600] : [660, 560];
    const [name, value, entity] = values[kind];
    return `<button class="gt-label ${kind}" style="left:${(((x + w / 2) / w) * 100).toFixed(1)}%;top:${(((y + 44 + h / 2) / h) * 100).toFixed(1)}%" ${entityAttr(entity)}>${escapeHtml(name)}<b>${escapeHtml(value)}</b></button>`;
  };
  const shown = ["pv", "grid", "battery", "load"].filter((kind) => (kind !== "pv" || config.showSolar) && (kind !== "battery" || config.showBattery));
  const center = `
        <button class="gt-center" data-action="inverter" title="${escapeHtml(t.inverterDetails)}">
          ${config.showBattery ? `
            <small>${escapeHtml(t.battery)}</small><b>${escapeHtml(formatPercent(soc, locale))}</b>
            ${f.capacity ? `<span>${escapeHtml(`${isNum(f.stored) ? formatNumber(f.stored, locale, 1) : "—"} / ${formatEnergy(f.capacity, locale)}`)}</span>` : ""}
            ${f.at ? `<em>${escapeHtml(`${f.mode === "charging" ? "▲" : "▼"} ${formatWhen(f.at, locale)}`)}</em>` : ""}` : `
            <small>${escapeHtml(t.inverter)}</small><b>${escapeHtml(formatPower(hub.power, locale))}</b>`}
        </button>`;
  return `
    <header class="gt-top">
      <span class="gt-tag">SGC-E</span>
      <div class="gt-title"><h1>${escapeHtml(m.name)}<span class="extra"> · ${escapeHtml(t.gateTitle)}</span></h1><span>${escapeHtml(t.gateSub)} · ${escapeHtml(String(m.station || "—"))}</span></div>
      <div class="gt-right"><span>${escapeHtml(m.now.toLocaleDateString(locale, { day: "numeric", month: "short" }))} · ${escapeHtml(clockText(m))}</span><span class="gt-live ${m.status.state}">${escapeHtml(m.t[m.status.state])}</span></div>
    </header>
    <div class="gt-layout ${config.wide ? "wide" : ""}">
      <div class="gt-gate gt-compact">
        ${gateCompact(m, Math.round((level / 100) * GATE_LEVEL.length), active)}
        ${center}
        ${shown.map((kind) => label(kind)).join("")}
      </div>
      <div class="gt-gate gt-full">
        ${gateFull(m, Math.round((level / 100) * 9), active)}
        ${center}
        ${shown.map((kind) => label(kind, true)).join("")}
      </div>
      <div class="gt-panel gt-dial">
        <div class="gt-ph"><span>${escapeHtml(t.gateDial)}</span><b>${escapeHtml(fill(t.gateLocked, { n: locked, total: rows.length }))}</b></div>
        ${rows.map(([cls, label, value, active, note, entity], i) => `
          <button class="gt-row ${cls}" ${entity === "inverter" ? 'data-action="inverter"' : entityAttr(entity)}>
            <i class="gt-ch ${active ? "on" : ""}"></i>
            <span><small>${escapeHtml(fill(t.gateChevron, { n: i + 1 }))}</small><strong>${escapeHtml(label)}</strong><i class="gt-bar"><i style="width:${clamp((value / max) * 100, active ? 2 : 0, 100).toFixed(0)}%"></i></i></span>
            <span class="gt-v">${escapeHtml(formatPower(value, locale))}${note ? `<em>${escapeHtml(note)}</em>` : ""}</span>
          </button>`).join("")}
        <div class="gt-status ${status[0]}">◆ ${escapeHtml(status[1])} ◆</div>
        <div class="gt-kvs">
          ${config.showBattery ? kv(f.mode === "charging" ? t.chipFull : t.chipLasts, f.at ? formatWhen(f.at, locale) : "—") : kv(t.gridImport, formatEnergy(m.today.gridImport, locale))}
          ${config.showBattery ? kv(t.stored, isNum(f.stored) ? formatEnergy(f.stored, locale) : "—") : kv(t.gridExport, formatEnergy(m.today.gridExport, locale))}
          ${config.showBattery ? kv(t.gateReserveLabel, formatPercent(f.minSoc, locale)) : kv(t.consumption, formatEnergy(m.today.load, locale))}
          ${kv(t.autarkyToday, own)}
        </div>
      </div>
      <div class="gt-energy">${sectionShown(m, "energy") ? sectionHtml(m, "energy") : ""}</div>
      <div class="sfc-sections">${standardSections(m, ["inverter", "pv_forecast", "sun", "prices", "virtual_storage", "insights", "comparison", "system", "consumers", "panels"], ["energy"])}</div>
    </div>`;
}

// --------------------------------------------------------------------------
// Reactor: a helmet HUD around an arc reactor. Its light segments glow with
// the solar power (PV share of the installation), the weather shows on the
// visor glass, and the inner arcs turn while the battery charges/discharges.
// --------------------------------------------------------------------------

const REACTOR_WEATHER_ICON = {
  sunny: "☀", "clear-night": "☾", partlycloudy: "⛅", cloudy: "☁", fog: "≋", rainy: "☂", pouring: "☂",
  snowy: "❄", "snowy-rainy": "❄", hail: "☂", lightning: "ϟ", "lightning-rainy": "ϟ", windy: "≈", "windy-variant": "≈", exceptional: "!",
};

// How hard the reactor runs, 0–1: solar power against the installation's
// size (pv_capacity, else the inverter's rating, else today's peak).
function reactorHeat(m) {
  const { live, config } = m;
  if (!config.showSolar) return clamp((inverterHub(m).share ?? 0) / 100, 0, 1);
  const size = (positiveNumber(config.pv_capacity) || 0) * 1000 || m.system?.inverter?.rated || m.insights?.day?.solarPeak?.value || 5000;
  return clamp(live.solar / size, 0, 1);
}

function reactorCore(heat, live) {
  const cx = 260, cy = 250;
  const rad = (a) => (a - 90) * Math.PI / 180;
  const P = (r, a) => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))];
  const f = (v) => v.toFixed(1);
  const band = (r1, r2, a0, a1) => {
    const [x0, y0] = P(r2, a0), [x1, y1] = P(r2, a1), [x2, y2] = P(r1, a1), [x3, y3] = P(r1, a0);
    return `M${f(x0)} ${f(y0)}A${r2} ${r2} 0 0 1 ${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}A${r1} ${r1} 0 0 0 ${f(x3)} ${f(y3)}Z`;
  };
  const lit = Math.round(heat * 10);
  let segs = "", coils = "", holes = "", arms = "", arcs = "", mesh = "";
  for (let i = 0; i < 10; i++) {
    const a = i * 36;
    segs += `<path class="rx-seg ${i < lit ? "on" : ""}" style="--i:${i}" d="${band(63, 101, a + 7, a + 29)}"/>`;
    let wind = "";
    for (let r = 67; r <= 97; r += 2.2) wind += `M${cx - 12} ${f(cy - r)}H${cx + 12}`;
    coils += `<g transform="rotate(${a} ${cx} ${cy})"><rect x="${cx - 14}" y="${cy - 99}" width="28" height="34" rx="2" fill="#1b1f24"/>`
      + `<rect x="${cx - 12}" y="${cy - 98}" width="24" height="32" rx="1.5" fill="url(#rx-cu)"/><path d="${wind}" stroke="#3d1a06" stroke-width=".9" opacity=".75"/>`
      + `<rect x="${cx - 12}" y="${cy - 98}" width="24" height="32" rx="1.5" fill="none" stroke="#f3b27a" stroke-opacity=".35"/></g>`;
  }
  for (let i = 0; i < 24; i++) {
    const [x, y] = P(55, i * 15 + 7.5);
    holes += `<rect x="${f(x - 2)}" y="${f(y - 2)}" width="4" height="4" transform="rotate(${i * 15} ${f(x)} ${f(y)})"/>`;
  }
  for (const a of [30, 150, 270]) {
    const [x1, y1] = P(22, a), [x2, y2] = P(60, a), [bx, by] = P(50, a);
    arms += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#14181c" stroke-width="13" stroke-linecap="round"/>`
      + `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#2c333a" stroke-width="9" stroke-linecap="round"/><circle cx="${f(bx)}" cy="${f(by)}" r="2.6" fill="#8c98a3"/>`;
    arcs += `<path d="${band(31, 40, a + 14, a + 106)}"/>`;
  }
  for (let y = -20; y <= 20; y += 5) {
    for (let x = -22; x <= 22; x += 5.8) {
      const ox = x + (Math.round((y + 20) / 5) % 2 ? 2.9 : 0);
      if (ox * ox + y * y < 20 * 20) mesh += `M${f(cx + ox)} ${f(cy + y - 2.6)}l2.2 1.3v2.6l-2.2 1.3l-2.2-1.3v-2.6z`;
    }
  }
  const spin = live.chargeActive ? "charging" : live.dischargeActive ? "discharging" : "";
  return `
    <circle class="rx-halo" cx="${cx}" cy="${cy}" r="${(125 + heat * 80).toFixed(0)}" fill="url(#rx-halo)"/>
    ${heat >= 0.8 ? `<g class="rx-rays">${Array.from({ length: 24 }, (_, i) => { const [x, y] = P(190 + (i % 3) * 16, i * 15 + 7); return `<line x1="${cx}" y1="${cy}" x2="${f(x)}" y2="${f(y)}" stroke-width="${2 + (i % 3)}" opacity="${0.05 + (i % 2) * 0.05}"/>`; }).join("")}</g>` : ""}
    <circle cx="${cx}" cy="${cy}" r="120" fill="#2b3036" stroke="#121518" stroke-width="2"/>
    <circle cx="${cx}" cy="${cy}" r="120" fill="#000" filter="url(#rx-tex)"/>
    <circle cx="${cx}" cy="${cy}" r="102" fill="#0b1820"/>
    <g class="rx-segs">${segs}</g>${coils}
    <circle cx="${cx}" cy="${cy}" r="62" fill="#15191d" stroke="#0a0c0e"/>
    <g class="rx-holes">${holes}</g>
    <circle cx="${cx}" cy="${cy}" r="44" fill="#0b1820"/>
    <g class="rx-arcs ${spin}">${arcs}</g>${arms}
    <circle cx="${cx}" cy="${cy}" r="26" fill="#1a1f24"/>
    <circle class="rx-core" cx="${cx}" cy="${cy}" r="23" fill="url(#rx-core)" filter="url(#rx-glow)"/>
    <path class="rx-mesh" d="${mesh}"/>`;
}

// The world outside the visor: sky by time of day, then the weather on the glass.
function reactorWeather(m) {
  const phase = dioramaSky(m.now).phase;
  const w = m.weather;
  const clear = !w || w.sun !== false;
  let g = "";
  let glass = "";
  if (phase === "night") {
    if (clear) g += [[40, 60], [96, 110], [150, 40], [380, 52], [440, 96], [490, 40], [70, 180], [470, 170], [330, 30], [210, 70]]
      .map(([x, y], i) => `<circle class="rx-star" style="--d:${(i * 0.7) % 4}s" cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.6}"/>`).join("");
  } else if (clear) {
    g += '<circle class="rx-sun" cx="440" cy="36" r="80" fill="url(#rx-flare)"/><circle cx="360" cy="112" r="8" fill="#ffe7b0" opacity=".22"/><circle cx="318" cy="150" r="14" fill="#9fe6ff" opacity=".1"/>';
  }
  if (w?.grey) g += `<rect width="520" height="560" fill="#7d8a99" opacity="${(w.grey * 0.35).toFixed(2)}"/>`;
  if (w?.fog) g += '<g class="rx-fog"><ellipse cx="160" cy="190" rx="260" ry="60" fill="url(#rx-haze)"/><ellipse cx="380" cy="390" rx="280" ry="70" fill="url(#rx-haze)"/></g>';
  if (w?.rain) {
    const n = w.rain > 1 ? 60 : 32;
    glass += `<g class="rx-rain">${Array.from({ length: n }, (_, i) => { const x = (i * 137) % 540 - 10, y = (i * 61) % 540; return `<line style="--d:-${((i * 0.37) % 1.4).toFixed(2)}s" x1="${x}" y1="${y}" x2="${x - 5}" y2="${y + 16}"/>`; }).join("")}</g>`;
    glass += `<g class="rx-drops">${Array.from({ length: w.rain > 1 ? 22 : 14 }, (_, i) => { const x = (i * 97 + 30) % 500 + 10, y = (i * 71 + 40) % 460, r = 2 + (i % 4); return `<g style="--d:-${((i * 1.3) % 9).toFixed(1)}s"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x} ${y + r}q1 ${8 + r * 2} -1 ${14 + r * 3}"/></g>`; }).join("")}</g>`;
  }
  if (w?.snow) {
    glass += `<g class="rx-snow">${Array.from({ length: 36 }, (_, i) => `<circle style="--d:-${((i * 0.53) % 7).toFixed(2)}s" cx="${(i * 131) % 520}" cy="${(i * 53) % 300}" r="${i % 3 ? 1.5 : 2.3}"/>`).join("")}</g>`;
    glass += '<rect width="520" height="560" fill="url(#rx-frost)"/>';
  }
  if (w?.lightning) glass += '<rect class="rx-flash" width="520" height="560" fill="#dfe9ff"/>';
  return { phase, sky: g, glass };
}

function renderReactor(m) {
  const { t, locale, live, config } = m;
  const heat = reactorHeat(m);
  const pct = Math.round(heat * 100);
  const hub = inverterHub(m);
  const cx = 260, cy = 250;
  const P = (r, a) => [cx + r * Math.cos((a - 90) * Math.PI / 180), cy + r * Math.sin((a - 90) * Math.PI / 180)];
  const arc = (r, a0, a1) => {
    const [x0, y0] = P(r, a0), [x1, y1] = P(r, a1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 0 ${a1 > a0 ? 1 : 0} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const soc = isNum(live.soc) ? clamp(live.soc, 0, 100) : 0;
  const batteryFlow = live.dischargeActive ? live.discharge : live.charge;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  const sky = reactorWeather(m);
  const w = m.weather;
  // A few watts of grid import do not outrank the panels or the battery.
  const gridAssist = live.importActive && live.gridImport > Math.max(100, 0.25 * live.load);
  const mode = heat >= 0.8 && config.showSolar ? ["pv", t.reactorOverdrive]
    : gridAssist ? ["grid", t.reactorGrid]
      : config.showSolar && live.solarActive ? ["pv", t.reactorNominal]
        : live.dischargeActive ? ["battery", t.reactorReserve]
          : live.importActive ? ["grid", t.reactorGrid]
            : ["idle", t.reactorStandby];
  const scan = w
    ? [t.weatherNames?.[w.condition] || w.condition, isNum(w.temperature) ? `${formatNumber(w.temperature, locale, 0)}${w.unit}` : "", config.showSolar ? fill(t.reactorPvShare, { pct }) : ""].filter(Boolean).map(escapeHtml).join(" · ")
    : liveSentence(m) || escapeHtml(config.showSolar ? fill(t.reactorPvShare, { pct }) : t.reactorStandby);
  const ticks = Array.from({ length: 72 }, (_, i) => `<line x1="${cx}" y1="${cy - 136}" x2="${cx}" y2="${cy - 136 + (i % 6 ? 4 : 10)}" transform="rotate(${i * 5} ${cx} ${cy})" opacity="${i % 6 ? 0.35 : 0.8}"/>`).join("");
  const pos = (x, y) => `left:${((x / 520) * 100).toFixed(2)}%;top:${((y / 560) * 100).toFixed(2)}%`;
  const node = (cls, x, y, label, value, note, attr) => `
    <button class="rx-node ${cls}" style="${pos(x, y)}" ${attr}>
      <i></i><small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b>${note ? `<em>${escapeHtml(note)}</em>` : ""}
    </button>`;
  // Animations continue across re-renders: each starts at the phase it
  // would have reached by now (as in Foundation), so nothing jumps back.
  const spin = [60, 40, 24, 15][Math.min(3, Math.floor(heat * 4))];
  const phases = { spin, seg: 3.2, over: 1.2, holes: 2.4, arc6: 6, arc9: 9, core: 2.6, halo: 3.4, rays: 40, star: 4, sun: 6, fog: 60, rain: 1.4, drip: 9, snow: 7, flash: 9, mode: 2 };
  const phaseVars = Object.entries(phases).map(([k, sec]) => `--p-${k}:${loopPhase(sec)}`).join(";");
  return `
    <div class="rx-stage ${heat >= 0.8 && config.showSolar ? "over" : ""} ${sky.phase} ${isNum(m.intro) ? "boot" : ""}" style="--spin:${spin}s;${phaseVars};--bt:${isNum(m.intro) ? m.intro.toFixed(2) : 0}s">
      <header class="rx-header">
        <div><small>${escapeHtml(t.reactorTitle)}</small><h1>${escapeHtml(m.name)}</h1></div>
        <div class="rx-right"><small>${escapeHtml(clockText(m))} · ${escapeHtml(m.t[m.status.state])}</small>
          ${w ? `<button class="rx-wx" ${entityAttr(w.entityId)}>${escapeHtml(REACTOR_WEATHER_ICON[w.condition] || "")} ${isNum(w.temperature) ? escapeHtml(`${formatNumber(w.temperature, locale, 0)}${w.unit}`) : ""}</button>` : ""}</div>
      </header>
      <div class="rx-visor">
        <svg viewBox="0 0 520 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="rx-cu" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6b2f0e"/><stop offset=".35" stop-color="#c9773d"/><stop offset=".55" stop-color="#e8a36a"/><stop offset="1" stop-color="#6b2f0e"/></linearGradient>
            <radialGradient id="rx-seg" cx="260" cy="250" r="101" gradientUnits="userSpaceOnUse"><stop offset=".3" stop-color="#fff"/><stop offset=".62" stop-color="#bfefff"/><stop offset="1" stop-color="#4cc2ff"/></radialGradient>
            <radialGradient id="rx-core"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#cdf6ff"/><stop offset="1" stop-color="#3fbfff"/></radialGradient>
            <radialGradient id="rx-halo"><stop offset="0" stop-color="#9fe8ff" stop-opacity="${(0.25 + heat * 0.45).toFixed(2)}"/><stop offset="1" stop-color="#3fbfff" stop-opacity="0"/></radialGradient>
            <radialGradient id="rx-flare"><stop offset="0" stop-color="#fff3d0" stop-opacity=".9"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
            <radialGradient id="rx-frost" cx="50%" cy="50%" r="70%"><stop offset=".65" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#e8f4ff" stop-opacity=".35"/></radialGradient>
            <radialGradient id="rx-haze"><stop offset="0" stop-color="#c8d6e2" stop-opacity=".28"/><stop offset="1" stop-color="#c8d6e2" stop-opacity="0"/></radialGradient>
            <pattern id="rx-hex" width="40" height="70" patternUnits="userSpaceOnUse"><path d="M20 0l10 6v12l-10 6l-10-6v-12zM0 35l10 6v12l-10 6l-10-6v-12zM40 35l10 6v12l-10 6l-10-6v-12z" fill="none" stroke="#4fd8ff" stroke-opacity=".06"/></pattern>
            <filter id="rx-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${(1.5 + heat * 3.5).toFixed(1)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            <filter id="rx-tex"><feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" result="n"/><feColorMatrix in="n" values="0 0 0 0 .35  0 0 0 0 .38  0 0 0 0 .42  0 0 0 .55 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
          </defs>
          ${sky.sky}
          <rect width="520" height="560" fill="url(#rx-hex)"/>
          <path class="rx-frame" pathLength="1" d="M8 26Q260 -12 512 26L514 470C420 580 100 580 6 470Z"/>
          <g class="rx-boot-ticks"><g class="rx-ticks">${ticks}</g></g>
          ${/* The gauges stop above the battery and grid flow lines. */ ""}
          ${config.showBattery ? `<path class="rx-track" d="${arc(156, 330, 240)}"/>${soc >= 1 ? `<path class="rx-gauge battery" pathLength="1" d="${arc(156, 240, 240 + 0.9 * soc)}"/>` : ""}` : ""}
          ${config.showSolar ? `<path class="rx-track" d="${arc(156, 30, 120)}"/>${pct >= 1 ? `<path class="rx-gauge pv" pathLength="1" d="${arc(156, 120, 120 - 0.9 * pct)}"/>` : ""}` : ""}
          ${config.showBattery ? `<text class="rx-gtext battery" x="${(P(156, 333)[0] - 6).toFixed(0)}" y="${P(156, 333)[1].toFixed(0)}" text-anchor="end">SOC ${escapeHtml(formatPercent(live.soc, locale))}</text>` : ""}
          ${config.showSolar ? `<text class="rx-gtext pv" x="${(P(156, 27)[0] + 6).toFixed(0)}" y="${P(156, 27)[1].toFixed(0)}">PV ${pct}%</text>` : ""}
          <g fill="none" stroke-linecap="round">
            ${config.showSolar ? flowPath("M260 92 L260 112", live.solarActive, false, "pv") : ""}
            ${config.showBattery ? flowPath("M118 410 Q124 362 172 338", live.chargeActive || live.dischargeActive, live.chargeActive, "battery") : ""}
            ${flowPath("M402 410 Q396 362 348 338", live.importActive || live.exportActive, live.exportActive, "grid")}
            ${flowPath("M260 418 L260 462", live.loadActive, false, "load")}
          </g>
          <g class="rx-reactor">${reactorCore(heat, live)}</g>
          ${isNum(m.intro) ? `<g class="rx-bootseg">${Array.from({ length: 10 }, (_, i) => { const a = i * 36; const P2 = (rr, aa) => P(rr, aa).map((v) => v.toFixed(1)).join(" "); return `<path style="--i:${i}" d="M${P2(101, a + 7)}A101 101 0 0 1 ${P2(101, a + 29)}L${P2(63, a + 29)}A63 63 0 0 0 ${P2(63, a + 7)}Z"/>`; }).join("")}</g>` : ""}
          ${sky.glass}
        </svg>
        ${config.showSolar ? node("pv", 260, 60, t.sun, formatPower(live.solar, locale), pvForecastNote(m), entityAttr(m.ids.live.solar)) : ""}
        ${config.showBattery ? node("battery", 104, 440, batteryLabel(m), formatPower(batteryFlow, locale), [batteryStatus(m), batteryWhenShort(m)].filter(Boolean).join(" "), entityAttr(batteryEntityId(m))) : ""}
        ${node("grid", 416, 440, t.grid, formatPower(gridValue, locale), gridStatus(m), entityAttr(gridEntityId(m)))}
        ${node("load", 260, 488, t.home, formatPower(live.load, locale), "", entityAttr(m.ids.live.load))}
        <button class="rx-inv" style="${pos(260, 396)}" data-action="inverter" title="${escapeHtml(t.inverterDetails)}">
          <b>${escapeHtml(formatPower(hub.power, locale))}</b><small>${escapeHtml(t.inverter)}${isNum(hub.share) ? ` · ${escapeHtml(formatPercent(hub.share, locale))}` : ""}</small>
        </button>
      </div>
      <div class="rx-scan">
        <div><small>${escapeHtml(w ? t.reactorScan : t.reactorTelemetry)}</small><p>${scan}</p></div>
        <span class="rx-mode ${mode[0]}">${escapeHtml(mode[1])}</span>
      </div>
    </div>
    <div class="sfc-sections">${standardSections(m)}</div>`;
}

// --------------------------------------------------------------------------
// Schematic (#173): the flow as clear as an inverter maker's portal. The
// Diorama's own drawings in a cross on small isometric tiles (solar on top,
// the grid on the left, the battery on the right, the home below, the car
// and a heat pump beside it), straight lines in each source's colour with an
// arrow towards where the power goes, a large value under each element, and
// today's key figures beside them.
// --------------------------------------------------------------------------
const SC_W = 400;
const SC_H = 346;
// More devices (`devices:`) in a row under the home: the row's centre and
// where each sits by how many there are.
const SC_DEV_Y = 424;
const SC_H_DEV = 496;
const SC_DEV_X = { 1: [200], 2: [130, 270], 3: [80, 200, 320] };

// The same isometric drawing as the classic Diorama, on a small scale: a
// tile and the Diorama's own house, battery cabinet, pylon and solar panels.
const SC_S = 13;
const SC_T = 2.15;

function scIso(cx, cy, scale = SC_S) {
  const P = (x, y, z = 0) => [cx + (x - y) * scale * 0.866, cy + (x + y) * scale * 0.5 - z * scale];
  const pts = (...ps) => ps.map((q) => P(...q).map((v) => v.toFixed(1)).join(",")).join(" ");
  const poly = (fill, ...ps) => `<polygon points="${pts(...ps)}" ${fill.startsWith("class=") ? fill : `fill="${fill}"`}/>`;
  const box = (x, y, w, d, h, top, left, right, z = 0) =>
    poly(left, [x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h])
    + poly(right, [x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h])
    + poly(top, [x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]);
  return { P, poly, box };
}

function scTile(x, y, cls) {
  const { poly } = scIso(x, y);
  const t = SC_T;
  return `<g class="sc-tile ${cls}">${poly('class="side l"', [-t, t, 0], [t, t, 0], [t, t, -0.7], [-t, t, -0.7])}${poly('class="side r"', [t, -t, 0], [t, t, 0], [t, t, -0.7], [t, -t, -0.7])}${poly('class="top"', [-t, -t, 0], [t, -t, 0], [t, t, 0], [-t, t, 0])}</g>`;
}

const SC_ICONS = {
  pv: (x, y) => {
    const { poly, P } = scIso(x, y);
    let g = "";
    for (const [a, b] of [[-1.25, -1.2], [1.25, -1.2]]) {
      const [l0, l1] = [P(a, b + 0.9, 0), P(a, b + 0.9, 0.55)];
      g += `<path d="M${l0}L${l1}" stroke="#6e7f93" stroke-width="1.6"/>`;
    }
    for (let c = 0; c < 4; c++) {
      const x0 = -1.75 + c * 0.88;
      const x1 = x0 + 0.82;
      g += poly("#1f3d6b", [x0, 1.0, 0.25], [x1, 1.0, 0.25], [x1, -0.9, 1.45], [x0, -0.9, 1.45]);
      g += poly("#2c5591", [x0 + 0.06, 0.88, 0.33], [x1 - 0.06, 0.88, 0.33], [x1 - 0.06, -0.78, 1.37], [x0 + 0.06, -0.78, 1.37]);
    }
    return `<g class="sc-ic">${g}</g>`;
  },
  grid: (x, y) => {
    const { P } = scIso(x, y);
    const [bx, by] = P(0, 0);
    const [tx, ty] = P(0, 0, 4.3);
    return `<g class="sc-ic" stroke="#6e7f93" stroke-width="1.8" fill="none" stroke-linejoin="round">
      <path d="M${bx - 11} ${by}L${tx} ${ty}L${bx + 11} ${by}"/>
      <path d="M${tx - 17} ${ty + 12}H${tx + 17}M${tx - 12} ${ty + 30}H${tx + 12}M${bx - 7} ${by - 22}L${bx + 7} ${by - 44}M${bx + 7} ${by - 22}L${bx - 7} ${by - 44}"/></g>`;
  },
  battery: (x, y, soc) => {
    const { poly, box } = scIso(x, y);
    const level = isNum(soc) ? clamp(soc, 0, 100) / 100 : 0;
    return `<g class="sc-ic">${box(-0.75, -0.55, 1.5, 1.1, 2.4, "#e6f6ef", "#d4efe3", "#b9e2d0")}
      ${poly("#cfe7dc", [-0.5, 0.55, 0.45], [0.5, 0.55, 0.45], [0.5, 0.55, 1.95], [-0.5, 0.55, 1.95])}
      ${poly(socColor(soc) || "#1fbf86", [-0.5, 0.55, 0.45], [0.5, 0.55, 0.45], [0.5, 0.55, 0.45 + 1.5 * level], [-0.5, 0.55, 0.45 + 1.5 * level])}</g>`;
  },
  home: (x, y, night) => {
    const { poly, box } = scIso(x, y);
    const windows = night ? "#ffd86b" : "#9fd3f5";
    let g = box(-1.8, -1.35, 3.6, 2.7, 2.0, "#f4efe6", "#f8f4ec", "#e3dccd");
    g += poly("#c7865a", [-0.45, 1.35, 0], [0.25, 1.35, 0], [0.25, 1.35, 1.2], [-0.45, 1.35, 1.2]);
    g += poly(windows, [-1.45, 1.35, 0.8], [-0.8, 1.35, 0.8], [-0.8, 1.35, 1.45], [-1.45, 1.35, 1.45]);
    g += poly(windows, [0.7, 1.35, 0.8], [1.4, 1.35, 0.8], [1.4, 1.35, 1.45], [0.7, 1.35, 1.45]);
    g += poly(windows, [1.8, -0.8, 0.8], [1.8, -0.1, 0.8], [1.8, -0.1, 1.45], [1.8, -0.8, 1.45]);
    g += poly("#d9573f", [-2.0, 1.55, 2.0], [2.0, 1.55, 2.0], [2.0, 0, 3.2], [-2.0, 0, 3.2]);
    g += poly("#e8e0d2", [2.0, -1.55, 2.0], [2.0, 1.55, 2.0], [2.0, 0, 3.2]);
    const slope = (t) => [1.4 - 1.25 * t, 2.1 + 0.96 * t];
    for (let c = 0; c < 4; c++) {
      const x0 = -1.75 + c * 0.88;
      const x1 = x0 + 0.82;
      const [ya, za] = slope(0.08);
      const [yb, zb] = slope(0.9);
      g += poly("#1f3d6b", [x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]);
      const [yc, zc] = slope(0.14);
      const [yd, zd] = slope(0.84);
      g += poly("#2c5591", [x0 + 0.05, yc, zc], [x1 - 0.05, yc, zc], [x1 - 0.05, yd, zd], [x0 + 0.05, yd, zd]);
    }
    return `<g class="sc-ic">${g}</g>`;
  },
  heatPump: (x, y) => {
    const { poly, box } = scIso(x, y);
    const fan = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * Math.PI * 2) * 0.5 + 0.2, 0.7, 0.85 + Math.sin((i / 12) * Math.PI * 2) * 0.5]);
    const hub = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2) * 0.14 + 0.2, 0.7, 0.85 + Math.sin((i / 8) * Math.PI * 2) * 0.14]);
    return `<g class="sc-ic">${box(-1.3, -0.7, 2.6, 1.4, 1.75, "#f2f4f6", "#e1e6eb", "#c9d1da")}
      ${poly("#3a4551", ...fan)}${poly("#8a97a6", ...hub)}
      ${poly("#b9c3ce", [-1.05, 0.7, 0.35], [-0.55, 0.7, 0.35], [-0.55, 0.7, 1.35], [-1.05, 0.7, 1.35])}</g>`;
  },
  ev: (x, y, ev, night) => `<g class="sc-ic">${evCarSvg(night, ev.color, ev.charging, [x - 36, y - 38, 72, 50], ev)}</g>`,
};

// An arrowhead at the end (x, y) of a line arriving from direction `dir`.
function scArrow(x, y, dir, cls) {
  const d = { down: `M${x - 5} ${y - 7}L${x} ${y}L${x + 5} ${y - 7}Z`, left: `M${x + 7} ${y - 5}L${x} ${y}L${x + 7} ${y + 5}Z`,
    right: `M${x - 7} ${y - 5}L${x} ${y}L${x - 7} ${y + 5}Z`, up: `M${x - 5} ${y + 7}L${x} ${y}L${x + 5} ${y + 7}Z` }[dir];
  return `<path class="sc-arrow ${cls}" d="${d}"/>`;
}

// Your own house picture in place of the home tile (`house_image`, #163),
// fitted into the tile's box (its own ground, no tile under it); at night its own night
// picture, or the day one dimmed. The flows still end at the box's edges.
const SC_HOUSE_BOX = [146, 212, 108, 98];

function scHouseImage(m, night) {
  const day = imageUrl(m.config.house_image);
  if (!day) return "";
  const own = imageUrl(m.config.house_image_night);
  const href = night && own ? own : day;
  const dim = night && !own;
  const [x, y, w, h] = SC_HOUSE_BOX;
  return '<g class="sc-ic sc-house">'
    + (dim ? '<filter id="sc-house-dim" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".55 0 0 0 0  0 .55 0 0 0  0 0 .6 0 0  0 0 0 1 0"/></filter>' : "")
    + `<image href="${escapeHtml(href)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" ${dim ? 'filter="url(#sc-house-dim)"' : ""}/></g>`;
}

function schematicScene(m) {
  const { t, locale, live, today } = m;
  const ownHouse = !!imageUrl(m.config.house_image);
  // With your own house picture the side flows start at its box's edges.
  const [hl, hr] = ownHouse ? [SC_HOUSE_BOX[0], SC_HOUSE_BOX[0] + SC_HOUSE_BOX[2]] : [166, 234];
  const showSolar = m.config.showSolar;
  const showBattery = m.config.showBattery;
  const P = { pv: [200, 58], grid: [80, 158], battery: [320, 158], home: [200, 274], ev: [322, 274], heatPump: [78, 274] };
  const hp = m.heatPump;
  const devices = m.devices || [];
  const devX = SC_DEV_X[devices.length] || [];
  const H = devices.length ? SC_H_DEV : SC_H;
  const gridValue = live.importActive ? live.gridImport : live.exportActive ? live.gridExport : Math.abs(live.grid);
  // Each route: its path from the source towards the home, whether it is
  // live, whether the power runs the other way, the arrow at each end.
  const routes = [
    showSolar && { cls: "pv", d: "M200 128V210", on: live.solarActive, rev: false, to: [200, 210, "down"], from: [200, 128] },
    { cls: "grid", d: "M128 158H182V214", on: live.importActive || live.exportActive, rev: live.exportActive, to: [182, 214, "down"], back: [128, 158, "left"], from: [128, 158], fromBack: [182, 214] },
    showBattery && { cls: "battery", d: "M272 158H218V218", on: live.chargeActive || live.dischargeActive, rev: live.chargeActive, to: [218, 218, "down"], back: [272, 158, "right"], from: [272, 158], fromBack: [218, 218] },
    m.ev && { cls: "load", d: `M${hr} 278H272`, on: m.ev.charging, rev: false, to: [272, 278, "right"], from: [hr, 278] },
    hp && { cls: "load", d: `M${hl} 278H128`, on: hp.active, rev: false, to: [128, 278, "left"], from: [hl, 278] },
    // More devices in a row under the home, fed from a line below its value.
    ...devices.map((d, i) => ({ cls: "load", d: `M200 346V362H${devX[i]}V${SC_DEV_Y - 50}`, on: d.charging, rev: false,
      to: [devX[i], SC_DEV_Y - 50, "down"], from: [200, 346] })),
  ].filter(Boolean);
  const lines = routes.map((r) => {
    if (!r.on) return `<path class="sc-idle" d="${r.d}"/>`;
    const end = r.rev ? r.back : r.to;
    const start = r.rev ? r.fromBack : r.from;
    return `<path class="sc-line ${r.cls}" d="${r.d}"/>${flowPath(r.d, true, r.rev, r.cls).replace(/<path class="sfc-flow-base[^>]*>/, "")}`
      + `${scArrow(...end, r.cls)}<circle class="sc-dot ${r.cls}" cx="${start[0]}" cy="${start[1]}" r="3.5"/>`;
  }).join("");
  const night = dioramaSky(m.now).phase === "night";
  const tiles = [
    showSolar && scTile(...P.pv, "pv") + SC_ICONS.pv(...P.pv),
    scTile(...P.grid, "grid") + SC_ICONS.grid(...P.grid),
    showBattery && scTile(...P.battery, "battery") + SC_ICONS.battery(...P.battery, live.soc),
    ownHouse ? scHouseImage(m, night || m.dark) : scTile(...P.home, "load") + SC_ICONS.home(...P.home, night),
    m.ev && scTile(...P.ev, "ev") + SC_ICONS.ev(...P.ev, m.ev, night || m.dark),
    hp && scTile(...P.heatPump, "load") + SC_ICONS.heatPump(...P.heatPump),
    ...devices.map((d, i) => scTile(devX[i], SC_DEV_Y, "load")
      + (d.image ? `<g class="sc-ic"><ellipse cx="${devX[i]}" cy="${SC_DEV_Y + 2}" rx="24" ry="7" fill="rgba(0,0,0,.16)"/>`
        + `<image href="${escapeHtml(d.image)}" x="${devX[i] - 30}" y="${SC_DEV_Y - 44}" width="60" height="48" preserveAspectRatio="xMidYMax meet" ${d.offline ? 'opacity=".4"' : night || m.dark ? 'opacity=".85"' : ""}/></g>` : "")),
  ].filter(Boolean).join("");
  // A device without a picture shows its icon on the tile.
  const pct = (v) => (v * 100).toFixed(1);
  const icons = devices.map((d, i) => d.image ? "" : `
    <span class="sc-dev-icon${d.charging ? " on" : ""}${d.offline ? " off" : ""}" style="left:${pct(devX[i] / SC_W)}%;top:${pct((SC_DEV_Y - 8) / H)}%"><ha-icon icon="${escapeHtml(d.icon)}"></ha-icon></span>`).join("");
  const value = ([x, y], cls, text, note, entityId) => `
    <button class="sc-val ${cls}" style="left:${((x / SC_W) * 100).toFixed(1)}%;top:${(((y + 38) / H) * 100).toFixed(1)}%" ${entityAttr(entityId)}>
      <b>${escapeHtml(text)}</b>${note ? `<small>${escapeHtml(note)}</small>` : ""}</button>`;
  const values = [
    showSolar && value(P.pv, "pv", formatPower(live.solar, locale), "", m.ids.live.solar),
    value(P.grid, "grid", formatPower(gridValue, locale), gridStatus(m), gridEntityId(m)),
    showBattery && value(P.battery, "battery", formatPower(live.dischargeActive ? live.discharge : live.charge, locale), formatPercent(live.soc, locale), batteryEntityId(m)),
    value(P.home, "load", formatPower(live.load, locale), "", m.ids.live.load),
    m.ev && value(P.ev, "load", m.ev.charging ? formatPower(m.ev.power, locale) : isNum(m.ev.soc) ? formatPercent(m.ev.soc, locale) : t.idle, t.evShort, m.ev.entityId),
    hp && value(P.heatPump, "load", formatPower(hp.power, locale), hp.name || t.heatPump, hp.entityId),
    ...devices.map((d, i) => value([devX[i], SC_DEV_Y], "load",
      d.charging ? formatPower(d.power, locale) : isNum(d.soc) ? formatPercent(d.soc, locale) : d.offline ? "—" : t.idle,
      [d.name || t.device, d.charging && isNum(d.soc) ? formatPercent(d.soc, locale) : ""].filter(Boolean).join(" · "), d.entityId)),
  ].filter(Boolean).join("");
  // Today's key figures, as in an inverter maker's portal.
  const own = todayOwnShare(m);
  const selfUse = showSolar && isNum(today.solar) && today.solar > 0.05
    ? clamp(((today.solar - (isNum(today.gridExport) ? today.gridExport : 0)) / today.solar) * 100, 0, 100) : null;
  const balance = showSolar && isNum(live.solar) && isNum(live.load) ? live.solar - live.load : null;
  const kpi = (cls, number, label, entityId) => `<button class="sc-kpi ${cls}" ${entityAttr(entityId)}><b>${escapeHtml(number)}</b><small>${escapeHtml(label)}</small></button>`;
  const kpis = [
    isNum(own) && kpi("", formatPercent(own, locale), t.autarky, null),
    isNum(selfUse) && kpi("", formatPercent(selfUse, locale), t.selfUse, null),
    showBattery && isNum(live.soc) && kpi("", formatPercent(live.soc, locale), t.stateOfCharge, m.ids.live.soc),
    isNum(balance) && kpi(balance < 0 ? "bad" : "good", `${balance < 0 ? "−" : "+"}${formatPower(Math.abs(balance), locale)}`, balance < 0 ? t.pvDeficit : t.pvSurplus, m.ids.live.solar),
  ].filter(Boolean).join("");
  return {
    stage: `<div class="sc-stage" style="aspect-ratio:${SC_W} / ${H}"><svg viewBox="0 0 ${SC_W} ${H}" aria-hidden="true"><g class="sc-tiles">${tiles}</g><g fill="none">${lines}</g></svg>${icons}${values}</div>`,
    kpis,
  };
}

// The title and the clock sit above the drawing, so they never cover the
// solar tile; today's figures beside it on a wide card, below on a narrow one.
function renderSchematic(m) {
  const { locale } = m;
  const scene = schematicScene(m);
  // The key figures beside the drawing; `show_key_figures: false` leaves
  // only the drawing (#195).
  const kpis = m.config.show_key_figures !== false ? scene.kpis : "";
  return `
    <div class="sc-wrap ${kpis ? "" : "solo"}">
      <div class="sc-main">
        <div class="sc-head">
          <div class="sc-title"><h1>${escapeHtml(m.name)}</h1>${liveBadge(m)}</div>
          <div class="sc-clock">${escapeHtml(clockText(m))}${isNum(m.weather?.temperature) ? ` <button class="sc-temp" ${entityAttr(m.weather.entityId)}>${escapeHtml(`${formatNumber(m.weather.temperature, locale, 0)}${m.weather.unit}`)}</button>` : ""}</div>
        </div>
        ${scene.stage}
      </div>
      ${kpis ? `<div class="sc-kpis">${kpis}</div>` : ""}
    </div>
    ${todayOverview(m)}
    <div class="sfc-sections">${standardSections(m)}</div>`;
}


const THEME_RENDER = {
  schematic: renderSchematic,
  diorama: renderDiorama,
  aurora: renderAurora,
  paper: renderPaper,
  lcars: renderLcars,
  atlantis: renderAtlantis,
  expanse: renderExpanse,
  foundation: renderFoundation,
  galaxy: renderGalaxy,
  gate: renderGate,
  reactor: renderReactor,
};
