// ---------------------------------------------------------------------------
// Other utilities: gas and water (roadmap). Each has its own tab at the top
// of the card (Electricity | Gas | Water); its page has no energy flow, only
// today's use against the usual, a chart and the period's figures, drawn in
// the theme's own style.
// ---------------------------------------------------------------------------

const UTILITY_KINDS = ["gas", "water"];

// Which drawing a theme's page opens with: the isometric tile of Diorama and
// Schematic, a glowing ring for the dark themes, LCARS's bars and Paper's
// editorial figure with a sparkline.
const UTILITY_FAMILY = {
  diorama: "iso", schematic: "iso", paper: "paper", lcars: "lcars",
  aurora: "ring", atlantis: "ring", expanse: "ring", foundation: "ring", galaxy: "ring", gate: "ring", reactor: "ring",
};

const UTILITY_ICON = {
  gas: '<path d="M12 2.5c.6 3.2-1.4 4.9-3 6.9-1.3 1.6-2.5 3.3-2.5 5.6A5.5 5.5 0 0 0 12 20.5a5.5 5.5 0 0 0 5.5-5.5c0-2.6-1.5-4.4-2.6-5.9-.3 1.4-1 2.4-2 2.9.4-2.9-.2-6.7-.9-9.5Z"/><path class="core" d="M12 12.4c-1.1 1.4-2 2.4-2 3.8a2 2 0 0 0 4 0c0-1.4-.9-2.4-2-3.8Z"/>',
  water: '<path d="M12 2.8c-.9 1.6-2.4 3.6-3.8 5.6C6.6 10.6 5.4 12.6 5.4 15a6.6 6.6 0 0 0 13.2 0c0-2.4-1.2-4.4-2.8-6.6-1.4-2-2.9-4-3.8-5.6Z"/><path class="core" d="M8.6 15.2a3.4 3.4 0 0 0 3.4 3.4" fill="none" stroke-width="1.6" stroke-linecap="round"/>',
};

// Units the meters may report, in litres and in kWh, to read a meter's state
// in the unit its statistics come in.
const VOLUME_L = { L: 1, mL: 0.001, "m³": 1000, "ft³": 28.316846592, CCF: 2831.6846592, gal: 3.785411784, "fl. oz.": 0.0295735296 };
const ENERGY_KWH = { Wh: 0.001, kWh: 1, MWh: 1000, MJ: 1 / 3.6, GJ: 1000 / 3.6 };

// The gas and water meters: from the Energy dashboard, or `gas:` / `water:`
// in the card (`meter`, `price` as a number or a sensor, `cost` sensor).
// `utilities: false`, or `gas: false` / `water: false`, leaves them out.
function utilitySources(prefs, config, hass) {
  if (config.utilities === false) return [];
  const states = hass?.states || {};
  const known = (id) => (typeof id === "string" && states[id] ? id : null);
  const us = hass?.config?.unit_system?.volume === "gal";
  const out = [];
  for (const kind of UTILITY_KINDS) {
    const own = config[kind];
    if (own === false) continue;
    let meters = [];
    let costs = [];
    let price = null;
    if (own && typeof own === "object" && known(own.meter)) {
      meters = [own.meter];
      if (known(own.cost)) costs = [own.cost];
      const value = Number.parseFloat(own.price);
      price = known(own.price) ? { entity: own.price } : Number.isFinite(value) ? { value } : null;
    } else {
      for (const source of Array.isArray(prefs?.energy_sources) ? prefs.energy_sources : []) {
        if (source?.type !== kind || !known(source.stat_energy_from)) continue;
        meters.push(source.stat_energy_from);
        if (known(source.stat_cost)) costs.push(source.stat_cost);
        if (!price && known(source.entity_energy_price)) price = { entity: source.entity_energy_price };
        if (!price && Number.isFinite(Number(source.number_energy_price))) price = { value: Number(source.number_energy_price) };
      }
    }
    if (!meters.length) continue;
    // A price set in the card wins over the Energy dashboard's.
    if (own && typeof own === "object" && own.price !== undefined && !known(own.meter)) {
      const value = Number.parseFloat(own.price);
      price = known(own.price) ? { entity: own.price } : Number.isFinite(value) ? { value } : price;
    }
    const unit = stateUnit(states[meters[0]]);
    const energy = unit in ENERGY_KWH;
    // The unit shown: gas in m³ (ft³ in the US) or kWh, water in litres
    // (gallons); prices are per m³, ft³, kWh or gallon, as in Home Assistant.
    const show = energy ? "kWh" : kind === "water" ? (us ? "gal" : "L") : us ? "ft³" : "m³";
    // The billing period: the meter's own (`gas: { billing_period }`), or the card's.
    const billing = [own?.billing_period, config.billing_period].find((value) => billingSetting(value)) || null;
    out.push({
      kind, meters, costs, price, unit: show, billing,
      units: energy ? { energy: "kWh" } : { volume: show },
      priceUnit: show === "L" ? "m³" : show,
      priceFactor: show === "L" ? 0.001 : 1,
      digits: show === "L" || show === "gal" ? 0 : show === "kWh" ? 1 : 2,
    });
  }
  return out;
}

