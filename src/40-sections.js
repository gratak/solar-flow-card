
const MINI_ICONS = {
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="m3 11 9-8 9 8v10h-6v-6H9v6H3z"/></svg>',
  import: '<svg viewBox="0 0 24 24"><path d="M4 12h14M13 7l5 5-5 5M4 5v14"/></svg>',
  export: '<svg viewBox="0 0 24 24"><path d="M20 12H6M11 7l-5 5 5 5M20 5v14"/></svg>',
  charge: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 2h6M12 8v8M8 12h8"/></svg>',
  discharge: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 2h6M8 12h8"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="m13 2-8 12h6l-1 8 9-13h-6z"/></svg>',
  chip: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
  phase: '<svg viewBox="0 0 24 24"><path d="M2 12c2.5-6 5-6 7.5 0s5 6 7.5 0 3.5-4 5-2"/></svg>',
  panel: '<svg viewBox="0 0 24 24"><path d="M4 5h16l-2 10H2z"/><path d="M8 5 6.5 15M14 5l-1 10M3 10h16M11 15v4M7 19h8"/></svg>',
};

const TILE_DEFS = [
  ["solar", "sun", "pvProduction"],
  ["load", "home", "consumption"],
  ["gridImport", "import", "gridImport"],
  ["gridExport", "export", "gridExport"],
  ["charge", "charge", "batteryCharge"],
  ["discharge", "discharge", "batteryDischarge"],
];

function periodLabels(t) {
  return {
    today: ["24H", t.periodToday],
    "3d": ["3D", t.period3d],
    "7d": ["7D", t.period7d],
    month: [t.periodMonthShort, t.periodMonth],
    last_month: [t.periodLastMonthShort, t.periodLastMonth],
    billing: [t.periodBillingShort, t.periodBilling],
    year: [t.periodYearShort, t.periodYear],
    all: [t.periodAllShort, t.periodAll],
  };
}

function tabsHtml(m) {
  const labels = periodLabels(m.t);
  // A single period has nothing to choose from: no tabs (#151).
  if (m.periods.length < 2) return browseHtml(m);
  return `
    <div class="sfc-tabs ${m.periods.length > 5 ? "many" : ""}" style="--sfc-tab-cols: ${Math.ceil(m.periods.length / 2)}"
      role="radiogroup" aria-label="${escapeHtml(m.t.energy)}">
      ${m.periods.map((period) => `
        <button type="button" role="radio" class="sfc-tab ${period === m.period ? "on" : ""}"
          aria-checked="${period === m.period}" title="${escapeHtml(labels[period][1])}"
          data-period="${period}">${escapeHtml(labels[period][0])}</button>`).join("")}
    </div>
    ${browseHtml(m)}`;
}

// The arrows under the tabs: the period before, the dates shown (a click
// returns to the current period) and the period after.
function browseHtml(m) {
  const b = m.browse;
  if (!b) return "";
  const latest = b.offset === 0;
  return `
    <div class="sfc-browse">
      <button type="button" data-browse="1" aria-label="${escapeHtml(m.t.browseBack)}" title="${escapeHtml(m.t.browseBack)}">‹</button>
      <button type="button" class="sfc-browse-label ${latest ? "" : "past"}" data-browse="now" ${latest ? "disabled" : `title="${escapeHtml(m.t.browseNow)}"`}>${escapeHtml(b.label)}</button>
      <button type="button" data-browse="-1" ${latest ? "disabled" : ""} aria-label="${escapeHtml(m.t.browseForward)}" title="${escapeHtml(m.t.browseForward)}">›</button>
    </div>`;
}

function tilesHtml(m) {
  return `
    <div class="sfc-tiles">
      ${TILE_DEFS.filter(([name]) => (m.config.showSolar || name !== "solar") && (m.config.showBattery || (name !== "charge" && name !== "discharge"))).map(([name, icon, label]) => {
        const entityId = m.ids.energy[name];
        // Without its own sensor (e.g. consumption worked out from the others)
        // a value shows as usual, it just has nothing to open.
        const computed = !entityId && isNum(m.totals[name]);
        return `
          <button class="sfc-tile ${name}${computed ? " computed" : ""}" ${entityId ? `data-entity="${escapeHtml(entityId)}"` : `disabled${computed ? ` title="${escapeHtml(m.t.computedHint)}"` : ""}`}>
            <span class="sfc-tile-icon">${MINI_ICONS[icon]}</span>
            <span class="sfc-tile-copy">
              <small>${escapeHtml(m.t[label])}</small>
              <strong>${escapeHtml(m.energyLoading && !isNum(m.totals[name]) ? "…" : formatEnergy(m.totals[name], m.locale))}</strong>
            </span>
          </button>`;
      }).join("")}
    </div>`;
}

// Payback: the share of the system's cost the savings have paid back.
function paybackHtml(m) {
  const p = m.payback;
  if (!p) return "";
  const { t, locale } = m;
  const money = (v) => `${formatNumber(v, locale, 0)} ${m.config.currency ?? t.currency}`.trim();
  const note = p.done ? t.paybackDone : p.at ? fill(t.paybackAt, { date: p.at.toLocaleDateString(locale, { month: "long", year: "numeric" }) }) : "";
  return `
    <div class="sfc-payback ${p.done ? "done" : ""}">
      <div><small>${escapeHtml(t.paybackTitle)}</small><strong>${escapeHtml(formatPercent(p.share, locale))}</strong></div>
      <span class="sfc-pvf-bar"><i style="width:${p.share.toFixed(1)}%"></i></span>
      <em>${escapeHtml(fill(t.paybackOf, { saved: money(p.saved), cost: money(p.cost) }))}${note ? ` · ${escapeHtml(note)}` : ""}</em>
    </div>`;
}

function summaryHtml(m) {
  if (!m.summary.length) return paybackHtml(m);
  return `${paybackHtml(m)}
    <div class="sfc-summary">
      ${m.summary.map(([kind, label, value]) => `
        <div class="sfc-summary-item ${kind}">
          <small>${escapeHtml(label)}</small>
          <strong>${escapeHtml(value)}</strong>
        </div>`).join("")}
    </div>`;
}

function energySectionHtml(m, { title = true } = {}) {
  if (!m.config.showEnergy) return "";
  const [kicker, current] = periodLabels(m.t)[m.period];
  // An earlier period is named by its dates.
  const label = m.browse?.offset ? m.browse.label : current;
  const hint = m.period === "all" && m.since ? fill(m.t.since, { date: m.since }) : "";
  // `energy_title: false`: no heading, for a compact card (#151).
  return `
    <section class="sfc-section sfc-energy">
      ${title && m.config.energy_title !== false ? `
        <div class="sfc-head">
          <div><span class="sfc-kicker">${escapeHtml(kicker)}</span><h3>${escapeHtml(label)}</h3></div>
          ${hint ? `<span class="sfc-hint">${escapeHtml(hint)}</span>` : ""}
        </div>` : ""}
      ${tabsHtml(m)}
      ${m.config.showChart ? chartHtml(m) : ""}
      ${tilesHtml(m)}
      ${summaryHtml(m)}
    </section>`;
}

// "Next 24 h: full around 12:40 · lowest 35% around 06:00".
function batteryDayText(f, t, locale) {
  const d = f.day;
  const parts = [
    d.fullAt && fill(t.dayFull, { time: formatWhen(d.fullAt, locale) }),
    d.reserveAt ? fill(t.dayReserve, { soc: formatNumber(f.minSoc, locale, 0), time: formatWhen(d.reserveAt, locale) })
      : d.low.soc < f.soc - 1 && fill(t.dayLow, { soc: formatNumber(d.low.soc, locale, 0), time: formatWhen(new Date(d.low.at), locale) }),
  ].filter(Boolean);
  return `${t.dayAhead} ${parts.length ? parts.join(" · ") : fill(t.dayHolds, { soc: formatNumber(d.points[d.points.length - 1].soc, locale, 0) })}`;
}

function forecastHtml(m) {
  const f = m.forecast;
  if (!m.config.showForecast || f.capacity === null || !isNum(f.soc)) return "";
  const { t, locale } = m;
  let headline = t.holding;
  let detail = "";
  if (f.mode === "charging") {
    headline = fill(t.fullIn, { d: formatDuration(f.hours, t) });
    detail = fill(t.fullAt, { time: formatWhen(f.at, locale) });
  } else if (f.mode === "discharging") {
    headline = fill(t.lastsFor, { d: formatDuration(f.hours, t) });
    detail = fill(t.lastsUntil, { time: formatWhen(f.at, locale), soc: formatNumber(f.minSoc, locale, 0) });
  } else if (f.slow) {
    headline = f.slow === "charging" ? t.slowCharge : t.slowDischarge;
    detail = t.slowDetail;
  }
  return `
    <section class="sfc-section sfc-forecast" ${m.ids.live.soc ? `data-entity="${escapeHtml(m.ids.live.soc)}"` : ""}>
      <span class="sfc-forecast-icon">${MINI_ICONS.charge}</span>
      <div class="sfc-forecast-copy">
        <small>${escapeHtml(t.batteryForecast)}</small>
        <strong>${escapeHtml(headline)}</strong>
        ${detail ? `<em>${escapeHtml(detail)}</em>` : ""}
        ${f.day ? `<em class="sfc-forecast-day">${escapeHtml(batteryDayText(f, t, locale))}</em>` : ""}
      </div>
      <b class="sfc-forecast-stored">${escapeHtml(fill(t.storedOf, { kwh: formatEnergy(f.stored, locale), cap: formatEnergy(f.capacity, locale) }))}</b>
      <div class="sfc-forecast-bar" aria-hidden="true"><i style="width:${f.soc}%"></i><b style="left:${f.minSoc}%"></b></div>
    </section>`;
}

// Virtual storage (#43): this hour's export minus import, reset at every
// full hour, for tariffs that balance per hour.
function virtualStorageHtml(m) {
  const v = m.virtualStorage;
  if (!v) return "";
  const { t, locale } = m;
  const value = v.value;
  const state = !isNum(value) ? "" : value > 0.0005 ? "surplus" : value < -0.0005 ? "deficit" : "";
  const shown = isNum(value) ? `${value > 0.0005 ? "+" : value < -0.0005 ? "−" : ""}${formatEnergy(Math.abs(value), locale)}` : "—";
  const day = v.day ? fill(t.vsDay, { h: formatNumber(v.day.surplusHours, locale, 0), kwh: formatEnergy(v.day.balanced, locale) }) : "";
  return `
    <section class="sfc-section sfc-vstore ${state}" ${v.entityId ? `data-entity="${escapeHtml(v.entityId)}"` : ""}>
      <span class="sfc-forecast-icon">${MINI_ICONS.charge}</span>
      <div class="sfc-forecast-copy">
        <small>${escapeHtml(t.vsTitle)}</small>
        <strong>${escapeHtml(state === "deficit" ? t.vsDeficit : v.deficit || !state ? t.vsNone : t.vsSurplus)}</strong>
        ${day ? `<em>${escapeHtml(day)}</em>` : ""}
      </div>
      <b class="sfc-forecast-stored sfc-vstore-value">${escapeHtml(shown)}</b>
      <div class="sfc-forecast-bar" aria-hidden="true"><i style="width:${v.progress.toFixed(1)}%"></i></div>
      <span class="sfc-vstore-reset">${escapeHtml(fill(t.vsResetsIn, { m: formatNumber(v.minutesLeft, locale, 0) }))}</span>
    </section>`;
}