// What a meter's state is in the unit of its statistics (null if unknown).
function utilityStateIn(stateObj, unit) {
  const value = stateNumber(stateObj);
  const from = stateUnit(stateObj);
  if (!isNum(value)) return null;
  if (from === unit) return value;
  if (from in VOLUME_L && unit in VOLUME_L) return (value * VOLUME_L[from]) / VOLUME_L[unit];
  if (from in ENERGY_KWH && unit in ENERGY_KWH) return (value * ENERGY_KWH[from]) / ENERGY_KWH[unit];
  return null;
}

// Two weeks of hours and two months of days from the statistics (the days
// back to the previous billing period's start, when that is earlier).
async function loadUtility(hass, src, now = new Date()) {
  const before = src.billing ? billingSpan(src.billing, now, 1)?.start : null;
  const sinceDays = startOfDay(addDays(now, -60));
  const dayStart = before && before < sinceDays ? before : sinceDays;
  const ask = (period, start, types) => hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: start.toISOString(),
    end_time: now.toISOString(),
    statistic_ids: [...src.meters, ...src.costs],
    period,
    types,
    units: src.units,
  });
  const [hourly, daily] = await Promise.all([ask("hour", startOfDay(addDays(now, -14)), ["change", "state"]), ask("day", dayStart, ["change"])]);
  const sum = (response, ids, field = "change") => {
    const map = new Map();
    for (const id of ids) {
      for (const row of response?.[id] || []) {
        const value = Number(row[field]);
        if (Number.isFinite(value)) map.set(statStart(row.start), (map.get(statStart(row.start)) || 0) + Math.max(0, value));
      }
    }
    return map;
  };
  // Each meter's last reading in the statistics, for the hour in progress.
  const last = {};
  for (const id of src.meters) {
    const rows = (hourly?.[id] || []).filter((row) => Number.isFinite(Number(row.state)));
    const row = rows[rows.length - 1];
    if (row) last[id] = { at: statStart(row.end ?? row.start) + (row.end ? 0 : 3600000), state: Number(row.state) };
  }
  return {
    hours: sum(hourly, src.meters), hourCost: src.costs.length ? sum(hourly, src.costs) : null,
    days: sum(daily, src.meters), dayCost: src.costs.length ? sum(daily, src.costs) : null, last,
  };
}

// The figures of a utility's page from its statistics and the live meters.
function utilityModel(src, data, hass, period, now = new Date()) {
  const states = hass?.states || {};
  const u = { kind: src.kind, unit: src.unit, digits: src.digits, priceUnit: src.priceUnit, loading: !data, period };
  // The price per unit, and what an amount costs.
  const price = src.price?.entity ? stateNumber(states[src.price.entity]) : src.price?.value ?? null;
  u.price = isNum(price) ? price : null;
  const costOf = (amount) => (isNum(u.price) && isNum(amount) ? amount * u.price * src.priceFactor : null);
  // The meter now, in its own unit.
  const meter = states[src.meters[0]];
  u.meter = src.meters.length === 1 ? stateNumber(meter) : null;
  u.meterUnit = stateUnit(meter);
  u.entityId = src.meters[0];
  if (!data) return u;
  const today = startOfDay(now);
  const hourStarts = (day) => {
    const list = [];
    const end = startOfDay(addDays(day, 1)).getTime();
    for (const at = new Date(day); at.getTime() < end; at.setHours(at.getHours() + 1)) list.push(at.getTime());
    return list;
  };
  // The hour in progress: what the meters counted since the statistics' last hour.
  let live = 0;
  let liveKnown = false;
  for (const id of src.meters) {
    const reading = utilityStateIn(states[id], src.unit);
    const last = data.last[id];
    if (isNum(reading) && last && reading >= last.state) { live += reading - last.state; liveKnown = true; }
  }
  const nowMs = now.getTime();
  const lastAt = Math.max(0, ...Object.values(data.last).map((l) => l.at));
  u.hourAt = hourStarts(today);
  u.hours = u.hourAt.map((at) => {
    if (at >= nowMs) return null;
    const value = data.hours.get(at);
    if (isNum(value)) return value;
    // The hours since the statistics' last one share what the meter counted.
    return liveKnown && at >= lastAt ? live / Math.max(1, Math.ceil((nowMs - lastAt) / 3600000)) : null;
  });
  u.today = u.hours.reduce((total, v) => total + (v || 0), 0);
  // The usual hour: the average of the same hour over the last 7 days.
  const past = [1, 2, 3, 4, 5, 6, 7].map((k) => hourStarts(startOfDay(addDays(now, -k))));
  u.usualHour = u.hourAt.map((_, h) => {
    const values = past.map((list) => data.hours.get(list[h])).filter(isNum);
    return values.length >= 3 ? values.reduce((a, b) => a + b, 0) / values.length : null;
  });
  const dayTotal = (day) => data.days.get(day.getTime()) ?? null;
  const pastDays = [1, 2, 3, 4, 5, 6, 7].map((k) => dayTotal(startOfDay(addDays(now, -k)))).filter(isNum);
  u.usualDay = pastDays.length >= 3 ? pastDays.reduce((a, b) => a + b, 0) / pastDays.length : null;
  const fraction = (nowMs - u.hourAt.filter((at) => at <= nowMs).pop()) / 3600000;
  u.usualByNow = u.usualHour.every(isNum) ? u.usualHour.reduce((total, v, h) => total + (u.hourAt[h] + 3600000 <= nowMs ? v : u.hourAt[h] <= nowMs ? v * fraction : 0), 0) : null;
  const costToday = data.hourCost ? u.hourAt.reduce((total, at) => total + (data.hourCost.get(at) || 0), 0) + (costOf(live) || 0) : costOf(u.today);
  u.cost = costToday;
  const peak = u.hours.reduce((best, v, h) => (isNum(v) && v > (best?.value || 0) ? { at: u.hourAt[h], value: v } : best), null);
  u.peak = peak;
  // The days of the period (7 or 30, today last) and the same span before;
  // the billing period from its first day, against as many days of the one
  // before.
  const billing = period === "billing" && src.billing ? billingSpan(src.billing, now) : null;
  if (period === "billing" && !billing) u.period = "7d";
  u.billing = Boolean(src.billing);
  const span = billing ? Math.max(1, Math.round((today - billing.start) / 86400000) + 1) : u.period === "30d" ? 30 : 7;
  const days = (from, count) => Array.from({ length: count }, (_, i) => startOfDay(addDays(now, from + i)));
  u.days = days(1 - span, span).map((start) => ({ start, value: start.getTime() === today.getTime() ? u.today : dayTotal(start) }));
  const previous = billing ? billingSpan(src.billing, now, 1).start : null;
  const before = (previous ? Array.from({ length: span }, (_, i) => startOfDay(addDays(previous, i))) : days(1 - 2 * span, span)).map(dayTotal).filter(isNum);
  u.total = u.days.reduce((total, d) => total + (d.value || 0), 0);
  u.prevTotal = before.length >= span - 1 ? before.reduce((a, b) => a + b, 0) : null;
  u.totalCost = data.dayCost
    ? u.days.reduce((total, d) => total + (d.start.getTime() === today.getTime() ? costToday || 0 : data.dayCost.get(d.start.getTime()) || 0), 0)
    : costOf(u.total);
  u.average = u.total / span;
  return u;
}

function utilityAmount(u, value, locale, digits = u.digits) {
  if (!isNum(value)) return "—";
  // Water over a thousand litres reads better in m³.
  if (u.unit === "L" && value >= 1000) return `${formatNumber(value / 1000, locale, 2)} m³`;
  return `${formatNumber(value, locale, digits)} ${u.unit}`;
}

// The tabs at the top of the card: Electricity | Gas | Water.
function utilityTabsHtml(m) {
  const list = m.utilities;
  // Without electricity (`electricity: false`) the tabs are gas and water
  // alone: none for one of them.
  if (!list?.length || (m.electricity === false && list.length < 2)) return "";
  const { t } = m;
  const tab = (id, label) => `
    <button type="button" role="radio" class="sfc-tab ${m.utility === id ? "on" : ""}" aria-checked="${m.utility === id}" data-utility="${id}">${escapeHtml(label)}</button>`;
  return `
    <div class="sfc-tabs sfc-utiltabs" role="radiogroup" aria-label="${escapeHtml(t.utilities)}">
      ${m.electricity === false ? "" : tab("energy", t.utilityEnergy)}${list.map((u) => tab(u.kind, t[`utility_${u.kind}`])).join("")}
    </div>`;
}