// PV forecast: today and the next days as bars, today's with what is
// already produced.
function pvForecastHtml(m) {
  const f = m.pvForecast;
  if (!f || !m.config.showSolar) return "";
  const { t, locale } = m;
  const max = Math.max(0.1, ...f.days.map((d) => Math.max(d.value, isNum(d.high) ? d.high : 0)), isNum(f.produced) ? f.produced : 0);
  const pct = (v) => clamp((v / max) * 100, 0, 100).toFixed(1);
  const hint = pvForecastNote(m);
  const open = m.pvDetail ? m.pvDetail.date.getTime() : null;
  return `
    <section class="sfc-section sfc-pvf">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${MINI_ICONS.sun}</span><h3>${escapeHtml(t.pvForecastTitle)}</h3></div>
        ${hint ? `<span class="sfc-hint">${escapeHtml(hint)}</span>` : ""}
      </div>
      <div class="sfc-pvf-days">
        ${f.days.map((d) => {
          const done = d.today && isNum(f.produced) ? clamp((f.produced / max) * 100, 0, 100) : 0;
          const ranged = isNum(d.low) && isNum(d.high);
          const range = ranged ? fill(t.pvRange, { low: formatEnergy(d.low, locale), high: formatEnergy(d.high, locale) }) : "";
          const title = d.today && isNum(f.produced) ? fill(t.pvProducedOf, { done: formatEnergy(f.produced, locale), total: formatEnergy(d.value, locale) }) : formatEnergy(d.value, locale);
          return `
          <button class="sfc-pvf-day ${d.today ? "today" : ""} ${d.hourly ? "hourly" : ""} ${open === d.date.getTime() ? "open" : ""}" ${d.hourly ? `data-pvf-day="${d.date.getTime()}" aria-expanded="${open === d.date.getTime()}"` : d.entityId ? `data-entity="${escapeHtml(d.entityId)}"` : ""}
            title="${escapeHtml(range ? `${title} · ${range}` : title)}">
            <small>${escapeHtml(d.today ? t.periodToday : d.date.toLocaleDateString(locale, { weekday: "short", day: "numeric" }))}</small>
            <span class="sfc-pvf-bar"><i style="width:${pct(d.value)}%"></i>${done ? `<b style="width:${done.toFixed(1)}%"></b>` : ""}${ranged ? `<u style="left:${pct(d.low)}%;width:${(pct(d.high) - pct(d.low)).toFixed(1)}%"></u>` : ""}</span>
            <strong>${escapeHtml(formatEnergy(d.value, locale))}</strong>
          </button>`;
        }).join("")}
      </div>
      ${pvHoursHtml(m)}
      ${isNum(f.produced) && isNum(f.total) ? `<p class="sfc-panels-note">${escapeHtml(fill(t.pvProducedOf, { done: formatEnergy(f.produced, locale), total: formatEnergy(f.total, locale) }))}</p>` : ""}
    </section>`;
}