// The drawing at the top of a utility's page, in the theme's family.
function utilityArt(family, u, share) {
  const icon = `<svg class="ut-icon" viewBox="0 0 24 24" aria-hidden="true">${UTILITY_ICON[u.kind]}</svg>`;
  if (family === "iso") {
    // An isometric tile in the utility's colour with a gas boiler or a water
    // tank on it, as in Schematic.
    const { poly, box, P } = scIso(100, 80, 21);
    const tile = (t = 2.3) => `<g class="ut-tile">${poly('class="side l"', [-t, t, 0], [t, t, 0], [t, t, -0.7], [-t, t, -0.7])}${poly('class="side r"', [t, -t, 0], [t, t, 0], [t, t, -0.7], [t, -t, -0.7])}${poly('class="top"', [-t, -t, 0], [t, -t, 0], [t, t, 0], [-t, t, 0])}</g>`;
    let g = tile();
    if (u.kind === "gas") {
      // A wall-hung boiler with its flame window and pipes below.
      g += box(-0.9, -0.6, 1.8, 1.2, 3.1, "#f4f6f8", "#e3e8ed", "#c9d1da", 0.9);
      for (const x of [-0.6, -0.1, 0.4]) g += poly("#9aa6b2", [x, 0.6, 0], [x + 0.18, 0.6, 0], [x + 0.18, 0.6, 0.9], [x, 0.6, 0.9]);
      g += poly("#2c3642", [-0.55, 0.6, 2.2], [0.55, 0.6, 2.2], [0.55, 0.6, 3.6], [-0.55, 0.6, 3.6]);
      const [fx, fy] = P(0, 0.6, 2.35);
      g += `<g transform="translate(${fx} ${fy}) scale(1.4)"><path class="ut-flame" d="M0 0c-6 0-8-4-8-7.5 0-4 4-6 5-10.5 1.5 3 1 5 3 6.5 1-1.6 1.2-3 1-4.5 3 2.5 5 5 5 8.5 0 4-2.5 8-6 8Z"/>`
        + '<path class="ut-flame core" d="M0 0c-2.5 0-3.4-1.8-3.4-3.3 0-1.8 1.8-3 2.6-4.8 1 1.6 4.2 3 4.2 5 0 1.7-1.4 3.1-3.4 3.1Z"/></g>';
    } else {
      // A water tank with a gauge of today's use, and a tap.
      g += box(-1.0, -0.8, 2.0, 1.6, 3.4, "#eef6fb", "#dbe9f2", "#c3d6e4");
      const level = clamp(share, 0, 1) * 3.0;
      g += poly("color-mix(in srgb, var(--sfc-water) 70%, #ffffff)", [-0.8, 0.8, 0.2], [0.8, 0.8, 0.2], [0.8, 0.8, 0.2 + level], [-0.8, 0.8, 0.2 + level]);
      g += poly("#9aa6b2", [1.0, 0.1, 1.2], [1.6, 0.1, 1.2], [1.6, 0.4, 1.2], [1.0, 0.4, 1.2]);
      const [dx, dy] = P(1.55, 0.25, 0.75);
      g += `<path class="ut-drop" d="M${dx} ${dy - 10}c-2.3 3.7-4.6 6.3-4.6 8.9a4.6 4.6 0 0 0 9.2 0c0-2.6-2.3-5.2-4.6-8.9Z"/>`;
    }
    return `<svg class="ut-art iso" viewBox="0 0 200 140" aria-hidden="true">${g}</svg>`;
  }
  if (family === "ring") {
    // Today's use as a glowing ring against the usual day.
    const r = 52;
    const len = 2 * Math.PI * r * 0.78;
    const done = clamp(share, 0, 1.25) / 1.25 * len;
    return `<div class="ut-art ring"><svg viewBox="0 0 140 140" aria-hidden="true">
      <circle class="ut-ring-track" cx="70" cy="70" r="${r}" stroke-dasharray="${len.toFixed(1)} 999" transform="rotate(130 70 70)"/>
      <circle class="ut-ring" cx="70" cy="70" r="${r}" stroke-dasharray="${done.toFixed(1)} 999" transform="rotate(130 70 70)"/>
      <circle class="ut-ring-mark" cx="70" cy="70" r="${r}" stroke-dasharray="1.5 999" stroke-dashoffset="${(-len / 1.25).toFixed(1)}" transform="rotate(130 70 70)"/>
    </svg>${icon}</div>`;
  }
  return `<div class="ut-art ${family}">${icon}</div>`;
}

// Today's hours as a small line, for Paper's headline.
function utilitySparkline(u) {
  const max = Math.max(0.001, ...u.usualHour.filter(isNum), ...u.hours.filter(isNum));
  const n = u.hours.length;
  const pts = (list) => list.map((v, h) => (isNum(v) ? `${((h + 0.5) * (240 / n)).toFixed(1)},${(40 - (v / max) * 36).toFixed(1)}` : null)).filter(Boolean).join(" ");
  return `<svg class="ut-spark" viewBox="0 0 240 42" preserveAspectRatio="none" aria-hidden="true">
    <polyline class="usual" points="${pts(u.usualHour)}"/><polyline class="today" points="${pts(u.hours)}"/></svg>`;
}

// Today's hours against the usual ones (dashed), or the days' totals
// against a usual day.
function utilityChartHtml(m, u) {
  const { t, locale } = m;
  const W = 1000;
  const H = 300;
  const daily = u.period !== "today";
  const bars = daily ? u.days.map((d) => d.value) : u.hours;
  const usual = daily ? u.days.map(() => u.usualDay) : u.usualHour;
  if (!bars.some((v) => isNum(v) && v > 0)) return `<div class="sfc-chart-empty">${escapeHtml(t.chartEmpty)}</div>`;
  const max = Math.max(0.01, ...bars.filter(isNum), ...usual.filter(isNum));
  const step = niceStep(max, 4);
  const top = Math.ceil(max / step) * step;
  const y = (v) => H - (v / top) * H;
  const n = bars.length;
  const gw = W / n;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  const now = Date.now();
  // The usual line in steps, broken where it is unknown.
  const runs = [];
  let run = [];
  usual.forEach((v, i) => {
    if (!isNum(v)) { if (run.length) runs.push(run); run = []; return; }
    run.push(`${(i * gw).toFixed(1)},${y(v).toFixed(1)} ${((i + 1) * gw).toFixed(1)},${y(v).toFixed(1)}`);
  });
  if (run.length) runs.push(run);
  const svg = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      ${ticks.map((v) => `<line class="sfc-gridline ${v === 0 ? "zero" : ""}" x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" />`).join("")}
      ${bars.map((v, i) => {
        if (!isNum(v) || v <= 0) return "";
        const current = daily ? i === n - 1 : u.hourAt[i] <= now && u.hourAt[i] + 3600000 > now;
        return `<rect class="sfc-bar ${u.kind} ${current ? "now" : ""}" x="${(i * gw + gw * 0.14).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(gw * 0.72).toFixed(1)}" height="${(H - y(v)).toFixed(1)}" />`;
      }).join("")}
      ${runs.map((r) => `<polyline class="ut-usual" points="${r.join(" ")}"/>`).join("")}
    </svg>`;
  const digits = step < 0.1 ? 2 : step < 1 ? 1 : 0;
  const unit = u.unit;
  const xs = daily
    ? u.days.map((d, i) => {
      const text = n <= 7 ? d.start.toLocaleDateString(locale, { weekday: "short" })
        : n <= 62 ? ((n - 1 - i) % 7 === 0 ? d.start.toLocaleDateString(locale, { day: "numeric", month: "numeric" }) : "")
        : d.start.getDate() === 1 ? d.start.toLocaleDateString(locale, { month: "short" }) : "";
      return text ? `<span style="left:${(((i + 0.5) / n) * 100).toFixed(2)}%;transform:translateX(-50%)">${escapeHtml(text)}</span>` : "";
    }).join("")
    : [0, 6, 12, 18, 24].map((h) => axisLabel(h / 24, formatClock(new Date(2000, 0, 1, h % 24), locale))).join("");
  return chartFrame(
    [[u.kind, daily ? t.utilityPerDay : t.periodToday], ["usual", t.utilityUsual]].filter(([kind]) => kind !== "usual" || usual.some(isNum)),
    svg,
    ticks.map((v) => `<span class="sfc-ylabel" style="top:${((y(v) / H) * 100).toFixed(2)}%">${escapeHtml(`${formatNumber(v, locale, digits)} ${unit}`)}</span>`).join(""),
    xs,
    "",
    new Set()
  );
}

const UTILITY_PERIODS = ["today", "7d", "30d", "billing"];

function renderUtility(m, u) {
  const { t, locale } = m;
  const family = UTILITY_FAMILY[m.theme] || "ring";
  const label = t[`utility_${u.kind}`];
  const currency = m.config.currency ?? t.currency;
  const money = (v) => (isNum(v) ? `${formatNumber(v, locale, 2)} ${currency}` : "—");
  const head = `
    <div class="ut-head">
      <div><h1>${escapeHtml(label)}</h1><span class="ut-sub">${escapeHtml(m.name)}</span></div>
      <span class="ut-clock">${escapeHtml(clockText(m))}</span>
    </div>`;
  if (u.loading) {
    return `<div class="ut-page ut-${u.kind} fam-${family}">${head}<div class="sfc-chart-empty ut-wait">${escapeHtml(t.chartLoading)}</div></div>`;
  }
  const share = isNum(u.usualDay) && u.usualDay > 0 ? u.today / u.usualDay : null;
  const delta = isNum(u.usualByNow) && u.usualByNow > 0 ? ((u.today - u.usualByNow) / u.usualByNow) * 100 : null;
  const deltaText = isNum(delta)
    ? fill(Math.abs(delta) < 3 ? t.utilityAsUsual : delta < 0 ? t.utilityLess : t.utilityMore, { pct: formatPercent(Math.abs(delta), locale) }) : "";
  const big = u.unit === "L" && u.today >= 1000;
  const daily = u.period !== "today";
  const periodName = { today: t.periodToday, "7d": t.utilityLast7, "30d": t.utilityLast30, billing: t.periodBilling }[u.period];
  const versus = isNum(u.prevTotal) && u.prevTotal > 0 ? ((u.total - u.prevTotal) / u.prevTotal) * 100 : null;
  const stats = [
    [u.kind, fill(t.utilityTotal, { period: periodName.toLowerCase() }), utilityAmount(u, daily ? u.total : u.today, locale)],
    isNum(daily ? u.totalCost : u.cost) && ["money", t.utilityCost, money(daily ? u.totalCost : u.cost)],
    daily ? ["avg", t.utilityAverage, utilityAmount(u, u.average, locale)]
      : u.peak && ["peak", t.utilityPeak, `${formatClock(new Date(u.peak.at), locale)} · ${utilityAmount(u, u.peak.value, locale)}`],
    daily ? isNum(versus) && ["versus", t.utilityVsBefore, `${versus < 0 ? "−" : "+"}${formatPercent(Math.abs(versus), locale)}`]
      : isNum(u.usualDay) && ["usual", t.utilityUsualDay, utilityAmount(u, u.usualDay, locale)],
    isNum(u.meter) && ["meter", t.utilityMeter, `${formatNumber(u.meter, locale, u.meter >= 1000 ? 1 : 2)} ${u.meterUnit}`],
    isNum(u.price) && ["price", t.utilityPrice, `${formatNumber(u.price, locale, u.price < 1 ? 3 : 2)} ${currency}/${u.priceUnit}`],
  ].filter(Boolean);
  const now = `
    <div class="ut-now">
      <small>${escapeHtml(fill(t.utilityToday, { name: label }))}</small>
      <b>${escapeHtml(formatNumber(big ? u.today / 1000 : u.today, locale, big ? 2 : u.digits))}<u>${escapeHtml(big ? "m³" : u.unit)}</u></b>
      ${deltaText ? `<span class="ut-delta ${Math.abs(delta) < 3 ? "" : delta < 0 ? "less" : "more"}">${escapeHtml(deltaText)}</span>` : ""}
      ${isNum(u.cost) ? `<span class="ut-cost">${escapeHtml(fill(t.utilityCostToday, { cost: money(u.cost) }))}</span>` : ""}
      ${family === "paper" ? utilitySparkline(u) : ""}
      ${isNum(share) ? `<div class="ut-daybar"><i style="width:${(clamp(share, 0, 1) * 100).toFixed(1)}%"></i></div>
      <em>${escapeHtml(fill(t.utilityOfUsual, { pct: formatPercent(share * 100, locale), usual: utilityAmount(u, u.usualDay, locale) }))}</em>` : ""}
    </div>`;
  const scale = Math.max(0.001, ...u.usualHour.filter(isNum), ...u.hours.filter(isNum));
  const lcarsBars = family === "lcars" ? `
    <div class="ut-lcars-bars">${u.hours.map((v, h) => `<i class="${isNum(v) ? "" : "ahead"}" style="--v:${(((v || 0) / scale) * 100).toFixed(1)}%;--u:${(((u.usualHour[h] || 0) / scale) * 100).toFixed(1)}%"></i>`).join("")}</div>` : "";
  return `
    <div class="ut-page ut-${u.kind} fam-${family}">
      ${head}
      <div class="ut-hero" data-entity="${escapeHtml(u.entityId)}">
        ${utilityArt(family, u, share || 0)}
        ${now}
      </div>
      ${lcarsBars}
      <div class="sfc-sections">
        <section class="sfc-section sfc-energy ut-chart">
          <div class="sfc-head"><div><span class="sfc-kicker">${escapeHtml(u.unit)}</span><h3>${escapeHtml(fill(t.utilityUse, { name: label }))}</h3></div></div>
          <div class="sfc-tabs" role="radiogroup" aria-label="${escapeHtml(label)}">
            ${UTILITY_PERIODS.filter((p) => p !== "billing" || u.billing).map((p) => `<button type="button" role="radio" class="sfc-tab ${u.period === p ? "on" : ""}" aria-checked="${u.period === p}" data-utility-period="${p}">${escapeHtml({ today: "24H", "7d": "7D", "30d": "30D", billing: t.periodBillingShort }[p])}</button>`).join("")}
          </div>
          <div class="sfc-chart">${utilityChartHtml(m, u)}</div>
          <div class="sfc-summary ut-stats">
            ${stats.map(([kind, name, value]) => `<div class="sfc-summary-item ${kind}"><small>${escapeHtml(name)}</small><strong>${escapeHtml(value)}</strong></div>`).join("")}
          </div>
        </section>
      </div>
    </div>`;
}

// The utility pages' look: shared layout on the theme's own colours and
// fonts, then each family's drawing, then each theme's gas and water colours.
const UTILITY_CSS = `
  .sfc { --sfc-gas: #ee7b1f; --sfc-water: #1e96d4; }
  .sfc.dark { --sfc-gas: #ff9a3d; --sfc-water: #42b8f0; }
  .theme-aurora, .theme-galaxy { --sfc-gas: #ff9e4a; --sfc-water: #3fd3ff; }
  .theme-atlantis, .theme-reactor, .theme-gate { --sfc-gas: #ffb347; --sfc-water: #4fd8ff; }
  .theme-expanse { --sfc-gas: #ff8c42; --sfc-water: #5ec8e5; }
  .theme-foundation { --sfc-gas: #e8a446; --sfc-water: #8cc4d8; }
  .theme-lcars { --sfc-gas: #ff9966; --sfc-water: #99ccff; }
  .theme-paper { --sfc-gas: #b4531f; --sfc-water: #1f6f9b; }
  .ut-gas { --ut: var(--sfc-gas); } .ut-water { --ut: var(--sfc-water); }
  .sfc-utiltabs { display: flex; margin: 12px 16px 0; }
  .sfc-utiltabs .sfc-tab { flex: 1 1 0; }
  .ut-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; padding: 16px 16px 0; }
  .ut-head h1 { margin: 0; font-size: clamp(20px, 5cqw, 28px); font-weight: 800; line-height: 1.1; }
  .ut-sub { color: var(--sfc-muted); font-size: 12px; }
  .ut-clock { padding: 5px 10px; border-radius: 999px; background: color-mix(in srgb, var(--sfc-text) 8%, transparent); font-weight: 700; font-size: 12px; white-space: nowrap; }
  .ut-hero { display: grid; grid-template-columns: minmax(0, 44%) minmax(0, 1fr); align-items: center; gap: 8px 14px; padding: 8px 16px 14px; }
  .ut-now { display: grid; gap: 3px; min-width: 0; }
  .ut-now small { color: var(--sfc-muted); font-size: 12px; font-weight: 700; }
  .ut-now b { font-size: clamp(30px, 9cqw, 46px); font-weight: 800; line-height: 1; color: var(--ut); font-family: var(--sfc-num-font, inherit); }
  .ut-now b u { margin-left: 5px; font-size: .42em; text-decoration: none; color: var(--sfc-muted); font-weight: 700; }
  .ut-delta { font-size: 13px; font-weight: 700; }
  .ut-delta.less { color: var(--sfc-good, #1f9d55); } .ut-delta.more { color: var(--sfc-bad, #d64545); }
  .ut-cost { font-size: 12px; color: var(--sfc-muted); }
  .ut-daybar { height: 8px; margin-top: 6px; border-radius: 999px; background: var(--sfc-track, color-mix(in srgb, var(--sfc-text) 10%, transparent)); overflow: hidden; }
  .ut-daybar i { display: block; height: 100%; border-radius: inherit; background: var(--ut); }
  .ut-now em { font-style: normal; font-size: 11px; color: var(--sfc-muted); }
  .ut-icon { width: 100%; height: 100%; fill: var(--ut); }
  .ut-icon .core { fill: color-mix(in srgb, var(--ut) 35%, #fff); stroke: color-mix(in srgb, var(--ut) 35%, #fff); }
  .ut-water .ut-icon .core { fill: none; }
  .sfc-bar.gas { fill: var(--sfc-gas); } .sfc-bar.water { fill: var(--sfc-water); }
  .sfc-bar.now { opacity: .55; }
  .ut-usual { fill: none; stroke: var(--sfc-text); stroke-width: 1.5; stroke-dasharray: 5 5; opacity: .5; vector-effect: non-scaling-stroke; }
  .sfc-legend .gas i { background: var(--sfc-gas); } .sfc-legend .water i { background: var(--sfc-water); }
  .sfc-legend .usual i { height: 0; border-top: 2px dashed currentColor; background: none; opacity: .6; }
  .ut-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ut-stats .sfc-summary-item.gas strong, .ut-stats .sfc-summary-item.water strong { color: var(--ut); }
  /* Diorama and Schematic: an isometric tile in the utility's colour. */
  .ut-art.iso { width: 100%; height: auto; overflow: visible; }
  .ut-tile .top { fill: color-mix(in srgb, var(--ut) 30%, #ffffff); }
  .ut-tile .side.l { fill: color-mix(in srgb, var(--ut) 55%, #7d8995); } .ut-tile .side.r { fill: color-mix(in srgb, var(--ut) 35%, #7d8995); }
  .sfc.dark .ut-tile .top { fill: color-mix(in srgb, var(--ut) 34%, #233041); }
  .sfc.dark .ut-tile .side.l { fill: color-mix(in srgb, var(--ut) 55%, #0a1017); } .sfc.dark .ut-tile .side.r { fill: color-mix(in srgb, var(--ut) 35%, #0a1017); }
  .ut-flame { fill: #ff8a1f; } .ut-flame.core { fill: #ffd166; }
  .ut-flame { transform-box: fill-box; transform-origin: 50% 100%; animation: ut-flicker 1.6s ease-in-out infinite alternate; }
  @keyframes ut-flicker { from { transform: scaleY(.92) scaleX(1.03); } to { transform: scaleY(1.06) scaleX(.97); } }
  .ut-drop { fill: var(--sfc-water); animation: ut-drip 2.4s ease-in infinite; }
  @keyframes ut-drip { 0%, 40% { transform: translateY(0); opacity: 1; } 90% { transform: translateY(14px); opacity: 0; } 100% { opacity: 0; } }
  .no-anim .ut-flame, .no-anim .ut-drop { animation: none; }
  /* The dark themes: a glowing ring of today against a usual day. */
  .ut-art.ring { position: relative; width: min(100%, 150px); aspect-ratio: 1; justify-self: center; }
  .ut-art.ring svg { width: 100%; height: 100%; overflow: visible; }
  .ut-ring-track { fill: none; stroke: color-mix(in srgb, var(--sfc-text) 12%, transparent); stroke-width: 7; stroke-linecap: round; }
  .ut-ring { fill: none; stroke: var(--ut); stroke-width: 7; stroke-linecap: round; filter: drop-shadow(0 0 6px var(--ut)); }
  .ut-ring-mark { fill: none; stroke: var(--sfc-text); stroke-width: 12; opacity: .6; }
  .ut-art.ring .ut-icon { position: absolute; left: 32%; top: 30%; width: 36%; height: 36%; filter: drop-shadow(0 0 8px var(--ut)); }
  /* LCARS: a coloured block with the icon, and today's hours as bars. */
  .ut-art.lcars { display: grid; place-items: center; height: 110px; border-radius: 40px 0 0 40px; background: var(--ut); }
  .ut-art.lcars .ut-icon { width: 54px; height: 54px; fill: #000; }
  .ut-art.lcars .ut-icon .core { fill: var(--ut); stroke: var(--ut); }
  .theme-lcars .ut-page u, .theme-lcars .ut-stats strong { text-transform: none; }
  .theme-lcars .ut-head h1 { text-transform: uppercase; letter-spacing: .08em; color: var(--ut); }
  .ut-lcars-bars { display: flex; align-items: flex-end; gap: 3px; height: 60px; margin: 0 16px 14px; }
  .ut-lcars-bars i { position: relative; flex: 1; height: 100%; }
  .ut-lcars-bars i::before { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: var(--u); border-radius: 3px 3px 0 0; background: #333; }
  .ut-lcars-bars i::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: var(--v); border-radius: 3px 3px 0 0; background: var(--ut); }
  .ut-lcars-bars i.ahead::after { display: none; }
  /* Paper: an editorial figure with a small icon and today's line. */
  .fam-paper .ut-hero { grid-template-columns: 54px minmax(0, 1fr); align-items: start; }
  .ut-art.paper { width: 48px; height: 48px; margin-top: 18px; }
  .fam-paper .ut-now b { font-family: var(--sfc-font); font-weight: 600; letter-spacing: -.02em; }
  .ut-spark { width: 100%; height: 42px; margin-top: 4px; }
  .ut-spark polyline { fill: none; stroke-width: 1.5; vector-effect: non-scaling-stroke; }
  .ut-spark .usual { stroke: var(--sfc-muted); stroke-dasharray: 3 3; } .ut-spark .today { stroke: var(--ut); stroke-width: 2.2; }
  .fam-paper .ut-daybar { display: none; }
  /* A wide card: today on the left, larger, the chart and figures beside it. */
  @container (min-width: 720px) {
    .ut-page { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); grid-template-rows: auto auto 1fr; align-items: start; column-gap: 4px; }
    .ut-head { grid-column: 1 / -1; }
    .ut-hero { grid-column: 1; grid-template-columns: minmax(0, 1fr); justify-items: center; gap: 14px; padding: 18px 20px 20px; }
    .ut-hero .ut-now { width: 100%; max-width: 360px; }
    .ut-now b { font-size: clamp(40px, 6cqw, 64px); }
    .ut-art.iso { max-width: 380px; }
    .ut-art.ring { width: min(100%, 230px); }
    .ut-art.lcars { width: 100%; height: 150px; }
    .ut-art.lcars .ut-icon { width: 76px; height: 76px; }
    .ut-lcars-bars { grid-column: 1; height: 90px; }
    .fam-paper .ut-hero { grid-template-columns: 64px minmax(0, 1fr); justify-items: stretch; }
    .ut-art.paper { width: 60px; height: 60px; }
    .ut-page > .sfc-sections { grid-column: 2; grid-row: 2 / span 2; padding-top: 12px; }
    .ut-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
`;