// The sun around the house (#222): a compass with the house turned the way
// it stands, today's path of the sun over it (solid where it has been,
// dashed where it is going), sunrise and sunset on the horizon and the sun
// now. Beside it the times, the day's length and what the light gives.
function sunHtml(m) {
  const s = m.sun;
  if (!s) return "";
  const { t, locale } = m;
  const C = 100;
  const R = 70;
  const xy = (az, el) => {
    const r = (R * (90 - clamp(el, 0, 90))) / 90;
    const a = (az * Math.PI) / 180;
    return [C + r * Math.sin(a), C - r * Math.cos(a)];
  };
  const pts = (list) => list.map((p) => xy(p.az, p.el).map((v) => v.toFixed(1)).join(",")).join(" ");
  const day = s.day;
  const done = day ? day.path.filter((p) => p.at <= s.at) : [];
  const ahead = day ? day.path.filter((p) => p.at >= s.at) : [];
  if (done.length && ahead.length && s.now.up) {
    done.push({ az: s.now.az, el: s.now.el });
    ahead.unshift({ az: s.now.az, el: s.now.el });
  }
  const deg = (v) => `${formatNumber(v, locale, 0)}°`;
  const compass = [[0, t.sunN], [90, t.sunE], [180, t.sunS], [270, t.sunW]].map(([az, label]) => {
    const a = (az * Math.PI) / 180;
    return `<text x="${(C + 88 * Math.sin(a)).toFixed(1)}" y="${(C - 88 * Math.cos(a) + 3.5).toFixed(1)}">${escapeHtml(label)}</text>`;
  }).join("");
  // The house: its front (the side facing `orientation`) drawn thicker.
  const turn = isNum(s.orientation) ? s.orientation : 0;
  const house = `
    <g class="sfc-sun-house" transform="rotate(${turn.toFixed(1)} ${C} ${C})">
      <rect x="${C - 15}" y="${C - 11}" width="30" height="22" rx="2"></rect>
      <path d="M${C - 15} ${C} L${C + 15} ${C}"></path>
      ${isNum(s.orientation) ? `<path class="front" d="M${C - 15} ${C - 11} L${C + 15} ${C - 11}"></path><path class="front" d="M${C} ${C - 15} L${C} ${C - 22}"></path>` : ""}
    </g>`;
  const marks = [day?.rise, day?.set].filter(Boolean).map((p) => {
    const [x, y] = xy(p.az, 0);
    return `<circle class="sfc-sun-horizon" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2"><title>${escapeHtml(formatClock(new Date(p.at), locale))}</title></circle>`;
  }).join("");
  const hours = (day?.hours || []).map((p) => {
    const [x, y] = xy(p.az, p.el);
    return `<circle class="sfc-sun-hour" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.6"><title>${escapeHtml(formatClock(new Date(p.at), locale))}</title></circle>`;
  }).join("");
  const [sx, sy] = xy(s.now.az, s.now.up ? s.now.el : 0);
  const sun = s.now.up
    ? `<line class="sfc-sun-ray" x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${C}" y2="${C}"></line><circle class="sfc-sun-glow" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="11"></circle><circle class="sfc-sun-now" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="6.5"></circle>`
    : `<circle class="sfc-sun-now down" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5"></circle>`;
  const svg = `
    <svg class="sfc-sun-map" viewBox="0 0 200 200" role="img" aria-label="${escapeHtml(t.sunTitle)}">
      <circle class="sfc-sun-ring" cx="${C}" cy="${C}" r="${R}"></circle>
      <circle class="sfc-sun-ring minor" cx="${C}" cy="${C}" r="${((R * 60) / 90).toFixed(1)}"></circle>
      <circle class="sfc-sun-ring minor" cx="${C}" cy="${C}" r="${((R * 30) / 90).toFixed(1)}"></circle>
      <g class="sfc-sun-compass">${compass}</g>
      ${house}
      ${ahead.length > 1 ? `<polyline class="sfc-sun-path ahead" points="${pts(ahead)}"></polyline>` : ""}
      ${done.length > 1 ? `<polyline class="sfc-sun-path" points="${pts(done)}"></polyline>` : ""}
      ${hours}${marks}${sun}
    </svg>`;
  const clock = (at) => formatClock(new Date(at), locale);
  const rows = [];
  rows.push([t.sunRise, day?.rise ? `${clock(day.rise.at)} · ${deg(day.rise.az)}` : t.sunNoRise]);
  rows.push([t.sunSet, day?.set ? `${clock(day.set.at)} · ${deg(day.set.az)}` : t.sunNoSet]);
  rows.push([t.sunNow, s.now.up ? deg(s.now.el) : t.sunBelow]);
  if (day?.top) rows.push([t.sunHigh, fill(t.sunHighAt, { el: deg(day.top.el), time: clock(day.top.at) })]);
  if (isNum(s.dayLength)) {
    const change = isNum(s.dayChange) ? Math.round(s.dayChange / 60000) : null;
    const sign = change > 0 ? "+" : change < 0 ? "−" : "±";
    const text = isNum(change) ? `${sign}${Math.abs(change)} ${t.minShort}` : "";
    rows.push([t.sunDay, `${formatDuration(s.dayLength / 3600000, t)}${text ? ` (${text})` : ""}`, null, text ? fill(t.sunDayChange, { change: text }) : ""]);
  }
  if (s.front) rows.push([t.sunFront, s.front.length ? s.front.map((r) => `${clock(r.from)}–${clock(r.to)}`).join(", ") : t.sunFrontNever]);
  if (s.irradiance) rows.push([t.sunLight, `${formatNumber(s.irradiance.value, locale, 0)} ${s.irradiance.unit}`, s.irradiance.entityId]);
  if (isNum(s.pvShare)) rows.push([t.sunPv, fill(t.sunPvShare, { pct: formatPercent(s.pvShare, locale) })]);
  const next = s.next?.length ? `
        <div class="sfc-sun-next">
          <small>${escapeHtml(t.sunNext)}</small>
          <div>${s.next.map((h) => `<span title="${escapeHtml(`${clock(h.at)} · ${formatPower(h.w, locale)}`)}"><i style="height:${clamp((h.w / s.nextMax) * 100, 2, 100).toFixed(0)}%"></i><em>${escapeHtml(String(new Date(h.at).getHours()))}</em></span>`).join("")}</div>
        </div>` : "";
  return `
    <section class="sfc-section sfc-sun">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${MINI_ICONS.sun}</span><h3>${escapeHtml(t.sunTitle)}</h3></div>
        ${s.upcoming ? `<span class="sfc-hint"${s.entityId ? ` data-entity="${s.entityId}"` : ""}>${escapeHtml(fill(s.upcoming.kind === "set" ? t.sunSetIn : t.sunRiseIn, { time: formatDuration(Math.max(0, s.upcoming.at - s.at) / 3600000, t) }))}</span>` : ""}
      </div>
      <div class="sfc-sun-body">
        ${svg}
        <div class="sfc-sun-info">
          <dl>${rows.map(([label, value, entity, title]) => `<div${entity ? ` data-entity="${escapeHtml(entity)}"` : ""}${title ? ` title="${escapeHtml(title)}"` : ""}><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
          ${next}
        </div>
      </div>
    </section>`;
}

// The day opened hour by hour (#163): each hour's forecast as a pale bar,
// the peak marked; today also what each hour produced, green above the
// forecast, red below it, in the solar colour when about as expected.
// A tap on an hour shows its figures, a hold opens the sensor (#163).
function pvHoursHtml(m) {
  const d = m.pvDetail;
  if (!d) return "";
  const { t, locale } = m;
  const max = Math.max(0.01, ...d.hours.map((r) => Math.max(r.forecast || 0, r.actual || 0)));
  const pct = (v) => clamp(((v || 0) / max) * 100, 0, 100).toFixed(1);
  const n = d.hours.length;
  const kwh = (v) => formatEnergy(v, locale);
  // Each hour's figures, shown under the chart for the hour tapped (or
  // pointed at): the hour now (today) or the peak until one is picked.
  const info = (r) => {
    const end = new Date(r.at);
    end.setHours(end.getHours() + 1);
    const time = `${formatClock(new Date(r.at), locale)}–${formatClock(end, locale)}`;
    return [fill(t.pvHourForecast, { time, kwh: isNum(r.forecast) ? kwh(r.forecast) : "—" }),
      isNum(r.actual) ? fill(t.pvHourProduced, { kwh: kwh(r.actual) }) + (r.forecast > 0.02 && r.done ? ` (${formatPercent((r.actual / r.forecast) * 100, locale)})` : "") : ""].filter(Boolean).join(" · ");
  };
  const chosen = d.hours.find((r) => r.at === m.pvHourSel) || (d.today && d.hours.find((r) => r.current)) || d.peak || d.hours[0];
  const bars = d.hours.map((r) => {
    const state = pvHourState(r);
    const cls = [state, r === d.peak && "peak", r.current && "now", !r.done && d.today && "ahead", r === chosen && "sel"].filter(Boolean).join(" ");
    return `<i class="${cls}" style="--f:${pct(r.forecast)}%;--a:${pct(r.actual)}%" data-at="${r.at}" data-hour-info="${escapeHtml(info(r))}">${isNum(r.actual) ? "<b></b>" : ""}</i>`;
  }).join("");
  const labels = d.hours.map((r, i) => {
    const hour = new Date(r.at).getHours();
    return hour % 3 ? "" : axisLabel(i / n, formatClock(new Date(r.at), locale), "");
  }).join("");
  const day = d.today ? t.periodToday : d.date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const peak = d.peak ? fill(t.pvPeak, { time: formatClock(new Date(d.peak.at), locale), power: formatPower(d.peak.forecast * 1000, locale) }) : "";
  const soFar = isNum(d.expected) && d.expected > 0.05 ? fill(t.pvSoFar, { done: kwh(d.produced), expected: kwh(d.expected), pct: formatPercent((d.produced / d.expected) * 100, locale) }) : "";
  return `
      <div class="sfc-pvf-detail">
        <div class="sfc-pvf-dhead">
          <b>${escapeHtml(fill(t.pvHourly, { day }))}</b>
          ${peak ? `<span>${escapeHtml(peak)}</span>` : ""}
          <button type="button" class="sfc-pvf-close" data-pvf-day="0" title="${escapeHtml(t.pvClose)}" aria-label="${escapeHtml(t.pvClose)}">×</button>
        </div>
        <div class="sfc-pvf-hours ${d.today ? "today" : ""}" ${d.entityId ? `data-pvf-entity="${escapeHtml(d.entityId)}"` : ""}>${bars}</div>
        <div class="sfc-prices-axis">${labels}</div>
        <p class="sfc-pvf-hourinfo"><span>${escapeHtml(chosen ? info(chosen) : "")}</span>${d.entityId ? `<small>${escapeHtml(t.pvHoldHint)}</small>` : ""}</p>
        ${soFar ? `<p class="sfc-panels-note">${escapeHtml(soFar)}</p>` : ""}
        ${d.today && isNum(d.produced) ? `<div class="sfc-pvf-legend"><span class="fc">${escapeHtml(t.pvLegendForecast)}</span><span class="over">${escapeHtml(t.pvLegendOver)}</span><span class="even">${escapeHtml(t.pvLegendEven)}</span><span class="under">${escapeHtml(t.pvLegendUnder)}</span></div>` : ""}
      </div>`;
}

// What the columns show: the power now, the energy today (this week, the
// billing period) and what it cost.
function consumersHint(c, t) {
  if (!c.range || c.range === "today") return c.costs ? t.consumersHintCost : t.consumersHint;
  const period = c.range === "week" ? t.consumerRangeWeekLong : t.consumerRangeBillingLong;
  return fill(c.costs ? t.consumersHintPeriodCost : t.consumersHintPeriod, { period });
}

// Consumers: each device's power now as a bar against the home's load, its
// energy today (this week, the billing period), and what is left as "other".
function consumersHtml(m) {
  const c = m.consumers;
  if (!c) return "";
  const { t, locale } = m;
  const currency = m.config.currency ?? t.currency;
  const money = (v) => `${formatNumber(v, locale, 2)} ${currency}`;
  // What it cost today, and in the tooltip where it came from and the rate now.
  const tip = (item) => {
    if (!isNum(item.cost)) return "";
    const now = isNum(item.rate) && item.power > ACTIVE_W ? fill(t.consumerCostNow, { rate: `${money(item.rate)}/h` }) : "";
    const parts = item.real
      ? [fill(t.consumerCostGrid, { kwh: formatEnergy(item.kwhGrid, locale), cost: money(item.grid) }), fill(t.consumerCostOwn, { kwh: formatEnergy(item.kwhOwn, locale), cost: money(item.own) })]
      : [t.consumerCostTariff];
    return [...parts, now].filter(Boolean).join(" · ");
  };
  // A tap opens the device's pop-up (a hold its sensor), or with
  // `consumer_tap: more-info` the sensor right away.
  const popup = m.config.consumer_tap !== "more-info";
  const target = (item, cls) => {
    if (popup && (item.entityId || cls === "other")) return `data-consumer="${escapeHtml(item.entityId || "other")}" ${item.entityId ? `data-hold-entity="${escapeHtml(item.entityId)}"` : ""}`;
    return item.entityId ? `data-entity="${escapeHtml(item.entityId)}"` : "disabled";
  };
  const row = (item, cls = "") => `
        <button class="sfc-cons ${cls} ${isNum(item.power) && item.power > ACTIVE_W ? "on" : ""}" ${target(item, cls)} ${isNum(item.cost) ? `title="${escapeHtml(tip(item))}"` : ""}>
          <small>${escapeHtml(item.name)}</small>
          ${c.powered ? `<span class="sfc-pvf-bar"><i style="width:${isNum(item.power) ? clamp((item.power / c.scale) * 100, 0, 100).toFixed(1) : 0}%"></i></span>
          <strong>${escapeHtml(isNum(item.power) ? formatPower(item.power, locale) : "—")}</strong>` : ""}
          ${c.counted ? `<em>${escapeHtml(isNum(item.today) ? formatEnergy(item.today, locale) : "—")}${isNum(item.cost) ? `<b class="sfc-cons-cost"><i> · </i>${escapeHtml(money(item.cost))}</b>` : ""}</em>` : ""}
        </button>`;
  return `
    <section class="sfc-section sfc-consumers">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${MINI_ICONS.bolt}</span><h3>${escapeHtml(t.consumersTitle)}</h3></div>
        ${c.counted ? `<span class="sfc-hint">${escapeHtml(consumersHint(c, t))}</span>` : ""}
      </div>
      ${c.counted && c.ranges?.length > 1 ? `
      <div class="sfc-tabs sfc-cons-tabs" role="radiogroup" aria-label="${escapeHtml(t.consumersTitle)}">
        ${c.ranges.map((range) => `<button type="button" role="radio" class="sfc-tab ${range === c.range ? "on" : ""}" aria-checked="${range === c.range}"
          data-consumer-range="${range}">${escapeHtml({ today: t.consumerRangeToday, week: t.consumerRangeWeek, billing: t.consumerRangeBilling }[range])}</button>`).join("")}
      </div>` : ""}
      <div class="sfc-cons-list ${c.powered ? "" : "no-power"} ${c.counted ? "" : "no-energy"}">
        ${c.items.map((item) => row(item, item.nested ? "nested" : "")).join("")}
        ${c.other ? row({ ...c.other, name: t.consumersOther }, "other") : ""}
      </div>
    </section>`;
}

// The consumer pop-up: the device's power now, its energy and cost over the
// range chosen, where it came from, its share of the home, the hours or days
// as bars (a tap shows one) and its standby.
function consumerPopupHtml(p, t, locale, currency) {
  const money = (v) => `${formatNumber(v, locale, 2)} ${currency}`;
  // Small amounts in Wh, so a device's few watt-hours do not read 0.00 kWh.
  const energy = (v) => (Math.abs(v) < 0.995 ? `${formatNumber(v * 1000, locale, 0)} Wh` : formatEnergy(v, locale));
  const name = p.other ? t.consumersOther : p.name;
  const state = !isNum(p.power) ? "" : p.power > ACTIVE_W ? t.popupRunning : p.power >= 0.5 ? t.popupIdle : t.popupOff;
  const status = state ? `${state} · ${formatPower(p.power, locale)}` : "";
  const label = { today: t.consumerRangeToday, "7d": t.popupRange7d, "30d": t.popupRange30d, billing: t.consumerRangeBilling };
  const tabs = p.ranges.length > 1 && !p.noEnergy ? `
    <div class="sfc-tabs sfc-pop-tabs" role="radiogroup" aria-label="${escapeHtml(name)}">
      ${p.ranges.map((r) => `<button type="button" role="radio" class="sfc-tab ${r === p.range ? "on" : ""}" aria-checked="${r === p.range}" data-pop-range="${r}">${escapeHtml(label[r])}</button>`).join("")}
    </div>` : "";
  const day = (d, opts) => d.toLocaleDateString(locale, opts);
  const span = p.range === "today" ? day(p.start, { weekday: "long", day: "numeric", month: "long" })
    : `${day(p.start, { day: "numeric", month: "short" })} – ${day(p.range === "billing" && p.until ? addDays(p.until, -1) : new Date(), { day: "numeric", month: "short" })}`;
  let body = "";
  if (p.noEnergy) {
    body = `<p class="sfc-pop-note">${escapeHtml(t.popupNoEnergy)}</p>`;
  } else if (p.loading) {
    body = `<p class="sfc-pop-note">${escapeHtml(t.chartLoading)}</p>`;
  } else {
    const vs = { today: t.popupVsToday, "7d": t.popupVs7d, "30d": t.popupVs30d, billing: t.popupVsBilling }[p.range];
    const change = isNum(p.change) ? `${p.change >= 0 ? "+" : "−"}${formatNumber(Math.abs(p.change), locale, 0)}%` : null;
    const tile = (cls, value, small, note = "") => `<div class="sfc-pop-tile ${cls}"><b>${escapeHtml(value)}</b><small>${escapeHtml(small)}</small>${note ? `<em>${escapeHtml(note)}</em>` : ""}</div>`;
    const ownShare = p.cost && p.real && p.energy > 0.001 ? (p.cost.kwhOwn / p.energy) * 100 : null;
    const tiles = [
      tile("", energy(p.energy), t.popupEnergy, change ? fill(vs, { change }) : ""),
      p.cost && tile("", money(p.cost.cost), t.popupCost, p.energy > 0.01 ? `${money(p.cost.cost / p.energy)}/kWh` : ""),
      p.cost && p.real && tile("split", `${formatPercent(ownShare, locale)}`, t.popupOwn,
        `${fill(t.popupOwnKwh, { own: energy(p.cost.kwhOwn), grid: energy(p.cost.kwhGrid) })}`),
      isNum(p.homeShare) && tile("", formatPercent(p.homeShare, locale), t.popupHomeShare),
      isNum(p.perDay) && tile("", energy(p.perDay), t.popupPerDay),
    ].filter(Boolean).join("");
    // The bars: grid share below, own energy above (real cost), or the whole.
    const shown = p.bars.filter((b) => !b.future);
    const peak = Math.max(...shown.map((b) => b.total), 0.001);
    const n = p.bars.length;
    const when = (b) => {
      const d = new Date(b.at);
      return p.daily ? day(d, { weekday: "short", day: "numeric", month: "short" }) : `${formatClock(d, locale)}–${formatClock(new Date(b.at + 3600000), locale)}`;
    };
    const info = (b) => [when(b), energy(b.total), isNum(b.cost) ? money(b.cost) : ""].filter(Boolean).join(" · ");
    const bars = p.bars.map((b) => {
      if (b.future) return "<i class=\"future\"></i>";
      const h = (b.total / peak) * 100;
      if (b.total < 0.0005) return `<i data-at="${b.at}" data-info="${escapeHtml(info(b))}" class="zero ${p.sel === b.at ? "sel" : ""}"><s></s></i>`;
      const grid = isNum(b.grid) && b.total > 0 ? (b.grid / b.total) * h : null;
      return `<i data-at="${b.at}" data-info="${escapeHtml(info(b))}" class="${p.sel === b.at ? "sel" : ""}"><s style="height:${h.toFixed(1)}%">${isNum(grid) && p.real ? `<u style="height:${((grid / Math.max(h, 0.001)) * 100).toFixed(1)}%"></u>` : ""}</s></i>`;
    }).join("");
    // Under the middle of their bar.
    const under = (i, text) => `<span style="left:${(((i + 0.5) / n) * 100).toFixed(2)}%">${escapeHtml(text)}</span>`;
    const labels = p.bars.map((b, i) => {
      const d = new Date(b.at);
      if (!p.daily) return d.getHours() % 6 ? "" : under(i, formatClock(d, locale));
      const step = n > 16 ? 7 : n > 8 ? 3 : 1;
      return (n - 1 - i) % step ? "" : under(i, day(d, n > 8 ? { day: "numeric", month: "short" } : { weekday: "short" }));
    }).join("");
    const picked = p.bars.find((b) => b.at === p.sel && !b.future);
    const legend = p.real ? `<div class="sfc-pop-legend"><span class="grid">${escapeHtml(t.popupLegendGrid)}</span><span class="own">${escapeHtml(t.popupLegendOwn)}</span></div>` : "";
    const standby = p.standby ? `<p class="sfc-pop-note sfc-pop-standby">${escapeHtml(fill(isNum(p.standby.costYear) ? t.popupStandby : t.popupStandbyNoCost, {
      power: p.standby.watts < 9.95 ? `${formatNumber(p.standby.watts, locale, 1)} W` : formatPower(p.standby.watts, locale), kwh: energy(p.standby.kwhYear), cost: isNum(p.standby.costYear) ? money(p.standby.costYear) : "" }))}</p>` : "";
    // Runs (`cycles: true`): how many, on average, the last ones, an odd one.
    let cycles = "";
    const c = p.cycles;
    if (c?.loading) {
      cycles = `<div class="sfc-pop-cycles"><h4>${escapeHtml(t.popupCyclesTitle)}</h4><p class="sfc-pop-note">${escapeHtml(t.chartLoading)}</p></div>`;
    } else if (c) {
      const length = (minutes) => formatDuration(minutes / 60, t);
      const started = (at) => {
        const d = new Date(at);
        return `${d.toDateString() === new Date().toDateString() ? t.consumerRangeToday : day(d, { weekday: "short", day: "numeric", month: "short" })}, ${formatClock(d, locale)}`;
      };
      const line = (r) => `<li class="${r.flag || ""}"><span>${escapeHtml(started(r.start))}</span><span>${escapeHtml(length(r.minutes))}</span><span>${escapeHtml(energy(r.kwh))}${r.approx ? "*" : ""}</span>${isNum(r.cost) ? `<span>${escapeHtml(money(r.cost))}</span>` : "<span></span>"}</li>`;
      const avg = isNum(c.kwh) ? tile("", energy(c.kwh), t.popupCycleAverage, [isNum(c.cost) ? money(c.cost) : "", isNum(c.minutes) ? length(c.minutes) : ""].filter(Boolean).join(" · ")) : "";
      const odd = c.odd ? `<p class="sfc-pop-warn">${escapeHtml(fill(c.odd.flag === "low" ? t.popupCycleLow : t.popupCycleHigh, { when: started(c.odd.start), kwh: energy(c.odd.kwh), usual: energy(c.odd.usual) }))}</p>` : "";
      cycles = `
      <div class="sfc-pop-cycles">
        <h4>${escapeHtml(t.popupCyclesTitle)}</h4>
        ${c.running ? `<p class="sfc-pop-run">${escapeHtml(fill(t.popupCycleRunning, { time: formatClock(new Date(c.running.start), locale), duration: length(c.running.minutes), kwh: energy(c.running.kwh) }))}</p>` : ""}
        ${odd}
        <div class="sfc-pop-tiles">${tile("", String(c.count), t.popupCycleCount)}${avg}</div>
        ${c.list.length ? `<ul class="sfc-pop-runs">${c.list.map(line).join("")}</ul>` : `<p class="sfc-pop-note">${escapeHtml(t.popupCyclesNone)}</p>`}
        ${c.last ? `<p class="sfc-pop-note">${escapeHtml(fill(t.popupCycleLast, { when: started(c.last.start), duration: length(c.last.minutes), kwh: energy(c.last.kwh) }))}</p>` : ""}
        ${c.approx ? `<p class="sfc-pop-note">${escapeHtml(t.popupCyclesApprox)}</p>` : ""}
      </div>`;
    }
    body = `
      <div class="sfc-pop-tiles">${tiles}</div>
      <div class="sfc-pop-chart">
        <div class="sfc-pop-bars ${p.daily ? "days" : "hours"}">${bars}</div>
        <div class="sfc-pop-axis">${labels}</div>
        ${legend}
        <p class="sfc-pop-barinfo">${escapeHtml(picked ? info(picked) : t.popupBarHint)}</p>
      </div>
      ${cycles}
      ${standby}`;
  }
  return `
    <div class="sfc-pop-in">
      <header class="sfc-pop-head">
        <span class="sfc-pop-ic">${MINI_ICONS.bolt}</span>
        <div class="sfc-pop-title"><h3>${escapeHtml(name)}</h3>${status ? `<small>${escapeHtml(status)}</small>` : ""}</div>
        ${p.entityId ? `<button type="button" class="sfc-pop-btn" data-pop-info="${escapeHtml(p.entityId)}" title="${escapeHtml(t.popupInfo)}" aria-label="${escapeHtml(t.popupInfo)}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg></button>` : ""}
        <button type="button" class="sfc-pop-btn" data-pop-close title="${escapeHtml(t.popupClose)}" aria-label="${escapeHtml(t.popupClose)}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
      </header>
      ${tabs}
      ${p.noEnergy ? "" : `<p class="sfc-pop-span">${escapeHtml(span)}</p>`}
      ${body}
      ${!p.billingSet && !p.noEnergy ? `<p class="sfc-pop-note sfc-pop-hint">${escapeHtml(t.popupBillingHint)}</p>` : ""}
    </div>`;
}

// Energy prices by the hour, half hour or quarter hour (#187): today (and
// tomorrow once published) as bars from green (cheap) to red (dear), the
// interval now marked, the ones gone dimmed, negative prices below the line;
// with both prices from the market, the import price as a line over them.
function pricesHtml(m) {
  const c = m.priceChart;
  if (!c) return "";
  const { t, locale } = m;
  const unit = `${m.config.currency ?? t.currency}/kWh`;
  const money = (v) => `${formatNumber(v, locale, 2)} ${unit}`;
  const values = [...c.hours.map((h) => h.price), ...(c.line || []).filter(isNum)];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const top = Math.max(high, 0);
  const bottom = Math.min(low, 0);
  const range = top - bottom || 1;
  const zero = (-bottom / range) * 100;
  const first = startOfDay(new Date(c.hours[0].at)).getTime();
  const days = new Set(c.hours.map((h) => startOfDay(new Date(h.at)).getTime()));
  const n = c.hours.length;
  const labels = c.hours.map((h, i) => {
    const hour = new Date(h.at).getHours();
    if (hour % 6 || new Date(h.at).getMinutes()) return "";
    const day = startOfDay(new Date(h.at)).getTime() !== first && hour === 0 ? t.tomorrow : formatClock(new Date(h.at), locale);
    return axisLabel(i / n, day, hour % 12 ? "minor" : "");
  }).join("");
  const at = (h) => formatClock(new Date(h.at), locale);
  // The cheapest hours in a row, with the solar forecast for them if known.
  const clock = (ms, day = true) => {
    const date = new Date(ms);
    return `${!day || date.toDateString() === new Date(c.nowAt).toDateString() ? "" : `${t.tomorrow} `}${formatClock(date, locale)}`;
  };
  let windowNote = "";
  if (c.window) {
    const pv = [];
    const hour = new Date(c.window.from);
    hour.setMinutes(0, 0, 0);
    for (let at = hour.getTime(); at < c.window.to; at += 3600000) if (isNum(m.pvHours?.get(at))) pv.push(m.pvHours.get(at));
    const solar = pv.length === c.window.hours ? pv.reduce((a, b) => a + b, 0) / pv.length : null;
    windowNote = `<p class="sfc-panels-note sfc-prices-window">${escapeHtml(fill(t.pricesWindow, { n: c.window.hours, from: clock(c.window.from), to: clock(c.window.to, false), price: money(c.window.price) }))}${
      isNum(solar) && solar > ACTIVE_W ? escapeHtml(` · ${fill(t.pricesWindowPv, { power: formatPower(solar, locale) })}`) : ""}</p>`;
  }
  // The import price as a line in steps, one per bar.
  let line = "";
  if (c.line) {
    const y = (v) => (100 - ((v - bottom) / range) * 100).toFixed(2);
    const runs = [];
    let run = [];
    c.line.forEach((v, i) => {
      if (!isNum(v)) { if (run.length) runs.push(run); run = []; return; }
      run.push(`${i},${y(v)} ${i + 1},${y(v)}`);
    });
    if (run.length) runs.push(run);
    line = `<svg class="sfc-prices-line" viewBox="0 0 ${n} 100" preserveAspectRatio="none" aria-hidden="true">${runs.map((r) => `<polyline points="${r.join(" ")}"/>`).join("")}</svg>`;
  }
  return `
    <section class="sfc-section sfc-prices" data-entity="${escapeHtml(c.entityId)}">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${escapeHtml(unit)}</span><h3>${escapeHtml(t.pricesTitle)}</h3></div>
        ${isNum(c.current) ? `<span class="sfc-hint">${escapeHtml(fill(t.priceNow, { price: money(c.current) }))}</span>` : ""}
      </div>
      <div class="sfc-prices-chart ${c.step < 60 ? "fine" : ""} ${c.line ? "lined" : ""}" style="--zero:${zero.toFixed(1)}%">
        ${c.hours.map((h, i) => {
          const share = high > low ? ((h.price - low) / (high - low)) * 100 : 50;
          const newDay = i > 0 && days.size > 1 && new Date(h.at).getHours() === 0 && !new Date(h.at).getMinutes();
          const cls = [h.at < c.nowAt && "past", h.at === c.nowAt && "now", h.price < 0 && "neg", newDay && "day", c.window && h.at >= c.window.from && h.at < c.window.to && "win"].filter(Boolean).join(" ");
          // Green (cheap) through yellow to red (dear).
          const buy = c.line && isNum(c.line[i]) ? ` · ${t.pricesBuy} ${money(c.line[i])}` : "";
          return `<i class="${cls}" style="--h:${((Math.abs(h.price) / range) * 100).toFixed(1)}%;--c:hsl(${(120 - share * 1.2).toFixed(0)} 68% 47%)" title="${escapeHtml(`${at(h)} · ${c.line ? `${t.pricesSell} ` : ""}${money(h.price)}${buy}`)}"><b></b></i>`;
        }).join("")}
        ${line}
      </div>
      <div class="sfc-prices-axis">${labels}</div>
      ${c.line ? `<div class="sfc-prices-legend"><span class="sell">${escapeHtml(t.pricesSell)}</span><span class="buy">${escapeHtml(t.pricesBuy)}</span></div>` : ""}
      ${c.cheapest && c.priciest ? `<p class="sfc-panels-note">${escapeHtml(fill(t.pricesAhead, { cheap: at(c.cheapest), cheapPrice: money(c.cheapest.price), dear: at(c.priciest), dearPrice: money(c.priciest.price) }))}</p>` : ""}
      ${windowNote}
      ${c.negative.length ? `<p class="sfc-panels-note warn">${escapeHtml(fill(t.pricesNegative, { ranges: c.negative.map((r) => `${clock(r.from)}–${clock(r.to, false)}`).join(", ") }))}</p>` : ""}
    </section>`;
}

function readingLabel(key) {
  return key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/\s+/g, " ").trim();
}

// Labels for inverter readings recognised by their meaning.
const DETAIL_LABELS = { tempAc: "detailTempAc", tempDc: "detailTempDc", tempBattery: "detailTempBattery", batVoltage: "batteryVoltage", batCurrent: "batteryCurrent", batPower: "detailBatPower" };

function inverterHtml(m) {
  if (!m.inverterOpen) return "";
  const { t, locale } = m;
  const devices = m.inverter || [];
  const reading = (r) => `
    <button class="sfc-reading" data-entity="${escapeHtml(r.entityId)}">
      <small>${escapeHtml(r.kind === "voltage" ? fill(t.detailVoltage, { n: `L${r.phase}` }) : r.kind === "loadVoltage" ? fill(t.detailLoadVoltage, { n: `L${r.phase}` })
        : r.kind === "frequency" ? t.detailFrequency
          : DETAIL_LABELS[r.kind] ? `${t[DETAIL_LABELS[r.kind]]}${r.number ? ` ${r.number}` : ""}` : readingLabel(r.key))}</small>
      <b>${escapeHtml(r.text ?? `${formatNumber(r.value, locale, Math.abs(r.value) < 100 ? 1 : 0)} ${r.unit}`.trim())}</b>
    </button>`;
  const group = (title, items) => items.length ? `
    <div class="sfc-group"><h4>${escapeHtml(title)}</h4><div class="sfc-readings">${items.map(reading).join("")}</div></div>` : "";
  const content = devices.length ? devices.map((device) => `
    ${devices.length > 1 && device.serial ? `<h4 class="sfc-serial">${escapeHtml(device.serial)}</h4>` : ""}
    ${device.strings.size ? `
      <div class="sfc-group">
        <h4>${escapeHtml(t.pvStrings)}</h4>
        <div class="sfc-strings ${stringsClass(shownStrings(device, m.config).length)}">
          ${shownStrings(device, m.config).map(([index, s]) => `
            <button class="sfc-string" data-entity="${escapeHtml((s.W || s.V || s.A).entityId)}">
              <span>${escapeHtml(fill(t.stringN, { n: index }))}</span>
              <b>${escapeHtml(s.W ? formatPower(s.W.value, locale) : "—")}</b>
              <small>${escapeHtml([s.V && `${formatNumber(s.V.value, locale, 0)} V`, s.A && `${formatNumber(s.A.value, locale, 1)} A`].filter(Boolean).join(" · "))}</small>
            </button>`).join("")}
        </div>
      </div>` : ""}
    ${group(t.temperatures, device.temperatures)}
    ${group(t.batteryDetails, device.battery)}
    ${group(t.gridDetails, device.grid)}
    ${group(t.otherDetails, device.other || [])}`).join("") : `<p class="sfc-empty-note">${escapeHtml(t.noDetails)}</p>`;
  return `
    <section class="sfc-section sfc-inverter">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${MINI_ICONS.chip}</span><h3>${escapeHtml(t.inverterDetails)}</h3></div>
        ${m.config.wide ? "" : `<button type="button" class="sfc-link" data-action="inverter">${escapeHtml(t.close)}</button>`}
      </div>
      ${content}
    </section>`;
}

// The PV strings worth showing: as many as `panels_per_string` lists, else
// the ones in use while any string produces (inverters report unused inputs
// as 0 V / 0 A; at night all read zero and all are shown).
function shownStrings(device, config) {
  const strings = [...device.strings.entries()].sort((a, b) => a[0] - b[0]);
  if (Array.isArray(config.panels_per_string) && config.panels_per_string.length) return strings.slice(0, config.panels_per_string.length);
  const used = ([, s]) => (s.V?.value ?? 0) > 5 || (s.A?.value ?? 0) > 0.05 || (s.W?.value ?? 0) > ACTIVE_W;
  return strings.some(used) ? strings.filter(used) : strings;
}

// The number of string tiles, for the column counts that keep the rows even
// (no lone tile in the last row): s2, s3, s4, or s5 for five and more.
function stringsClass(count) {
  return `s${Math.min(Math.max(count, 1), 5)}`;
}

function panelsHtml(m) {
  const data = m.panels;
  if (!m.config.showPanels || !m.config.showSolar || !data) return "";
  const { t, locale } = m;
  // Estimated tiles: dashed, marked ≈, with a note on where the numbers come from.
  const est = data.estimate ? "≈ " : "";
  const statsNote = (stats) => `${fill(t.panelAvg, { kwh: formatEnergy(stats.average, locale) })} · ${stats.weakest
    ? fill(t.panelWeak, { name: stats.weakest.name, pct: formatNumber((stats.weakest.today / stats.median) * 100, locale, 0) })
    : t.panelsEven}`;
  const note = data.estimate ? t.panelsEstimateNote : statsNote(data);
  // Without optimizers every panel of a string would show the same estimate:
  // one tile per string instead.
  if (data.estimate) {
    return `
    <section class="sfc-section sfc-panels" id="sfc-panels">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${data.panels.length}×</span><h3>${escapeHtml(t.panelsTitle)}</h3></div>
        <span class="sfc-hint">${escapeHtml(fill(t.panelsEstimateHint, { energy: formatEnergy(data.average, locale) }))}</span>
      </div>
      <div class="sfc-strings sfc-panel-strings ${stringsClass(data.strings.length)}">
        ${data.strings.map((string, i) => {
          const each = data.stringPower[i];
          return `
          <button class="sfc-string" data-entity="${escapeHtml(string[0]?.entityId)}">
            <span>${escapeHtml(fill(t.stringModules, { n: i + 1, count: string.length }))}</span>
            <b>${escapeHtml(isNum(each) ? formatPower(each * string.length, locale) : "—")}</b>
            <small>${escapeHtml(fill(t.panelEachToday, { power: isNum(each) ? formatPower(each, locale) : "—", kwh: formatEnergy(data.average, locale) }))}</small>
          </button>`;
        }).join("")}
      </div>
      <p class="sfc-panels-note estimate">${escapeHtml(note)}</p>
    </section>`;
  }
  return `
    <section class="sfc-section sfc-panels" id="sfc-panels">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${data.panels.length}×</span><h3>${escapeHtml(t.panelsTitle)}</h3></div>
        <span class="sfc-hint">${escapeHtml(data.estimate ? fill(t.panelsEstimateHint, { energy: formatEnergy(data.average, locale) }) : t.panelsHint)}</span>
      </div>
      ${data.strings.map((string, i) => `
        <div class="sfc-panel-string">
          ${data.strings.length > 1 || data.estimate ? `<small class="sfc-string-label">${escapeHtml(fill(t.stringModules, { n: i + 1, count: string.length }))}${data.estimate && isNum(data.stringPower[i]) ? ` · ${escapeHtml(fill(t.panelEach, { power: formatPower(data.stringPower[i], locale) }))}` : ""}</small>` : ""}
          <div class="sfc-panel-grid" style="--cols:${Math.min(string.length, 8)}">
            ${string.map((panel) => `
              <button class="sfc-panel ${panel.weak ? "weak" : ""} ${data.estimate ? "estimate" : ""}" style="--share:${(panel.share * 100).toFixed(0)}%;--share-n:${panel.share.toFixed(2)}"
                data-entity="${escapeHtml(panel.entityId)}" title="${escapeHtml(panel.serial)}">
                <small>${escapeHtml(panel.name)}</small>
                <strong>${escapeHtml(isNum(panel.today) ? `${est}${formatNumber(panel.today, locale, 2)}` : "—")}</strong>
                <span>${escapeHtml(isNum(panel.power) ? `${est}${formatPower(panel.power, locale)}` : "kWh")}</span>
              </button>`).join("")}
          </div>
          ${data.stringStats ? `<p class="sfc-panels-note ${data.stringStats[i].weakest ? "warn" : ""}">${escapeHtml(statsNote(data.stringStats[i]))}</p>` : ""}
        </div>`).join("")}
      ${data.stringStats ? "" : `<p class="sfc-panels-note ${data.weakest ? "warn" : ""} ${data.estimate ? "estimate" : ""}">${escapeHtml(note)}</p>`}
    </section>`;
}

// Sections every theme shows below its main view.
// Installation: power per phase, inverter load, battery (BMS) and generator.
function systemHtml(m) {
  const bank = m.config.showBattery && m.bank?.items.length > 1 ? m.bank : null;
  if (!m.config.showSystem || !(m.system || bank)) return "";
  const data = { phases: null, inverter: null, battery: [], batteryWarn: null, generator: null, ...m.system };
  if (bank) {
    // The bank's own readings replace the inverter's combined battery ones.
    const temps = bank.items.map((b) => b.temperature).filter(isNum);
    data.battery = [];
    data.batteryWarn = temps.some((v) => v < BATTERY_COLD) ? "cold" : temps.some((v) => v > BATTERY_HOT) ? "hot" : data.batteryWarn;
  }
  const { t, locale } = m;
  const attr = (entityId) => (entityId ? `data-entity="${escapeHtml(entityId)}"` : "");
  // Each battery of a bank: charge with a bar, then power, voltage and temperature.
  const batteries = bank ? `
    <div class="sfc-phases sfc-bank" style="--n:${Math.min(bank.items.length, 3)}">
      ${bank.items.map((b) => `
        <button class="sfc-phase sfc-bat" ${attr(b.entityId)}>
          <small>${escapeHtml(b.name)}</small>
          <strong>${escapeHtml(formatPercent(b.soc, locale))}</strong>
          <i style="--p:${isNum(b.soc) ? clamp(b.soc, 0, 100).toFixed(0) : 0}%"></i>
          <span>${escapeHtml([
            isNum(b.power) && (Math.abs(b.power) <= ACTIVE_W ? t.idle : `${b.power > 0 ? "−" : "+"}${formatPower(Math.abs(b.power), locale)}`),
            isNum(b.voltage) && `${formatNumber(b.voltage, locale, 1)} V`,
            isNum(b.temperature) && `${formatNumber(b.temperature, locale, 1)} °C`,
            b.capacity && formatEnergy(b.capacity, locale),
          ].filter(Boolean).join(" · "))}</span>
        </button>`).join("")}
    </div>` : "";
  // Several inverters: each with its output, load bar, solar power and
  // energy today.
  const inverters = data.inverters?.length ? `
    <div class="sfc-phases sfc-bank" style="--n:${Math.min(data.inverters.length, 3)}">
      ${data.inverters.map((inv) => `
        <button class="sfc-phase sfc-inv" ${attr(inv.entityId)}>
          <small>${escapeHtml(inv.name)}</small>
          <strong>${escapeHtml(formatPower(inv.power, locale))}</strong>
          ${isNum(inv.share) ? `<i style="--p:${inv.share.toFixed(0)}%"></i>` : ""}
          <span>${escapeHtml([
            isNum(inv.share) && formatPercent(inv.share, locale),
            isNum(inv.solar) && inv.solar !== inv.power && `PV ${formatPower(inv.solar, locale)}`,
            isNum(inv.today) && fill(t.invToday, { kwh: formatEnergy(inv.today, locale) }),
          ].filter(Boolean).join(" · "))}</span>
        </button>`).join("")}
    </div>` : "";
  const phases = data.phases ? `
    <div class="sfc-phases" style="--n:${data.phases.length}">
      ${data.phases.map((p) => `
        <button class="sfc-phase ${p.main === "grid" && isNum(p.grid) ? (p.grid < -ACTIVE_W ? "export" : p.grid > ACTIVE_W ? "import" : "") : ""}" ${attr(p.entityId)}>
          <small>${escapeHtml(p.main === "grid" ? `${p.name} · ${t.grid}` : p.custom ? p.name : `${p.name} · ${t.home}`)}</small>
          <strong>${escapeHtml(formatPower(p.main === "grid" ? p.grid : p.load, locale))}</strong>
          <i class="${isNum(p.fuseShare) && p.fuseShare >= 90 ? "high" : ""}" style="--p:${(() => { if (p.main === "grid" && isNum(p.fuseShare)) return p.fuseShare.toFixed(0); const v = p.main === "grid" ? Math.abs(p.grid ?? 0) : p.load; return isNum(v) ? ((v / data.phaseMax) * 100).toFixed(0) : 0; })()}%"></i>
          <span>${[
            p.main !== "grid" && isNum(p.grid) && escapeHtml(fill(t.phaseGrid, { power: formatPower(p.grid, locale) })),
            isNum(p.voltage) && `<em class="${p.over ? "over" : ""}">${escapeHtml(`${formatNumber(p.voltage, locale, 0)} V`)}</em>`,
            isNum(p.fuseShare) && escapeHtml(`${formatNumber(p.amps, locale, 1)} A · ${formatPercent(p.fuseShare, locale)}`),
          ].filter(Boolean).join(" · ")}</span>
        </button>`).join("")}
    </div>` : "";
  const labels = { temperature: t.batteryTemperature, voltage: t.batteryVoltage, current: t.batteryCurrent };
  const meters = [
    data.inverter && `
      <button class="sfc-meter inverter" ${attr(data.inverter.entityId)}>
        <small>${escapeHtml(t.inverterLoad)}</small>
        <b>${escapeHtml(isNum(data.inverter.share) ? formatPercent(data.inverter.share, locale) : formatPower(Math.abs(data.inverter.power), locale))}</b>
        ${isNum(data.inverter.share) ? `<i style="--p:${data.inverter.share.toFixed(0)}%"></i><span>${escapeHtml([fill(t.inverterOf, { power: formatPower(Math.abs(data.inverter.power), locale), rated: formatPower(data.inverter.rated, locale) }),
          data.inverter.power < -ACTIVE_W && t.inverterToBattery].filter(Boolean).join(" · "))}</span>` : ""}
      </button>`,
    ...data.battery.map((r) => `
      <button class="sfc-meter battery ${r.kind === "temperature" && data.batteryWarn ? "warn" : ""}" ${attr(r.entityId)}>
        <small>${escapeHtml(labels[r.kind])}</small>
        <b>${escapeHtml(`${formatNumber(r.value, locale, 1)} ${r.unit}`)}</b>
      </button>`),
    data.generator && `
      <button class="sfc-meter generator on" ${attr(data.generator.entityId)}>
        <small>${escapeHtml(t.generatorRunning)}</small>
        <b>${escapeHtml(formatPower(data.generator.power, locale))}</b>
      </button>`,
  ].filter(Boolean).join("");
  const guard = m.gridGuard;
  const volts = (v) => `${formatNumber(v, locale, 1)} V`;
  const warn = [
    data.batteryWarn && [true, data.batteryWarn === "cold" ? t.batteryCold : t.batteryHot],
    data.voltageOver && [true, fill(t.voltageHigh, { phase: data.voltageOver.name, volts: volts(data.voltageOver.voltage), limit: `${formatNumber(data.voltageLimit, locale, 0)} V` })],
    data.fuseHigh && [true, fill(t.fuseHigh, { phase: data.fuseHigh.name, amps: `${formatNumber(data.fuseHigh.amps, locale, 1)} A`, fuse: `${formatNumber(data.fuse, locale, 0)} A` })],
    // Today so far: only worth a line when the limit was crossed.
    guard && guard.minutes >= 1 && [false, fill(t.voltageToday, { d: formatDuration(guard.minutes / 60, t), limit: `${formatNumber(data.voltageLimit, locale, 0)} V`, volts: volts(guard.max), phase: guard.phase, time: formatClock(guard.maxAt, locale) })],
  ].filter(Boolean).map(([now, text]) => `<p class="sfc-panels-note ${now ? "warn" : ""}">${escapeHtml(text)}</p>`).join("");
  return `
    <section class="sfc-section sfc-system">
      <div class="sfc-head">
        <div><span class="sfc-kicker">${MINI_ICONS.phase}</span><h3>${escapeHtml(t.systemTitle)}</h3></div>
        ${isNum(data.phaseSpread) && data.phases ? `<span class="sfc-hint">${escapeHtml(fill(t.phaseSpread, { power: formatPower(data.phaseSpread, locale) }))}</span>` : ""}
      </div>
      ${batteries}
      ${inverters}
      ${phases}
      ${meters ? `<div class="sfc-meters">${meters}</div>` : ""}
      ${warn}
    </section>`;
}

// Today at a glance and the comparison table.
function insightsHtml(m) {
  const data = m.insights;
  if (!data?.day) return "";
  const { t, locale } = m;
  const d = data.day;
  const kv = (cls, label, value, note) => `<div class="sfc-insight ${cls}"><small>${escapeHtml(label)}</small><b>${escapeHtml(value)}</b>${note ? `<span>${escapeHtml(note)}</span>` : ""}</div>`;
  const tiles = d ? [
    m.config.showSolar && d.solarPeak && kv("pv", t.peakSolar, formatPower(d.solarPeak.value, locale), fill(t.atTime, { time: formatClock(d.solarPeak.at, locale) })),
    d.loadPeak && kv("load", t.peakLoad, formatPower(d.loadPeak.value, locale), fill(t.atTime, { time: formatClock(d.loadPeak.at, locale) })),
    m.config.showBattery && isNum(d.socMin) && kv("battery", t.socRange, `${formatNumber(d.socMin, locale, 0)}–${formatPercent(d.socMax, locale)}`, ""),
    m.config.showBattery && isNum(d.cycles) && kv("battery", t.batteryCycles, formatNumber(d.cycles, locale, 2), ""),
    isNum(d.offGridMinutes) && kv("grid", t.offGrid, formatDuration(d.offGridMinutes / 60, t), ""),
    m.gridGuard && kv(m.gridGuard.minutes >= 1 ? "load" : "grid", t.voltageMax, `${formatNumber(m.gridGuard.max, locale, 1)} V`,
      m.gridGuard.minutes >= 1 ? fill(t.voltageOverFor, { d: formatDuration(m.gridGuard.minutes / 60, t), limit: `${formatNumber(m.system?.voltageLimit ?? VOLTAGE_LIMIT, locale, 0)} V` }) : `${m.gridGuard.phase} · ${fill(t.atTime, { time: formatClock(m.gridGuard.maxAt, locale) })}`),
  ].filter(Boolean).join("") : "";
  return tiles ? `
    <section class="sfc-section sfc-insights">
      <div class="sfc-head"><div><span class="sfc-kicker">${MINI_ICONS.bolt}</span><h3>${escapeHtml(t.insightsTitle)}</h3></div></div>
      <div class="sfc-insight-grid">${tiles}</div>
    </section>` : "";
}

function compareTableRows(m) {
  return (m.insights?.compare || []).filter((row) => m.config.showSolar || row.name !== "solar");
}

// Today compared with yesterday, the 7-day average and this month.
function comparisonHtml(m) {
  const rows = compareTableRows(m);
  if (!rows.length) return "";
  const { t, locale } = m;
  const labels = { solar: t.pvProduction, load: t.consumption, gridImport: t.gridImport, gridExport: t.gridExport };
  const cell = (v) => `<td>${escapeHtml(isNum(v) ? formatNumber(v, locale, v < 10 ? 1 : 0) : "—")}</td>`;
  // Only with real data from a year ago, not a column of zeros.
  const hasYear = rows.some((row) => isNum(row.yearAgo) && row.yearAgo > 0.05);
  const trend = (row) => {
    if (!isNum(row.today) || !isNum(row.yesterday) || row.yesterday < 0.05) return '<td class="trend"></td>';
    const pct = ((row.today - row.yesterday) / row.yesterday) * 100;
    // More production or export is good news, more consumption or import is not.
    const good = (pct >= 0) === (row.name === "solar" || row.name === "gridExport");
    return `<td class="trend ${good ? "good" : "bad"}">${pct >= 0 ? "▲" : "▼"} ${escapeHtml(formatNumber(Math.abs(pct), locale, 0))}%</td>`;
  };
  return `
    <section class="sfc-section sfc-compare">
      <div class="sfc-head"><div><span class="sfc-kicker">kWh</span><h3>${escapeHtml(t.compareTitle)}</h3></div></div>
      <div class="sfc-compare-scroll"><table class="sfc-compare-table ${hasYear ? "has-year" : ""}">
        <thead><tr><th></th><th>${escapeHtml(t.periodToday)}</th><th class="yday">${escapeHtml(t.colYesterday)}</th><th class="trend"></th><th class="avg">${escapeHtml(t.colAvg7)}</th><th>${escapeHtml(t.colMonth)}</th>${hasYear ? `<th title="${escapeHtml(t.colYearAgoHint)}">${escapeHtml(t.colYearAgo)}</th>` : ""}</tr></thead>
        <tbody>${rows.map((row) => `<tr class="${row.name}"><th><i></i>${escapeHtml(labels[row.name])}</th>${cell(row.today)}${cell(row.yesterday).replace("<td>", '<td class="yday">')}${trend(row)}${cell(row.average).replace("<td>", '<td class="avg">')}${cell(row.month)}${hasYear ? cell(row.yearAgo) : ""}</tr>`).join("")}</tbody>
      </table></div>
    </section>`;
}

// The sections below a theme's main view, and the `sections:` option that
// picks and orders them. `flow`, `today`, `sources` and `production` are
// parts of the themes' main view (the last three in Diorama, Aurora and Schematic).
const SECTION_HTML = {
  inverter: inverterHtml,
  forecast: forecastHtml,
  pv_forecast: pvForecastHtml,
  sun: sunHtml,
  prices: pricesHtml,
  virtual_storage: virtualStorageHtml,
  system: systemHtml,
  consumers: consumersHtml,
  energy: energySectionHtml,
  insights: insightsHtml,
  comparison: comparisonHtml,
  panels: panelsHtml,
};
const SECTION_IDS = ["flow", "today", "sources", "production", ...Object.keys(SECTION_HTML)];
const SECTION_ORDER = ["inverter", "forecast", "pv_forecast", "sun", "prices", "virtual_storage", "system", "consumers", "energy", "insights", "comparison", "panels"];
const SECTION_ORDER_WIDE = ["energy", "inverter", "forecast", "pv_forecast", "sun", "prices", "virtual_storage", "insights", "comparison", "system", "consumers", "panels"];

// custom_1, custom_2… for the sections of `custom_sections:`.
function customIds(config) {
  return Array.isArray(config.custom_sections) ? config.custom_sections.map((_, i) => `custom_${i + 1}`) : [];
}

// The listed sections in order, or null without the option.
function sectionList(config) {
  if (!Array.isArray(config.sections)) return null;
  const known = [...SECTION_IDS, ...customIds(config)];
  return [...new Set(config.sections.map((id) => String(id).trim().toLowerCase()).filter((id) => known.includes(id)))];
}

function sectionShown(m, id) {
  return !m.sections || m.sections.includes(id);
}

// Without `sections:` the custom sections follow the theme's own ones.
function sectionOrder(m, defaults) {
  return m.sections ? m.sections.filter((id) => SECTION_HTML[id] || isCustomId(id)) : [...defaults, ...(m.custom || []).map((c) => c.id)];
}

function isCustomId(id) {
  return /^custom_\d+$/.test(id);
}

// What a collapsed section still shows: its title and one key value.
function foldSummary(m, id) {
  const { t, locale } = m;
  if (id === "energy") {
    const solar = m.config.showSolar && isNum(m.totals.solar);
    return [m.browse?.offset ? m.browse.label : periodLabels(t)[m.period][1], solar ? t.pvProduction : t.consumption, formatEnergy(solar ? m.totals.solar : m.totals.load, locale)];
  }
  if (id === "forecast") return [t.batteryForecast, t.battery, formatPercent(m.forecast.soc, locale)];
  if (id === "pv_forecast") return [t.pvForecastTitle, "", pvForecastNote(m)];
  if (id === "sun") {
    const next = m.sun?.upcoming;
    return [t.sunTitle, next ? (next.kind === "set" ? t.sunSet : t.sunRise) : "", next ? formatWhen(new Date(next.at), locale) : ""];
  }
  if (id === "prices") return [t.pricesTitle, "", isNum(m.priceChart?.current) ? fill(t.priceNow, { price: `${formatNumber(m.priceChart.current, locale, 2)} ${m.config.currency ?? t.currency}/kWh` }) : ""];
  if (id === "virtual_storage") {
    const v = m.virtualStorage?.value;
    return [t.vsTitle, "", isNum(v) ? `${v > 0.0005 ? "+" : v < -0.0005 ? "−" : ""}${formatEnergy(Math.abs(v), locale)}` : "—"];
  }
  if (id === "system") {
    const inv = m.system?.inverter;
    return isNum(inv?.share) ? [t.systemTitle, t.inverterLoad, formatPercent(inv.share, locale)] : [t.systemTitle, "", ""];
  }
  if (id === "insights") {
    const peak = m.insights?.day?.solarPeak;
    return peak && m.config.showSolar ? [t.insightsTitle, t.peakSolar, formatPower(peak.value, locale)] : [t.insightsTitle, "", ""];
  }
  if (id === "comparison") {
    const row = compareTableRows(m)[0];
    const names = { solar: t.pvProduction, load: t.consumption, gridImport: t.gridImport, gridExport: t.gridExport };
    return row ? [t.compareTitle, names[row.name], formatEnergy(row.today, locale)] : [t.compareTitle, "", ""];
  }
  if (id === "consumers") {
    const first = m.consumers?.items[0];
    return [t.consumersTitle, first?.name || "", first ? (isNum(first.power) ? formatPower(first.power, locale) : formatEnergy(first.today, locale)) : ""];
  }
  if (id === "panels") return [t.panelsTitle, "", isNum(m.panels?.average) ? fill(t.panelAvg, { kwh: formatEnergy(m.panels.average, locale) }) : ""];
  const custom = m.custom?.find((c) => c.id === id);
  if (custom) return [custom.title || t.customTitle, custom.items[0].name, customValue(custom.items[0], locale)];
  return null;
}

// `collapsible: true`: the section's title folds it. A collapsed section
// becomes one line with its title and key value.
function foldable(m, id, html) {
  if (!m.config.collapsible || !html.trim() || id === "inverter") return html;
  if (m.collapsed.has(id)) {
    const [title, label, value] = foldSummary(m, id);
    return `
    <section class="sfc-section sfc-folded" data-fold="${id}">
      <button type="button" class="sfc-fold-head" data-fold-toggle="${id}" aria-expanded="false">
        <span>${escapeHtml(title)}</span>${value ? `<b>${label ? `<small>${escapeHtml(label)}</small> ` : ""}<span>${escapeHtml(String(value).replace(/(\d) (?=\S)/g, "$1\u00a0"))}</span></b>` : ""}<i aria-hidden="true"></i>
      </button>
    </section>`;
  }
  const toggle = `data-fold-toggle="${id}" role="button" tabindex="0" aria-expanded="true"`;
  if (html.includes('<div class="sfc-head">')) return html.replace('<div class="sfc-head">', `<div class="sfc-head sfc-foldable" ${toggle}>`);
  // The forecast and the virtual storage: their small title folds them.
  return html.replace("<small>", `<small class="sfc-foldable" ${toggle}>`);
}

function sectionHtml(m, id) {
  if (isCustomId(id)) return foldable(m, id, customSectionHtml(m, id));
  return SECTION_HTML[id] ? foldable(m, id, SECTION_HTML[id](m)) : "";
}

// A custom section: its sensors as tiles, as many per row as fit evenly.
function customSectionHtml(m, id) {
  const c = m.custom?.find((section) => section.id === id);
  if (!c) return "";
  const { t, locale } = m;
  const count = c.items.length;
  const columns = count === 4 ? 2 : Math.min(count, 3);
  return `
    <section class="sfc-section sfc-custom">
      <div class="sfc-head"><div>${c.icon ? `<span class="sfc-kicker"><ha-icon icon="${escapeHtml(c.icon)}"></ha-icon></span>` : ""}<h3>${escapeHtml(c.title || t.customTitle)}</h3></div></div>
      <div class="sfc-phases" style="--n:${columns}">
        ${c.items.map((item) => `
        <button class="sfc-phase ${item.tap?.action === "none" && !item.hold && !item.doubleTap ? "sfc-static" : ""}" ${customTapAttr(item)} title="${escapeHtml(item.entityId)}">
          <small>${item.icon ? `<ha-icon icon="${escapeHtml(item.icon)}"></ha-icon>` : ""}${escapeHtml(item.name)}</small>
          <strong>${escapeHtml(customValue(item, locale))}</strong>
          ${isNum(item.share) ? `<i style="--p:${item.share.toFixed(0)}%"></i>` : ""}
        </button>`).join("")}
      </div>
    </section>`;
}

// What a tap, a hold and a double tap on a custom tile do (#168). Only a
// tap, opening the sensor: the card's usual data-entity.
function customTapAttr(item) {
  const { tap, hold, doubleTap } = item;
  const hold_ = hold && hold.action !== "none" ? hold : null;
  const double = doubleTap && doubleTap.action !== "none" ? doubleTap : null;
  if (!hold_ && !double) {
    if (tap?.action === "none") return "";
    if (!tap || tap.action === "more-info") return item.entityId || tap?.entity ? `data-entity="${escapeHtml(tap?.entity || item.entityId)}"` : "";
  }
  return `data-act="${escapeHtml(JSON.stringify({ entity: item.entityId, tap: tap || { action: "more-info" }, hold: hold_, double_tap: double }))}"`;
}

// `defaults`: a theme's own set and order, `exclude`: sections the theme
// places itself (Gate: the energy section; it shows the battery on its dial).
function standardSections(m, defaults, exclude = []) {
  if (m.config.wide && !defaults) {
    // Wide: the energy section leads across the full width, the rest flow
    // into balanced columns below it.
    const rest = sectionOrder(m, SECTION_ORDER_WIDE).filter((id) => id !== "energy");
    return `${sectionShown(m, "energy") ? sectionHtml(m, "energy") : ""}<div class="sfc-wide-rest">${rest.map((id) => sectionHtml(m, id)).join("")}</div>`;
  }
  return sectionOrder(m, defaults || SECTION_ORDER).filter((id) => !exclude.includes(id)).map((id) => sectionHtml(m, id)).join("");
}

// ---------------------------------------------------------------------------
// Chart: power over the day for 24H / 3D (recorder history), energy bars for
// 7D / month / all (long-term statistics).
// ---------------------------------------------------------------------------

function chartHtml(m) {
  const chart = m.chart;
  if (!chart) return "";
  let body;
  if (chart.data?.kind === "power" && hasPowerSeries(chart.data)) {
    body = powerChartHtml(chart.data, m.t, m.locale, m.hiddenSeries);
    if (chart.data.fallback) body += `<p class="sfc-chart-note">${escapeHtml(fill(m.t.chartFallback, { sensors: sensorList(chart.missing || []) }))}</p>`;
  } else if (chart.data?.kind === "energy" && chart.data.buckets?.some((b) => b.solar || b.load)) {
    body = energyChartHtml(chart.data, m.t, m.locale, m.hiddenSeries);
  } else {
    const message = chart.loading ? m.t.chartLoading : chart.error ? m.t.chartError
      : chart.missing?.length ? fill(m.t.chartNoHistory, { sensors: sensorList(chart.missing) }) : m.t.chartEmpty;
    body = `<div class="sfc-chart-empty">${escapeHtml(message)}</div>`;
  }
  return `<div class="sfc-chart ${chart.loading ? "loading" : ""}">${body}</div>`;
}

// Legend entries are buttons: a click hides or shows that series.
// An axis label slides along its tick by as much of its width as it is far
// along the axis: the first starts at its tick, the last ends at it, so none
// runs past the chart however narrow the card.
function axisLabel(pos, text, cls = "") {
  const pct = (pos * 100).toFixed(2);
  return `<span class="${cls}" style="left:${pct}%;transform:translateX(-${pct}%)">${escapeHtml(text)}</span>`;
}

function chartFrame(legend, svg, yLabels, xLabels, hint, hidden) {
  return `
    <div class="sfc-legend">${legend.map(([kind, label]) => `
      <button type="button" class="${kind} ${hidden.has(kind) ? "off" : ""}" data-series="${kind}" aria-pressed="${!hidden.has(kind)}"><i></i>${escapeHtml(label)}</button>`).join("")}</div>
    <div class="sfc-plot">
      ${svg}
      ${yLabels}
      <i class="sfc-cursor" hidden></i>
      <div class="sfc-tip" hidden></div>
    </div>
    <div class="sfc-xaxis">${xLabels}</div>
    ${hint ? `<p class="sfc-chart-hint">${escapeHtml(hint)}</p>` : ""}`;
}

function powerChartHtml(source, t, locale, hidden) {
  const { spec } = source;
  // Hidden series are left out of the drawing and of the scale.
  const show = (kind, series) => (series && !hidden.has(kind) ? series : null);
  const data = {
    solar: show("pv", source.solar),
    load: show("load", source.load),
    battery: show("battery", source.battery),
    grid: show("grid", source.grid),
    soc: show("soc", source.soc),
    forecast: show("forecast", source.forecast),
  };
  const W = 1000;
  const H = 300;
  const signed = [data.battery, data.grid].filter(Boolean).flat().filter((v) => v !== null);
  const positive = [data.solar, data.load, data.forecast].filter(Boolean).flat().filter((v) => v !== null);
  const maxValue = Math.max(100, ...positive, ...signed);
  const minValue = Math.min(0, ...signed);
  const step = niceStep(maxValue - minValue, 4);
  const top = Math.ceil(maxValue / step) * step;
  const bottom = Math.floor(minValue / step) * step;
  const y = (v) => H - ((v - bottom) / (top - bottom)) * H;
  const x = (i) => ((i + 0.5) / spec.count) * W;
  const zero = y(0);
  const ticks = [];
  for (let v = bottom; v <= top + step / 2; v += step) ticks.push(v);
  const xLabels = [];
  if (spec.period === "today") {
    for (let hour = 0; hour <= 24; hour += 6) xLabels.push([hour / 24, `${String(hour).padStart(2, "0")}:00`]);
  } else {
    const span = spec.axisEnd - spec.start;
    for (let day = new Date(spec.start); day < spec.axisEnd; day = addDays(day, 1)) {
      xLabels.push([(day - spec.start) / span, day.toLocaleDateString(locale, { weekday: "short" })]);
    }
  }
  const socY = (v) => H - (clamp(v, 0, 100) / 100) * H;
  const legend = [
    ["pv", t.legendPv, source.solar],
    ["load", t.legendLoad, source.load],
    ["battery", t.legendBattery, source.battery],
    ["grid", t.legendGrid, source.grid],
    ["soc", t.legendSoc, source.soc],
    ["forecast", t.legendForecast, source.forecast],
  ].filter(([, , series]) => series);
  const svg = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      ${ticks.map((v) => `<line class="sfc-gridline ${v === 0 ? "zero" : ""}" x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" />`).join("")}
      ${data.solar ? `<path class="sfc-area pv" d="${areaPath(data.solar, x, y, zero)}" />` : ""}
      ${data.battery ? `<path class="sfc-area battery" d="${areaPath(data.battery, x, y, zero)}" />` : ""}
      ${data.solar ? `<path class="sfc-line pv" d="${linePath(data.solar, x, y)}" />` : ""}
      ${data.battery ? `<path class="sfc-line battery" d="${linePath(data.battery, x, y)}" />` : ""}
      ${data.grid ? `<path class="sfc-line grid" d="${linePath(data.grid, x, y)}" />` : ""}
      ${data.load ? `<path class="sfc-line load" d="${linePath(data.load, x, y)}" />` : ""}
      ${data.soc ? `<path class="sfc-line soc" d="${linePath(data.soc, x, socY)}" />` : ""}
      ${data.soc && source.socAhead ? `<path class="sfc-line soc ahead" d="${linePath(source.socAhead, x, socY)}" />` : ""}
      ${data.forecast ? `<path class="sfc-line forecast" d="${linePath(data.forecast, x, y)}" />` : ""}
    </svg>`;
  return chartFrame(
    legend,
    svg,
    ticks.map((v) => `<span class="sfc-ylabel" style="top:${((y(v) / H) * 100).toFixed(2)}%">${escapeHtml(formatPower(v, locale))}</span>`).join(""),
    xLabels.map(([pos, label]) => axisLabel(pos, label)).join(""),
    t.chartPowerHint,
    hidden
  );
}

function energyChartHtml(data, t, locale, hidden) {
  const { buckets, spec } = data;
  const W = 1000;
  const H = 300;
  const available = [["solar", "pv"], ["load", "load"], ["gridImport", "grid"]].filter(([key]) => !data.noSolar || key !== "solar");
  const kinds = available.filter(([, cls]) => !hidden.has(cls));
  const maxValue = Math.max(0.1, ...buckets.flatMap((b) => kinds.map(([k]) => b[k] || 0)));
  const step = niceStep(maxValue, 4);
  const top = Math.ceil(maxValue / step) * step;
  const y = (v) => H - (v / top) * H;
  const groupWidth = W / buckets.length;
  const barWidth = Math.max(1, (groupWidth * 0.78) / Math.max(1, kinds.length));
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  const label = (start, i) => {
    if (spec.period === "3d" || spec.period === "7d") return start.toLocaleDateString(locale, { weekday: "short" });
    if (spec.period === "month" || spec.period === "last_month" || (spec.period === "billing" && buckets.length <= 62)) {
      const day = start.getDate();
      // A billing period across months: the first of a month by its name.
      if (spec.period === "billing" && (i === 0 || day === 1)) return start.toLocaleDateString(locale, { day: "numeric", month: "short" });
      return day === 1 || (day % 5 === 0 && (spec.period !== "billing" || day < 30)) ? String(day) : "";
    }
    if (spec.period === "billing") return start.getDate() === 1 || i === 0 ? start.toLocaleDateString(locale, { month: "short" }) : "";
    if (buckets.length <= 12 || start.getMonth() % 3 === 0) {
      return start.getMonth() === 0 || i === 0
        ? start.toLocaleDateString(locale, { month: "short", year: "2-digit" })
        : start.toLocaleDateString(locale, { month: "short" });
    }
    return "";
  };
  const svg = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      ${ticks.map((v) => `<line class="sfc-gridline ${v === 0 ? "zero" : ""}" x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" />`).join("")}
      ${buckets.map((bucket, i) => kinds.map(([key, cls], k) => {
        const value = bucket[key] || 0;
        const left = i * groupWidth + groupWidth * 0.11 + k * barWidth;
        return value > 0
          ? `<rect class="sfc-bar ${cls}" x="${left.toFixed(1)}" y="${y(value).toFixed(1)}" width="${(barWidth * 0.9).toFixed(1)}" height="${(H - y(value)).toFixed(1)}" />`
          : "";
      }).join("")).join("")}
    </svg>`;
  return chartFrame(
    [["pv", t.pvProduction], ["load", t.consumption], ["grid", t.gridImport]].filter(([kind]) => !data.noSolar || kind !== "pv"),
    svg,
    ticks.map((v) => `<span class="sfc-ylabel" style="top:${((y(v) / H) * 100).toFixed(2)}%">${escapeHtml(formatNumber(v, locale, step < 1 ? 1 : 0))} kWh</span>`).join(""),
    buckets.map((bucket, i) => {
      const text = label(bucket.start, i);
      // Under the middle of its bars.
      return text ? `<span style="left:${(((i + 0.5) / buckets.length) * 100).toFixed(2)}%;transform:translateX(-50%)">${escapeHtml(text)}</span>` : "";
    }).join(""),
    "",
    hidden
  );
}

function chartTipHtml(data, index, t, locale, hidden) {
  if (data.kind === "power") {
    const { spec } = data;
    if (index < 0 || index >= spec.count) return null;
    const at = new Date(spec.start.getTime() + index * spec.bucketMs);
    const rows = [
      ["pv", t.legendPv, data.solar],
      ["load", t.legendLoad, data.load],
      ["battery", t.legendBattery, data.battery],
      ["grid", t.legendGrid, data.grid],
      ["forecast", t.legendForecast, data.forecast],
    ].filter(([kind, , series]) => series && !hidden.has(kind) && isNum(series[index]));
    if (!rows.length) return null;
    const time = spec.period === "today"
      ? formatClock(at, locale)
      : `${at.toLocaleDateString(locale, { weekday: "short" })} ${formatClock(at, locale)}`;
    const soc = hidden.has("soc") ? null : data.soc?.[index];
    return `<strong>${escapeHtml(time)}</strong>
      ${rows.map(([kind, label, series]) => `<span class="${kind}"><i></i>${escapeHtml(label)}<b>${escapeHtml(formatPower(series[index], locale))}</b></span>`).join("")}
      ${isNum(soc) ? `<span class="soc"><i></i>${escapeHtml(t.legendSoc)}<b>${escapeHtml(formatPercent(soc, locale))}</b></span>` : ""}`;
  }
  const bucket = data.buckets[index];
  if (!bucket) return null;
  const title = data.spec.statPeriod === "month"
    ? bucket.start.toLocaleDateString(locale, { month: "long", year: "numeric" })
    : bucket.start.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
  const rows = [
    ["pv", t.pvProduction, data.noSolar ? undefined : bucket.solar],
    ["load", t.consumption, bucket.load],
    ["grid", t.gridImport, bucket.gridImport],
    ["export", t.gridExport, bucket.gridExport],
    ["battery", t.batteryCharge, bucket.charge],
    ["battery", t.batteryDischarge, bucket.discharge],
  ].filter(([kind, , value]) => value !== undefined && !hidden.has(kind));
  return `<strong>${escapeHtml(title)}</strong>
    ${rows.map(([kind, label, value]) => `<span class="${kind}"><i></i>${escapeHtml(label)}<b>${escapeHtml(formatEnergy(value, locale))}</b></span>`).join("")}`;
}

// `hover` outlives a render: the card redraws when a value changes, and the
// tip comes back where it was instead of vanishing (#170). On a touch screen
// the tip stays after the finger lifts, until a tap elsewhere.
function wireChart(root, data, t, locale, hidden, hover = {}) {
  const plot = root.querySelector(".sfc-plot");
  if (!plot || !data) return;
  const cursor = plot.querySelector(".sfc-cursor");
  const tip = plot.querySelector(".sfc-tip");
  const count = data.kind === "power" ? data.spec.count : data.buckets.length;
  const hide = () => {
    hover.x = null;
    cursor.hidden = true;
    tip.hidden = true;
  };
  const show = (event) => {
    hover.x = event.clientX;
    const box = plot.getBoundingClientRect();
    const index = Math.floor(clamp((event.clientX - box.left) / box.width, 0, 0.9999) * count);
    const html = chartTipHtml(data, index, t, locale, hidden);
    if (!html) return hide();
    const left = ((index + 0.5) / count) * 100;
    cursor.hidden = false;
    cursor.style.left = `${left}%`;
    tip.hidden = false;
    tip.innerHTML = html;
    tip.classList.toggle("flip", left > 55);
    tip.style.left = `${left}%`;
  };
  plot.addEventListener("pointermove", show);
  plot.addEventListener("pointerdown", show);
  plot.addEventListener("pointerleave", (event) => { if (event.pointerType !== "touch") hide(); });
  hover.hide = hide;
  // Once per card: a tap outside the chart closes the tip of the chart shown now.
  if (!hover.wired) {
    hover.wired = true;
    root.addEventListener("pointerdown", (event) => {
      const current = root.querySelector(".sfc-plot");
      if (current && !event.composedPath().includes(current)) hover.hide?.();
    });
  }
  if (hover.x !== null && hover.x !== undefined) show({ clientX: hover.x });
}

// The power chart's time axis: today (5-minute buckets) or the last three
// days (15 minutes); `offset` steps back by whole periods, and a period in
// the past has an end.
function powerSpec(period, offset = 0) {
  const now = new Date();
  const k = Math.max(0, Math.round(Number(offset)) || 0);
  const start = startOfDay(addDays(now, period === "3d" ? -2 - 3 * k : -k));
  const axisEnd = period === "3d" ? (k ? addDays(start, 3) : now) : addDays(start, 1);
  const bucketMs = (period === "3d" ? 15 : 5) * 60000;
  return { period, start, axisEnd, end: k ? axisEnd : null, bucketMs, count: Math.max(1, Math.ceil((axisEnd - start) / bucketMs)), ttl: k ? 60 * 60000 : 5 * 60000 };
}

const ONE_WAY = ["charge", "discharge", "gridImport", "gridExport"];

async function loadPowerHistory(hass, spec, live) {
  const sources = Object.fromEntries(
    ["solar", "load", "battery", "charge", "discharge", "gridImport", "gridExport", "grid", "soc", ...Object.keys(live).filter((name) => name.startsWith("bank_"))]
      .map((name) => [name, live[name]])
      .filter(([, entry]) => entry?.entityId)
  );
  // A period in the past ends there; today ends now.
  const nowMs = spec.end ? spec.end.getTime() : Date.now();
  const response = await hass.callWS({
    type: "history/history_during_period",
    start_time: spec.start.toISOString(),
    end_time: new Date(nowMs).toISOString(),
    entity_ids: [...new Set(Object.values(sources).flatMap(entityIds))],
    minimal_response: true,
    no_attributes: true,
    significant_changes_only: false,
  });
  const series = {};
  const missing = new Set();
  for (const [name, entry] of Object.entries(sources)) {
    // Each sensor in W, whatever unit it reports (% stays as is); several
    // sensors behind one reading (inverters:) are added up.
    const parts = (entry.parts || [entry]).map((part) => {
      const scale = unitScale(part.stateObj, POWER_SCALE);
      const numeric = historyPoints(response?.[part.entityId]);
      // One-way sensors: their size, and 0 while they report nothing.
      const points = ONE_WAY.includes(name) && numeric.length ? directionPoints(response[part.entityId]) : numeric;
      const values = bucketHistory(points.map(([t, v]) => [t, v * scale]), spec.start.getTime(), spec.count, spec.bucketMs, nowMs);
      // Power sensors without any recorded value in the period (e.g.
      // excluded from the recorder), named when the chart has to explain
      // itself.
      if (name !== "soc" && !values.some((v) => v !== null)) missing.add(part.entityId);
      return values;
    });
    series[name] = parts.length === 1 ? parts[0] : parts[0].map((_, i) => {
      const present = parts.map((p) => p[i]).filter((v) => v !== null);
      return present.length ? present.reduce((a, b) => a + b, 0) : null;
    });
  }
  return { series, missing: [...missing] };
}

// Hourly energy statistics since `start` (kWh per hour), for drawing the
// power chart when the power sensors have no history; or per 5 minutes, for
// prices by the quarter hour (#187).
async function loadHourlyEnergy(hass, energy, start, period = "hour") {
  const sources = energySources(energy);
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: start.toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: [...new Set(Object.values(sources).flat())],
    period,
    types: ["change"],
    units: { energy: "kWh" },
  });
  const out = {};
  for (const [name, ids] of Object.entries(sources)) {
    const hours = new Map();
    for (const row of statRows(response, ids)) hours.set(statStart(row.start), Math.max(0, Number(row.change) || 0));
    if (hours.size) out[name] = hours;
  }
  return out;
}

// The hourly energy as the average power of each hour, on the chart's
// buckets: kWh in one hour = average kW.
function hourlyPowerSeries(hourly, spec) {
  const series = {};
  for (const [name, hours] of Object.entries(hourly)) {
    series[name] = Array.from({ length: spec.count }, (_, i) => {
      const at = new Date(spec.start.getTime() + i * spec.bucketMs);
      at.setMinutes(0, 0, 0);
      const kwh = hours.get(at.getTime());
      return isNum(kwh) ? kwh * 1000 : null;
    });
  }
  return series;
}

function hasPowerSeries(data) {
  return ["solar", "load", "battery", "grid"].some((k) => data?.[k]?.some((v) => v !== null));
}

// "sensor.a, sensor.b and 2 more" for the chart's notes.
function sensorList(ids) {
  return ids.length > 3 ? `${ids.slice(0, 3).join(", ")} (+${ids.length - 3})` : ids.join(", ");
}
