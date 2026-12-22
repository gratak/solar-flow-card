
// Live power sensors. `key` is the card option under `entities:`, `deye` the
// DeyeCloud metric_key used for automatic discovery.
const LIVE_METRICS = {
  solar: { key: "solar_power", deye: "generationPower" },
  load: { key: "load_power", deye: "consumptionPower" },
  gridImport: { key: "grid_import_power", deye: "purchasePower" },
  gridExport: { key: "grid_export_power", deye: "gridPower" },
  grid: { key: "grid_power", deye: "wirePower" },
  battery: { key: "battery_power", deye: "batteryPower" },
  charge: { key: "battery_charge_power", deye: "chargePower" },
  discharge: { key: "battery_discharge_power", deye: "dischargePower" },
  soc: { key: "battery_soc", deye: "batterySOC" },
};

// Inverter device keys used when the station sensor above is missing or
// has no value. Signs match: battery + discharging, grid + importing.
const LIVE_DEVICE_FALLBACK = {
  solar: ["TotalSolarPower"],
  load: ["TotalConsumptionPower", "UPSLoadPower"],
  grid: ["TotalGridPower"],
  battery: ["BatteryPower"],
  soc: ["SOC", "BMSSOC"],
};

// Daily energy sensors (reset at midnight, state_class total_increasing).
const ENERGY_METRICS = {
  solar: { key: "solar_energy", deye: "generationValue" },
  load: { key: "load_energy", deye: "consumptionValue" },
  gridImport: { key: "grid_import_energy", deye: "purchaseValue" },
  gridExport: { key: "grid_export_energy", deye: "gridValue" },
  charge: { key: "battery_charge_energy", deye: "chargeValue" },
  discharge: { key: "battery_discharge_energy", deye: "dischargeValue" },
};
const ENERGY_ORDER = ["solar", "load", "gridImport", "gridExport", "charge", "discharge"];

function deyeStations(hass) {
  const ids = new Set();
  for (const stateObj of Object.values(hass?.states || {})) {
    const attrs = stateObj?.attributes || {};
    if (attrs.sensor_type && attrs.station_id !== undefined && attrs.station_id !== null) ids.add(String(attrs.station_id));
  }
  return [...ids].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

// ---------------------------------------------------------------------------
// Home Assistant's Energy dashboard settings (energy/get_prefs): the sensors
// set up there are used wherever the card has none of its own, so the card
// works without configuration for any inverter. Power sensors (stat_rate)
// have the card's signs: grid + importing, battery + discharging.
// ---------------------------------------------------------------------------

async function loadEnergyPrefs(hass) {
  try {
    // `cost_sensors`: the cost sensors Home Assistant keeps itself for meters
    // with a price, by the meter's entity id.
    const prefs = await hass.callWS({ type: "energy/get_prefs" });
    if (!prefs) return null;
    let info = null;
    try {
      info = await hass.callWS({ type: "energy/info" });
    } catch (error) {
      // Without it the prices come from the price sensors alone.
    }
    return { ...prefs, cost_sensors: info?.cost_sensors || {} };
  } catch (error) {
    // The Energy dashboard is not set up.
    return null;
  }
}

function energyAuto(prefs, hass) {
  if (!prefs || typeof prefs !== "object") return null;
  const states = hass?.states || {};
  const known = (id) => (typeof id === "string" && states[id] ? id : null);
  const sources = {};
  const add = (key, id) => {
    if (known(id) && !(sources[key] || []).includes(id)) (sources[key] ||= []).push(id);
  };
  const batteries = [];
  for (const source of Array.isArray(prefs.energy_sources) ? prefs.energy_sources : []) {
    if (!source || typeof source !== "object") continue;
    if (source.type === "grid") {
      add("grid_import_energy", source.stat_energy_from);
      add("grid_export_energy", source.stat_energy_to);
      add("grid_power", source.stat_rate);
      // The older format: lists of import and export meters.
      for (const flow of Array.isArray(source.flow_from) ? source.flow_from : []) add("grid_import_energy", flow?.stat_energy_from);
      for (const flow of Array.isArray(source.flow_to) ? source.flow_to : []) add("grid_export_energy", flow?.stat_energy_to);
      for (const power of Array.isArray(source.power) ? source.power : []) add("grid_power", power?.stat_rate);
    } else if (source.type === "solar") {
      add("solar_energy", source.stat_energy_from);
      add("solar_power", source.stat_rate);
    } else if (source.type === "home") {
      add("load_energy", source.stat_energy_to);
      add("load_power", source.stat_rate);
    } else if (source.type === "battery") {
      add("battery_discharge_energy", source.stat_energy_from);
      add("battery_charge_energy", source.stat_energy_to);
      add("battery_power", source.stat_rate);
      batteries.push({ name: source.name ? String(source.name) : null, soc: known(source.stat_soc), power: known(source.stat_rate), capacity: positiveNumber(source.capacity) });
    }
  }
  const devices = (Array.isArray(prefs.device_consumption) ? prefs.device_consumption : [])
    .filter((device) => device && typeof device === "object" && (known(device.stat_consumption) || known(device.stat_rate)))
    .map((device) => ({ energy: known(device.stat_consumption), power: known(device.stat_rate), name: device.name ? String(device.name) : null, parent: typeof device.included_in_stat === "string" ? device.included_in_stat : null }));
  return Object.keys(sources).length || devices.length ? { sources, batteries, devices } : null;
}

const POWER_GROUPS = {
  solar_power: ["solar_power"],
  load_power: ["load_power"],
  grid_power: ["grid_power", "grid_import_power", "grid_export_power"],
  battery_power: ["battery_power", "battery_charge_power", "battery_discharge_power"],
};

// The card's config with what the Energy dashboard adds: `_energy` (its
// sensors and devices) and, where the card would otherwise have nothing,
// the lifetime-counter mode, the battery capacity and several batteries.
// DeyeCloud's own discovery and anything set in the card come first.
function withEnergyAuto(config, auto, hass) {
  if (!auto) return config;
  const next = { ...config, _energy: { ...auto, live: false, energy: false } };
  if (deyeStations(hass).length) return next;
  const entities = config.entities || {};
  const ownEnergy = Object.keys(entities).some((key) => /_energy$/.test(key) && entities[key])
    || (Array.isArray(config.inverters) && config.inverters.some((item) => item?.solar_energy));
  next._energy.live = true;
  next._energy.energy = !ownEnergy && Object.keys(auto.sources).some((key) => /_energy$/.test(key));
  if (next._energy.energy && !config.energy_sensors) next.energy_sensors = "total";
  const ownBattery = POWER_GROUPS.battery_power.some((key) => entities[key]) || entities.battery_soc || Array.isArray(config.batteries);
  // An installation set up from the Energy dashboard alone: no battery or
  // no solar there, none in the card.
  const ownLive = Object.values(POWER_GROUPS).flat().some((key) => entities[key]) || Array.isArray(config.inverters);
  if (!ownLive && !ownEnergy && Object.keys(auto.sources).length) {
    const has = (prefix) => Object.keys(auto.sources).some((key) => key.startsWith(prefix));
    if (config.show_battery === undefined && !ownBattery && !has("battery_")) next.show_battery = false;
    if (config.show_solar === undefined && !has("solar_")) next.show_solar = false;
  }
  if (!ownBattery && auto.batteries.length) {
    const complete = auto.batteries.filter((battery) => battery.soc && battery.power);
    if (auto.batteries.length > 1 && complete.length === auto.batteries.length) {
      next.batteries = complete.map((battery, i) => ({ name: battery.name || `#${i + 1}`, soc: battery.soc, power: battery.power, ...(battery.capacity ? { capacity: battery.capacity } : {}) }));
    }
    const capacity = auto.batteries.every((battery) => battery.capacity) ? auto.batteries.reduce((sum, battery) => sum + battery.capacity, 0) : null;
    if (capacity && !positiveNumber(config.battery_capacity)) next.battery_capacity = capacity;
  }
  return next;
}

function resolveEntities(hass, config) {
  const states = hass?.states || {};
  const stations = deyeStations(hass);
  const station = config.station_id ? String(config.station_id) : stations[0] || null;
  const candidates = station === null
    ? []
    : Object.entries(states).filter(([, s]) => String(s?.attributes?.station_id) === station);
  const pick = (entityId) => (entityId && states[entityId] ? { entityId, stateObj: states[entityId] } : null);
  const find = (test) => {
    const match = candidates.find(([, s]) => test(s.attributes || {}));
    return match ? { entityId: match[0], stateObj: match[1] } : null;
  };
  const configured = config.entities || {};
  // A battery or grid sensor set in the card owns its group: DeyeCloud's
  // charge/discharge or import/export sensors are not added beside it (#163).
  const own = (key) => {
    const group = Object.values(POWER_GROUPS).find((keys) => keys.includes(key)) || [key];
    return group.some((k) => configured[k]);
  };
  const live = {};
  for (const [name, def] of Object.entries(LIVE_METRICS)) {
    live[name] = pick(configured[def.key])
      || (def.deye && !own(def.key) ? find((a) => a.sensor_type === "station_latest" && a.metric_key === def.deye) : null);
  }
  // Station values DeyeCloud leaves empty: fall back to the inverter's own
  // device sensor with the same meaning (same sign conventions).
  const devices = candidates.filter(([, s]) => s.attributes?.sensor_type === "device"
    && String(s.attributes?.device_type || "").includes("INVERTER"));
  const numeric = (entry) => entry && stateNumber(entry.stateObj) !== null;
  for (const [name, keys] of Object.entries(LIVE_DEVICE_FALLBACK)) {
    if (own(LIVE_METRICS[name].key) || numeric(live[name])) continue;
    const wanted = keys.map(normalizeKey);
    const match = devices.find(([, s]) => wanted.includes(normalizeKey(deviceKey(s))) && stateNumber(s) !== null);
    if (match) live[name] = { entityId: match[0], stateObj: match[1] };
  }
  const energy = {};
  for (const [name, def] of Object.entries(ENERGY_METRICS)) {
    energy[name] = pick(configured[def.key])
      || find((a) => a.sensor_type === "daily" && a.metric_key === def.deye && a.relative_day === "today");
  }
  // Nothing of the card's own: the Energy dashboard's sensors, several of a
  // kind added up.
  const auto = station === null ? config._energy : null;
  if (auto?.live) {
    const from = (key, unit, read) => {
      const parts = (auto.sources[key] || []).map(pick).filter(Boolean);
      return parts.length ? combinedEntry(parts, unit, read) : null;
    };
    const free = (group) => POWER_GROUPS[group].every((key) => !configured[key]);
    if (free("solar_power")) live.solar ||= from("solar_power", "W", wattsOf);
    if (free("load_power")) live.load ||= from("load_power", "W", wattsOf);
    if (free("grid_power")) live.grid ||= from("grid_power", "W", wattsOf);
    if (free("battery_power")) live.battery ||= from("battery_power", "W", wattsOf);
    if (!configured.battery_soc && auto.batteries.length === 1) live.soc ||= pick(auto.batteries[0].soc);
    if (auto.energy) {
      for (const [name, def] of Object.entries(ENERGY_METRICS)) energy[name] ||= from(def.key, "kWh", kwhOf);
    }
  }
  // Several inverters: their solar power and energy added up, unless the
  // sum is set under entities:.
  const inverters = inverterEntries(hass, config);
  const solarParts = inverters.map((item) => item.solar).filter(Boolean);
  const energyParts = inverters.map((item) => item.energy).filter(Boolean);
  if (solarParts.length && !configured.solar_power) live.solar = combinedEntry(solarParts, "W", wattsOf);
  if (energyParts.length && !configured.solar_energy) energy.solar = combinedEntry(energyParts, "kWh", kwhOf);
  const named = candidates.find(([, s]) => s.attributes?.station_name);
  // The grid connection: entities.grid_status, or the inverter's grid relay
  // from DeyeCloud.
  const relay = devices.find(([, s]) => normalizeKey(deviceKey(s)) === normalizeKey("GridRelayStatus"));
  const gridStatus = pick(configured.grid_status) || (relay ? { entityId: relay[0], stateObj: relay[1] } : null);
  return {
    station,
    stations,
    candidates,
    live,
    energy,
    gridStatus,
    name: config.title || named?.[1].attributes.station_name || null,
  };
}

// Whether the grid is down, from a status sensor (#140). A binary sensor is
// "on" while connected, unless it reports a problem ("Grid lost", device
// class problem). A text state is read by its words ("Off-grid", "Pull-out",
// "Disconnected"…); `grid_off_states` lists the states that mean the grid
// is down when these words do not fit. Unknown: null.
const GRID_OFF_WORDS = /(off.?grid|disconnect|not.?connected|lost|loss|island|outage|fail|fault|abnormal|no.?grid|pull.?out|grid.?down|^open$|^down$)/i;
const GRID_PROBLEM_NAME = /(lost|loss|fail|fault|outage|off.?grid|island|down|alarm)/i;

function gridOffline(entry, config) {
  const stateObj = entry?.stateObj;
  if (!stateObj) return null;
  const state = String(stateObj.state ?? "").trim();
  if (!state || state === "unknown" || state === "unavailable") return null;
  const listed = config.grid_off_states;
  if (listed) {
    const off = (Array.isArray(listed) ? listed : String(listed).split(",")).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    if (off.length) return off.includes(state.toLowerCase());
  }
  const lower = state.toLowerCase();
  const flag = { on: true, off: false, true: true, false: false, 1: true, 0: false }[lower];
  if (flag !== undefined) {
    const name = `${entry.entityId} ${stateObj.attributes?.friendly_name || ""}`;
    const problem = ["problem", "safety"].includes(stateObj.attributes?.device_class) || GRID_PROBLEM_NAME.test(name);
    return problem ? flag : !flag;
  }
  return GRID_OFF_WORDS.test(lower);
}

function hasAnyEntity(resolved) {
  return Object.values(resolved.live).some(Boolean) || Object.values(resolved.energy).some(Boolean);
}

// Live power in W. Battery and grid are also given as signed values:
// battery > 0 discharging into the home, grid > 0 importing.
function liveValues(resolved, config) {
  const value = (entry) => wattsOf(entry?.stateObj);
  const positive = (entry) => Math.max(0, value(entry) ?? 0);
  const { live } = resolved;
  let charge = positive(live.charge);
  let discharge = positive(live.discharge);
  // DeyeCloud often leaves charge/discharge at 0 and only reports the signed
  // battery power: negative while charging, positive while discharging.
  const signedBattery = value(live.battery);
  if (charge <= ACTIVE_W && discharge <= ACTIVE_W && signedBattery !== null) {
    const battery = signedBattery * (config.invert_battery ? -1 : 1);
    if (battery < 0) charge = -battery;
    else discharge = battery;
  }
  let gridImport = positive(live.gridImport);
  let gridExport = positive(live.gridExport);
  const signedGrid = value(live.grid);
  if (gridImport <= ACTIVE_W && gridExport <= ACTIVE_W && signedGrid !== null) {
    const grid = signedGrid * (config.invert_grid ? -1 : 1);
    if (grid > 0) gridImport = grid;
    else gridExport = -grid;
  }
  const solar = positive(live.solar);
  // No consumption sensor: the home takes what the panels, the grid and the
  // battery deliver (grid and battery signed: + import, + discharge).
  const hasGrid = [live.grid, live.gridImport, live.gridExport].some((entry) => value(entry) !== null);
  const loadComputed = value(live.load) === null && (value(live.solar) !== null || hasGrid);
  const load = loadComputed
    ? Math.max(0, solar + (gridImport - gridExport) + (discharge - charge))
    : positive(live.load);
  return {
    solar,
    load,
    charge,
    discharge,
    gridImport,
    gridExport,
    battery: discharge - charge,
    grid: gridImport - gridExport,
    soc: stateNumber(live.soc?.stateObj),
    loadComputed,
    solarActive: solar > ACTIVE_W,
    loadActive: load > ACTIVE_W,
    chargeActive: charge > ACTIVE_W,
    dischargeActive: discharge > ACTIVE_W,
    importActive: gridImport > ACTIVE_W,
    exportActive: gridExport > ACTIVE_W,
  };
}

function liveStatus(resolved) {
  const dates = Object.values(resolved.live)
    .map((entry) => entry?.stateObj?.last_updated || entry?.stateObj?.last_changed)
    .filter(Boolean)
    .map((value) => new Date(value).getTime())
    .filter(Number.isFinite);
  const available = Object.values(resolved.live).some((entry) => stateNumber(entry?.stateObj) !== null);
  if (!available || !dates.length) return { state: "offline", at: null };
  const at = new Date(Math.max(...dates));
  return { state: Date.now() - at.getTime() <= 3 * 60 * 1000 ? "live" : "delayed", at };
}

// Home consumption from the other flows, for installations without a
// consumption sensor: what the panels, the grid and the battery deliver
// minus what goes back to the grid and into the battery.
function deriveLoadEnergy(values) {
  if (isNum(values.load) || !(isNum(values.solar) || isNum(values.gridImport))) return values;
  const v = (name) => (isNum(values[name]) ? values[name] : 0);
  return { ...values, load: Math.max(0, v("solar") + v("gridImport") - v("gridExport") + v("discharge") - v("charge")) };
}

// Today's energy. Daily sensors (reset at midnight) are read as they are.
// Lifetime counters (`energy_sensors: total`) use Home Assistant's hourly
// statistics: the change of every hour since midnight, plus what the
// sensor added since the last full hour (`stats`, null while it loads).
// Statistics keep counting while a sensor is unavailable (an inverter at
// night), unlike a reading taken at midnight.
function todayEnergy(resolved, stats) {
  const values = {};
  for (const name of ENERGY_ORDER) {
    const now = kwhOf(resolved.energy[name]?.stateObj);
    if (stats === undefined) values[name] = now;
    else {
      const s = stats?.[name];
      values[name] = s ? s.change + (isNum(now) && isNum(s.last) ? Math.max(0, now - s.last) : 0) : null;
    }
  }
  return deriveLoadEnergy(values);
}

// Several inverters (`inverters:`, like `batteries:`): each with its solar
// power and energy, and optionally its output power and rating (kW).
function inverterEntries(hass, config) {
  if (!Array.isArray(config.inverters)) return [];
  const states = hass?.states || {};
  const pick = (id) => (typeof id === "string" && states[id] ? { entityId: id, stateObj: states[id] } : null);
  return config.inverters.filter((item) => item && typeof item === "object").map((item, i) => ({
    name: item.name ? String(item.name) : `#${i + 1}`,
    solar: pick(item.solar_power),
    energy: pick(item.solar_energy),
    power: pick(item.power),
    rated: positiveNumber(item.rated_power),
  })).filter((item) => item.solar || item.energy || item.power);
}

// One reading made of several sensors, added up: a stand-in sensor in W or
// kWh for the live values, the sensors themselves for history and
// statistics (entityIds, parts).
function combinedEntry(parts, unit, read) {
  if (parts.length === 1) return parts[0];
  const values = parts.map((part) => read(part.stateObj)).filter(isNum);
  const first = parts[0];
  const latest = parts.map((part) => part.stateObj.last_updated).filter(Boolean).sort().pop();
  return {
    entityId: first.entityId,
    entityIds: parts.map((part) => part.entityId),
    parts,
    stateObj: {
      entity_id: first.entityId,
      state: values.length ? String(values.reduce((a, b) => a + b, 0)) : "unavailable",
      attributes: { ...first.stateObj.attributes, unit_of_measurement: unit },
      last_updated: latest,
      last_changed: latest,
    },
  };
}

// The sensors behind a reading: one, or several summed (`inverters:`).
function entityIds(entry) {
  return entry ? entry.entityIds || [entry.entityId] : [];
}

// Statistics rows of several sensors added up period by period: change and
// state summed (a state only when every sensor has one).
function statRows(response, ids) {
  if (ids.length === 1) return response?.[ids[0]] || [];
  const byStart = new Map();
  for (const id of ids) {
    for (const row of response?.[id] || []) {
      const at = statStart(row.start);
      const sum = byStart.get(at) || { start: at, end: row.end, change: 0, state: 0, n: 0 };
      sum.change += Number(row.change) || 0;
      if (Number.isFinite(Number(row.state))) sum.state += Number(row.state);
      sum.n += 1;
      byStart.set(at, sum);
    }
  }
  return [...byStart.values()].sort((a, b) => a.start - b.start)
    .map((row) => ({ start: row.start, end: row.end, change: row.change, state: row.n === ids.length ? row.state : null }));
}

function energySources(energy) {
  return Object.fromEntries(ENERGY_ORDER.map((name) => [name, entityIds(energy[name])]).filter(([, ids]) => ids.length));
}

// Hourly statistics since midnight for lifetime energy counters. The hour
// before midnight is included only for its closing reading (`last` when no
// hour of today has been compiled yet).
async function loadTodayStats(hass, energy) {
  const sources = energySources(energy);
  const midnight = startOfDay(new Date()).getTime();
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: new Date(midnight - 3600000).toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: [...new Set(Object.values(sources).flat())],
    period: "hour",
    types: ["change", "state"],
    units: { energy: "kWh" },
  });
  const sinceMidnight = (rows) => {
    let change = 0;
    let last = null;
    for (const row of rows) {
      if (statStart(row.start) >= midnight) change += Math.max(0, Number(row.change) || 0);
      const state = Number(row.state);
      if (Number.isFinite(state)) last = state;
    }
    return { change, last };
  };
  const out = {};
  for (const [name, ids] of Object.entries(sources)) {
    const rows = statRows(response, ids);
    if (rows.length) out[name] = sinceMidnight(rows);
  }
  // Each sensor of a summed reading on its own too (each inverter's today).
  Object.defineProperty(out, "bySensor", {
    value: Object.fromEntries(Object.values(sources).filter((ids) => ids.length > 1).flat()
      .filter((id) => response?.[id]?.length).map((id) => [id, sinceMidnight(response[id])])),
  });
  return out;
}

// Today's energy of one lifetime counter: from the hourly statistics, plus
// what it added since the last full hour.
function todayOfCounter(stats, entry) {
  const s = stats?.bySensor?.[entry.entityId];
  const now = kwhOf(entry.stateObj);
  return s ? s.change + (isNum(now) && isNum(s.last) ? Math.max(0, now - s.last) : 0) : null;
}

// Virtual storage (#43): `virtual_storage: true` or an object with an
// optional ready net balance `entity` and `negative: show|zero`.
function virtualStorageConfig(config) {
  const vs = config.virtual_storage;
  if (vs === true) return { entity: null, negative: "show", countAsOwn: false };
  if (!vs || typeof vs !== "object" || Array.isArray(vs)) return null;
  return {
    entity: typeof vs.entity === "string" && vs.entity ? vs.entity : null,
    negative: vs.negative === "zero" ? "zero" : "show",
    countAsOwn: vs.count_as_own === true,
  };
}

function startOfHour(date) {
  const d = new Date(date);
  d.setMinutes(0, 0, 0);
  return d;
}

const GRID_COUNTERS = ["gridImport", "gridExport"];

// Grid import and export of every full hour since `start`, from the hourly
// statistics: Map(hour start ms -> { gridImport, gridExport }) in kWh.
async function loadHourlyGrid(hass, energy, start) {
  const ids = GRID_COUNTERS.map((name) => energy[name]?.entityId);
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: start.toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: [...new Set(ids)],
    period: "hour",
    types: ["change"],
    units: { energy: "kWh" },
  });
  const hours = new Map();
  GRID_COUNTERS.forEach((name, i) => {
    for (const row of response?.[ids[i]] || []) {
      const at = statStart(row.start);
      const hour = hours.get(at) || { gridImport: 0, gridExport: 0 };
      hour[name] += Math.max(0, Number(row.change) || 0);
      hours.set(at, hour);
    }
  });
  return hours;
}

// The current hour so far, from the 5-minute statistics: the change since
// the full hour and the last compiled reading, which the live state
// continues (see hourSoFar()).
async function loadCurrentHour(hass, energy) {
  const ids = GRID_COUNTERS.map((name) => energy[name]?.entityId);
  const hourStart = startOfHour(new Date()).getTime();
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: new Date(hourStart - 15 * 60000).toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: [...new Set(ids)],
    period: "5minute",
    types: ["change", "state"],
    units: { energy: "kWh" },
  });
  const out = {};
  GRID_COUNTERS.forEach((name, i) => {
    const rows = response?.[ids[i]] || [];
    if (!rows.length) return;
    let change = 0;
    let last = null;
    for (const row of rows) {
      if (statStart(row.start) >= hourStart) change += Math.max(0, Number(row.change) || 0);
      const state = Number(row.state);
      if (Number.isFinite(state)) last = state;
    }
    out[name] = { change, last };
  });
  return out;
}

// Import and export within the current hour: the compiled 5-minute change
// plus what the counter added since (a counter that went down was reset).
function hourSoFar(resolved, current) {
  if (!current) return null;
  const out = {};
  for (const name of GRID_COUNTERS) {
    const s = current[name];
    if (!s) return null;
    const now = kwhOf(resolved.energy[name]?.stateObj);
    out[name] = s.change + (isNum(now) && isNum(s.last) ? (now >= s.last ? now - s.last : now) : 0);
  }
  return out;
}

// What the utility bills with hourly balancing: the import left after each
// hour's balancing, and the export left over.
function hourlyNet(hours, since, current) {
  if (!hours) return null;
  const net = { gridImport: 0, gridExport: 0 };
  const add = (h) => {
    net.gridImport += Math.max(0, h.gridImport - h.gridExport);
    net.gridExport += Math.max(0, h.gridExport - h.gridImport);
  };
  for (const [at, h] of hours) if (at >= since) add(h);
  if (current) add(current);
  return net;
}

// The virtual storage: this hour's balance (export minus import), the time
// until it resets, and today's hours.
function virtualStorage(hass, resolved, vs, todayHours, current, now = new Date()) {
  const hourStart = startOfHour(now);
  const minutesLeft = Math.max(0, Math.ceil((hourStart.getTime() + 3600000 - now.getTime()) / 60000));
  let value = null;
  let entityId = null;
  if (vs.entity) {
    entityId = vs.entity;
    value = kwhOf(hass.states?.[vs.entity]);
  } else if (current) {
    value = current.gridExport - current.gridImport;
    entityId = resolved.energy.gridExport?.entityId || null;
  }
  let day = null;
  if (todayHours) {
    const hours = [...todayHours.entries()].filter(([at]) => at >= startOfDay(now).getTime() && at < hourStart.getTime()).map(([, h]) => h);
    if (current) hours.push(current);
    day = {
      surplusHours: hours.filter((h) => h.gridExport - h.gridImport > 0.005).length,
      balanced: hours.reduce((sum, h) => sum + Math.min(h.gridImport, h.gridExport), 0),
    };
  }
  const deficit = isNum(value) && value < -0.0005;
  if (deficit && vs.negative === "zero") value = 0;
  return { value, deficit, countAsOwn: vs.countAsOwn, entityId, minutesLeft, progress: ((60 - minutesLeft) / 60) * 100, day };
}

// Today's self-sufficiency, with the energy balanced within the hour counted
// as your own when `virtual_storage: { count_as_own: true }`.
function todayOwnShare(m) {
  const { load, gridImport } = m.today;
  if (!isNum(load) || !isNum(gridImport) || load <= 0.05) return null;
  const v = m.virtualStorage;
  const fromGrid = v?.countAsOwn && v.day ? Math.max(0, gridImport - v.day.balanced) : gridImport;
  return clamp(((load - fromGrid) / load) * 100, 0, 100);
}

// Prices: a number, or a sensor (e.g. the hourly RCE price) whose unit may
// be per kWh, per MWh or per Wh.
function priceSetting(value) {
  if (typeof value === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(value.trim())) return { entity: value.trim() };
  const number = Number.parseFloat(value);
  return Number.isFinite(number) ? { value: number } : null;
}

function priceScale(stateObj) {
  const unit = stateUnit(stateObj).toLowerCase().replace(/\s/g, "");
  return unit.includes("mwh") ? 0.001 : /\/wh$/.test(unit) ? 1000 : 1;
}

// Purchase prices by period (`price_import_periods`): a list of
// { price, from: "07:00", to: "13:00", days: "all" | "workdays" | "weekend",
// months: "4-9" }. The first period that covers a moment gives its price;
// outside every period `price_import` applies. A period may run past
// midnight (22:00–06:00) and its months may run past the new year (10-3).
// With `holidays_as_weekend` Poland's public holidays count as weekend days.
function clockMinutes(value) {
  const m = String(value ?? "").trim().match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!m) return null;
  const minutes = Number(m[1]) * 60 + Number(m[2] || 0);
  return minutes >= 0 && minutes <= 24 * 60 ? minutes : null;
}

function monthSet(value) {
  if (Array.isArray(value)) return new Set(value.map(Number).filter((n) => n >= 1 && n <= 12));
  const m = String(value ?? "").trim().match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
  if (!m) return null;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a < 1 || a > 12 || b < 1 || b > 12) return null;
  const out = new Set();
  for (let k = a; ; k = (k % 12) + 1) { out.add(k); if (k === b) break; }
  return out;
}

function pricePeriods(config) {
  const list = Array.isArray(config.price_import_periods) ? config.price_import_periods : [];
  const periods = list.map((p) => {
    const price = Number.parseFloat(p?.price);
    const from = clockMinutes(p?.from ?? "0:00");
    const to = clockMinutes(p?.to ?? "24:00");
    if (!Number.isFinite(price) || from === null || to === null) return null;
    return { price, from, to, days: ["workdays", "weekend"].includes(p.days) ? p.days : "all", months: monthSet(p.months) };
  }).filter(Boolean);
  return periods.length ? periods : null;
}

// Poland's public holidays of a year as "month-day" keys.
const HOLIDAYS = new Map();
function polishHolidays(year) {
  if (HOLIDAYS.has(year)) return HOLIDAYS.get(year);
  // Easter Sunday (anonymous Gregorian algorithm).
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const easter = new Date(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  const key = (date) => `${date.getMonth() + 1}-${date.getDate()}`;
  const set = new Set(["1-1", "1-6", "5-1", "5-3", "8-15", "11-1", "11-11", "12-25", "12-26", ...(year >= 2025 ? ["12-24"] : [])]);
  for (const offset of [0, 1, 49, 60]) set.add(key(addDays(easter, offset)));
  HOLIDAYS.set(year, set);
  return set;
}

function periodPrice(setting, at) {
  const date = new Date(at);
  const minutes = date.getHours() * 60 + date.getMinutes();
  const holiday = setting.holidays && polishHolidays(date.getFullYear()).has(`${date.getMonth() + 1}-${date.getDate()}`);
  const weekend = date.getDay() === 0 || date.getDay() === 6 || holiday;
  for (const p of setting.schedule) {
    if (p.days === "workdays" && weekend) continue;
    if (p.days === "weekend" && !weekend) continue;
    if (p.months && !p.months.has(date.getMonth() + 1)) continue;
    const inside = p.from <= p.to ? minutes >= p.from && minutes < p.to : minutes >= p.from || minutes < p.to;
    if (inside) return p.price;
  }
  return setting.value ?? 0;
}

// A purchase price from a market price sensor (spot, RCE, Nord Pool,
// ENTSO-E…) with what the tariff adds: `price_import_add` per kWh (margin,
// distribution, excise) and then `price_import_multiplier` (e.g. VAT 1.23).
function adjustPrice(setting, value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return value;
  return (value + (setting?.add || 0)) * (setting?.mult || 1);
}

function currentPrice(states, setting) {
  if (!setting) return null;
  if (setting.schedule) return periodPrice(setting, Date.now());
  if (!setting.entity) return setting.value;
  const stateObj = states?.[setting.entity];
  const value = stateNumber(stateObj);
  return value === null ? null : adjustPrice(setting, value * priceScale(stateObj));
}

// The price of each hour (or month) from the price sensors' long-term
// statistics: { import: Map(start ms -> price per kWh), export: … }. A sensor
// with `state_class: measurement` keeps the mean; one with `total` (e.g.
// Energi Data Service) keeps only the state at the end of each period, which
// is the hour's price for hourly prices (#223). A cost statistic from the
// Energy dashboard gives the hour's cost divided by its energy.
async function loadPriceStats(hass, ids, start, period) {
  // Prices by period or fixed have no statistics to load (#220): Home
  // Assistant refuses a request without statistic ids.
  if (!Object.keys(ids).length) return {};
  const wanted = Object.values(ids).flatMap((id) => (typeof id === "string" ? [id] : [id.cost, id.energy, id.entity].filter(Boolean)));
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: start.toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: [...new Set(wanted)],
    period,
    types: ["mean", "state", "change"],
    units: { energy: "kWh" },
  });
  const out = {};
  // A price sensor's own statistics.
  const fromSensor = (id) => {
    const scale = priceScale(hass.states?.[id]);
    const value = (row) => (Number.isFinite(Number.parseFloat(row.mean)) ? Number(row.mean) : Number.isFinite(Number.parseFloat(row.state)) ? Number(row.state) : null);
    return new Map((response?.[id] || []).filter((row) => value(row) !== null).map((row) => [statStart(row.start), value(row) * scale]));
  };
  for (const [name, id] of Object.entries(ids)) {
    if (typeof id !== "string") {
      const energy = new Map((response?.[id.energy] || []).map((row) => [statStart(row.start), Number.parseFloat(row.change)]));
      const map = id.entity ? fromSensor(id.entity) : new Map();
      for (const row of response?.[id.cost] || []) {
        const kwh = energy.get(statStart(row.start));
        const cost = Number.parseFloat(row.change);
        // Hours with almost no energy give no reliable price.
        if (Number.isFinite(cost) && kwh > 0.05) map.set(statStart(row.start), cost / kwh);
      }
      out[name] = map;
      continue;
    }
    out[name] = fromSensor(id);
  }
  return out;
}

// The price of the hour starting at `at` from loaded statistics: its own, or
// else the nearest known one before it (or after it, before the first), so
// past hours never take the current price (#223). undefined without any.
function statPrice(map, at) {
  if (!map?.size) return undefined;
  const own = map.get(at);
  if (own !== undefined) return own;
  if (!map.sorted) map.sorted = [...map.keys()].sort((a, b) => a - b);
  const keys = map.sorted;
  let lo = 0;
  let hi = keys.length - 1;
  if (at < keys[0]) return map.get(keys[0]);
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (keys[mid] <= at) lo = mid;
    else hi = mid - 1;
  }
  return map.get(keys[lo]);
}

// Savings with prices that change by the hour: for every hour, its energy at
// its mean price. `rows` are energy per hour (or month), `rest` what the
// statistics do not cover yet (the current hour), valued at today's price.
function pricedSavings(rows, rest, price, net) {
  let saved = 0;
  // Also what the energy bought cost and what the energy sold was worth.
  let cost = 0;
  let sold = 0;
  const add = (values, at) => {
    const h = deriveLoadEnergy(values);
    const imported = h.gridImport || 0;
    const exported = h.gridExport || 0;
    const billedImport = net ? Math.max(0, imported - exported) : imported;
    const billedExport = net ? Math.max(0, exported - imported) : exported;
    // Not clipped at zero: an hour that charges the battery from the grid
    // costs money, and later hours earn it back (dynamic tariffs).
    saved += ((h.load || 0) - billedImport) * price("import", at) + billedExport * price("export", at);
    cost += billedImport * price("import", at);
    sold += billedExport * price("export", at);
  };
  for (const row of rows) add(row, row.at);
  if (rest) add(rest, null);
  return { saved, cost, sold };
}

// How the energy sent to the grid is settled (`settlement`):
// - net_billing: sold at the hourly RCE price; without `price_export` the
//   card uses an RCE price sensor it finds (e.g. ProfitEMS, the PSE
//   integration);
// - net_metering: each kWh sent back is worth `metering_ratio` of a kWh
//   bought: 0.8, or 0.7 above 10 kWp;
// - unset: the fixed prices or price sensors as given.
function detectRcePrice(hass) {
  const candidates = Object.values(hass?.states || {}).filter((s) => s.entity_id.startsWith("sensor.")
    && /(^|[^a-z])rce([^a-z]|$)/i.test(`${s.entity_id} ${s.attributes?.friendly_name || ""}`)
    && /\/\s*[km]?wh$/i.test(stateUnit(s)) && stateNumber(s) !== null);
  // One with the hours listed (for the chart) first.
  const hourly = (s) => Object.values(s.attributes || {}).some((v) => Array.isArray(v) && v.length >= 12);
  return (candidates.find(hourly) || candidates[0])?.entity_id || null;
}

// Energy Bill (github.com/gratak/ha-energy-bill), which works out the bill
// from your tariff: its current buy and sell price sensors, by their registry
// keys (in any language) or else by their entity ids. Its sell price already
// includes the deposit multiplier (×1.23).
const ENERGY_BILL_IDS = { buy: /^sensor\..+_(cena_zakupu_teraz|current_buy_price)$/, sell: /^sensor\..+_(cena_sprzedazy_teraz|current_sell_price)$/ };
function energyBillKind(hass, entityId) {
  const entry = hass?.entities?.[entityId];
  if (entry?.platform === "energy_bill") return { buy_price: "buy", sell_price: "sell" }[entry.translation_key] || null;
  return Object.keys(ENERGY_BILL_IDS).find((kind) => ENERGY_BILL_IDS[kind].test(entityId || "")) || null;
}
function energyBillPrices(hass) {
  const found = {};
  for (const [entityId, state] of Object.entries(hass?.states || {})) {
    const kind = entityId.startsWith("sensor.") ? energyBillKind(hass, entityId) : null;
    if (kind && !found[kind] && stateNumber(state) !== null) found[kind] = entityId;
  }
  return found.buy || found.sell ? found : null;
}

// The Energy dashboard's grid prices (#223): what Home Assistant counts the
// costs with, used when the card has no prices of its own. Each direction
// takes the first meter with a price: its cost (compensation) statistic, a
// price sensor, or a fixed price. With a price sensor Home Assistant counts
// the costs in a sensor of its own; divided by the energy they give each
// hour's exact price, also for prices by the quarter of an hour.
function energyDashboardPrices(prefs, hass) {
  const states = hass?.states || {};
  const text = (value) => (typeof value === "string" && value ? value : null);
  const out = {};
  for (const source of Array.isArray(prefs?.energy_sources) ? prefs.energy_sources : []) {
    if (source?.type !== "grid") continue;
    // Since Home Assistant 2026.3 a grid source is one import and one export
    // meter, with the export's prices in fields of their own; before that it
    // held lists of meters.
    const old = Array.isArray(source.flow_from) || Array.isArray(source.flow_to);
    const flows = (list) => (Array.isArray(list) ? list.filter(Boolean) : []);
    const sides = {
      import: (old ? flows(source.flow_from) : [source]).map((f) => ({ energy: f.stat_energy_from, cost: f.stat_cost, entity: f.entity_energy_price, fixed: f.number_energy_price })),
      export: old
        ? flows(source.flow_to).map((f) => ({ energy: f.stat_energy_to, cost: f.stat_compensation, entity: f.entity_energy_price, fixed: f.number_energy_price }))
        : [{ energy: source.stat_energy_to, cost: source.stat_compensation, entity: source.entity_energy_price_export, fixed: source.number_energy_price_export }],
    };
    for (const [kind, meters] of Object.entries(sides)) {
      for (const { energy, cost, entity, fixed } of meters) {
        if (out[kind] || !text(energy)) continue;
        const counted = text(prefs.cost_sensors?.[energy]);
        if (text(cost)) out[kind] = { cost, energy };
        else if (text(entity) && states[entity]) out[kind] = counted ? { entity, cost: counted, energy } : { entity };
        else if (fixed !== null && fixed !== undefined && fixed !== "" && Number.isFinite(Number(fixed))) out[kind] = { value: Number(fixed) };
        else if (text(entity) && counted) out[kind] = { cost: counted, energy };
      }
    }
  }
  return out.import || out.export ? out : null;
}

// What a price setting reads from the statistics: a price sensor, or a cost
// statistic with its energy (and the price sensor for hours without energy).
function priceStatSource(setting) {
  if (setting?.cost) return { cost: setting.cost, energy: setting.energy, ...(setting.entity ? { entity: setting.entity } : {}) };
  return setting?.entity || null;
}

function meteringRatio(config) {
  const ratio = Number.parseFloat(config.metering_ratio);
  if (ratio > 0 && ratio <= 1) return ratio;
  return (positiveNumber(config.pv_capacity) || 0) > 10 ? 0.7 : 0.8;
}

function effectivePrices(hass, config) {
  const prices = { import: priceSetting(config.price_import), export: priceSetting(config.price_export), ratio: null, detected: null, factor: 1 };
  // Energy Bill's prices when the card has none of its own.
  const own = config.price_import !== undefined || config.price_import_periods !== undefined || config.price_export !== undefined;
  const bill = own ? null : energyBillPrices(hass);
  if (bill?.buy) prices.import = { entity: bill.buy };
  // Else the Energy dashboard's prices (`energy_prices: false` turns that off).
  const dashboard = own || bill || config.energy_prices === false ? null : energyDashboardPrices(typeof SHARED_CACHE === "undefined" ? null : SHARED_CACHE.get("energy-prefs")?.data, hass);
  if (dashboard?.import) prices.import = dashboard.import;
  prices.dashboard = dashboard;
  // Purchase prices by period, around a fixed price for the rest of the time.
  const periods = pricePeriods(config);
  if (periods && !prices.import?.entity) prices.import = { schedule: periods, value: prices.import?.value ?? 0, holidays: config.holidays_as_weekend === true };
  if (prices.import?.entity) {
    const add = Number.parseFloat(config.price_import_add);
    const mult = Number.parseFloat(config.price_import_multiplier);
    if (Number.isFinite(add)) prices.import.add = add;
    if (mult > 0) prices.import.mult = mult;
  }
  // Net-billing: the value of the energy sold is credited to the prosumer
  // deposit multiplied by 1.23 (billing_factor: 1 turns that off).
  if (config.settlement === "net_billing") {
    const factor = Number.parseFloat(config.billing_factor);
    prices.factor = factor > 0 ? factor : 1.23;
  }
  if (bill?.sell && config.settlement !== "net_metering") prices.export = { entity: bill.sell };
  if (dashboard?.export && config.settlement !== "net_metering") prices.export = dashboard.export;
  if (config.settlement === "net_billing" && !prices.export) {
    prices.detected = detectRcePrice(hass);
    if (prices.detected) prices.export = { entity: prices.detected };
  }
  // Energy Bill's sell price is already multiplied for the deposit.
  if (prices.export?.entity && energyBillKind(hass, prices.export.entity) === "sell" && !(Number.parseFloat(config.billing_factor) > 0)) prices.factor = 1;
  if (config.settlement === "net_metering") {
    prices.ratio = meteringRatio(config);
    prices.export = null;
  }
  return prices;
}

// Prices for the price chart, from the attributes of the price sensors.
// Reads the common formats: lists of { start, price } items (ProfitEMS
// "prices", Nord Pool "raw_today", Tibber, PSE RCE, OTE…) and lists of plain
// numbers per day ("today", "tomorrow"). Each price keeps its own interval:
// an hour, half an hour or a quarter of an hour (#187), also mixed (hourly
// tomorrow, quarter-hourly today).
const PRICE_START_KEYS = ["start", "start_time", "starts_at", "startsAt", "period_start", "time", "datetime", "from"];
const PRICE_END_KEYS = ["end", "end_time", "ends_at", "endsAt", "period_end", "till"];
const PRICE_VALUE_KEYS = ["price", "value", "price_per_kwh", "total"];
const PRICE_STEPS = [15, 30, 60];
// How far back Home Assistant's 5-minute statistics reach (kept 10 days).
const FINE_STATS_DAYS = 9;

// Each listed price with the instant it starts and ends.
function priceItems(stateObj, now = new Date()) {
  const attrs = stateObj?.attributes || {};
  const items = [];
  for (const value of Object.values(attrs)) {
    if (!Array.isArray(value) || !value.length || typeof value[0] !== "object" || value[0] === null) continue;
    const list = [];
    for (const item of value) {
      const startKey = PRICE_START_KEYS.find((k) => item?.[k] !== undefined);
      const valueKey = PRICE_VALUE_KEYS.find((k) => isNum(Number.parseFloat(item?.[k])));
      const start = startKey ? Date.parse(item[startKey]) : NaN;
      if (!valueKey || !Number.isFinite(start)) continue;
      const endKey = PRICE_END_KEYS.find((k) => item?.[k] !== undefined);
      list.push({ start, end: endKey ? Date.parse(item[endKey]) : NaN, value: Number.parseFloat(item[valueKey]) });
    }
    list.sort((a, b) => a.start - b.start);
    // Without an end, a price lasts until the next one, the last one as long
    // as the shortest gap in its list (at most an hour).
    const gaps = list.slice(1).map((it, k) => it.start - list[k].start).filter((g) => g > 0);
    const gap = Math.min(3600000, ...gaps);
    list.forEach((it, k) => {
      if (Number.isFinite(it.end) && it.end > it.start) return;
      const next = list[k + 1];
      it.end = next && next.start > it.start && next.start - it.start <= 3600000 ? next.start : it.start + gap;
    });
    items.push(...list);
  }
  if (!items.length) {
    for (const [key, offset] of [["today", 0], ["tomorrow", 1]]) {
      const list = attrs[key];
      if (!Array.isArray(list) || !list.length || !list.every((v) => v === null || isNum(Number.parseFloat(v)))) continue;
      // The day's real length: 23 or 25 hours when the clocks change.
      const base = startOfDay(addDays(now, offset)).getTime();
      const step = (startOfDay(addDays(now, offset + 1)).getTime() - base) / list.length;
      list.forEach((v, k) => v !== null && items.push({ start: base + k * step, end: base + (k + 1) * step, value: Number.parseFloat(v) }));
    }
  }
  return items;
}

// The interval of a sensor's prices in minutes: 15, 30 or 60.
function priceStep(items) {
  const shortest = Math.min(Infinity, ...items.map((it) => it.end - it.start).filter((d) => d > 0));
  return PRICE_STEPS.find((s) => shortest <= s * 60000 + 1000) || 60;
}

// The start of the interval (`step` minutes) an instant falls in.
function slotStart(ms, step) {
  const date = new Date(ms);
  date.setMinutes(Math.floor(date.getMinutes() / step) * step, 0, 0);
  return date.getTime();
}

// The mean price of each interval of `step` minutes, as a Map.
function priceSlots(items, step, scale) {
  const slots = new Map();
  for (const it of items) {
    if (!isNum(it.value)) continue;
    for (let at = slotStart(it.start, step); at < it.end; at += step * 60000) {
      const slot = slots.get(at) || { sum: 0, n: 0 };
      slot.sum += it.value * scale;
      slot.n += 1;
      slots.set(at, slot);
    }
  }
  return slots;
}

function priceChartData(hass, config, now = new Date()) {
  const effective = { ...effectivePrices(hass, config) };
  // Energy Bill's prices list no hours: the bars then come from an RCE sensor
  // that does.
  if (effective.export?.entity && energyBillKind(hass, effective.export.entity)) {
    const rce = detectRcePrice(hass);
    if (rce && priceItems(hass.states[rce], now).length) effective.export = { entity: rce };
  }
  const listed = [effective.export, effective.import].filter((p) => p?.entity && hass?.states?.[p.entity])
    .map((setting) => ({ setting, stateObj: hass.states[setting.entity], items: priceItems(hass.states[setting.entity], now) }))
    .filter((p) => p.items.length);
  if (!listed.length) return null;
  const main = listed[0];
  // The other price as a line over the bars (#187): the import price when the
  // bars are the export's, from its sensor or its periods.
  const other = effective.export && effective.import && main.setting === effective.export
    ? (listed.find((p) => p.setting === effective.import) || (effective.import.schedule ? { setting: effective.import } : null)) : null;
  const step = Math.min(priceStep(main.items), other?.items ? priceStep(other.items) : 60);
  const stepMs = step * 60000;
  const from = startOfDay(now).getTime();
  const to = startOfDay(addDays(now, 2)).getTime();
  const series = (p) => [...priceSlots(p.items, step, priceScale(p.stateObj)).entries()].filter(([at]) => at >= from && at < to).sort((a, b) => a[0] - b[0])
    .map(([at, slot]) => ({ at, price: adjustPrice(p.setting, slot.sum / slot.n) }));
  const hours = series(main);
  if (hours.length < 2) return null;
  let line = null;
  if (other) {
    const values = other.items ? new Map(series(other).map((h) => [h.at, h.price])) : null;
    line = hours.map((h) => (values ? values.get(h.at) : periodPrice(other.setting, h.at)));
    if (line.filter(isNum).length < 2) line = null;
  }
  const nowAt = slotStart(now.getTime(), step);
  const ahead = hours.filter((h) => h.at >= nowAt);
  const pick = (better) => ahead.reduce((best, h) => (!best || better(h.price, best.price) ? h : best), null);
  // The cheapest hours in a row among the coming ones (`price_window`,
  // 3 hours unless set; false turns it off), and the coming intervals with a
  // negative price as ranges.
  const span = config.price_window === false ? 0 : clamp(Math.round(positiveNumber(config.price_window) || 3), 1, 12);
  const perHour = 60 / step;
  const slots = span * perHour;
  let best = null;
  for (let i = 0; slots && i + slots <= ahead.length; i++) {
    const run = ahead.slice(i, i + slots);
    if (run[slots - 1].at - run[0].at !== (slots - 1) * stepMs) continue;
    const mean = run.reduce((sum, h) => sum + h.price, 0) / slots;
    if (!best || mean < best.price - 1e-9) best = { from: run[0].at, to: run[slots - 1].at + stepMs, price: mean, hours: span };
  }
  const negative = [];
  for (const h of ahead) {
    if (h.price >= 0) continue;
    const last = negative[negative.length - 1];
    if (last && last.to === h.at) last.to = h.at + stepMs;
    else negative.push({ from: h.at, to: h.at + stepMs });
  }
  return {
    entityId: main.setting.entity,
    hours,
    step,
    line,
    lineIs: line ? "import" : null,
    // Not worth a line when every coming hour costs the same.
    window: best && ahead.some((h) => Math.abs(h.price - ahead[0].price) > 1e-9) && ahead.length > slots ? best : null,
    negative,
    nowAt,
    current: currentPrice(hass.states, main.setting),
    cheapest: pick((a, b) => a < b),
    priciest: pick((a, b) => a > b),
  };
}

// PV production forecast (#69) from forecast sensors such as Solcast or
// The sun around the house (#222). Where the sun is: azimuth (degrees
// clockwise from north) and elevation above the horizon, from the date and
// the place (a short form of NOAA's formulas, within a few tenths of a
// degree of Home Assistant's own `sun.sun`).
function sunPosition(date, lat, lon) {
  const rad = Math.PI / 180;
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const mean = (280.46 + 0.9856474 * n) % 360;
  const anomaly = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lambda = (mean + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * rad;
  const tilt = (23.439 - 0.0000004 * n) * rad;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda));
  const sidereal = (((18.697374558 + 24.06570982441908 * n) % 24) + 24) % 24;
  const hour = (sidereal * 15 + lon) * rad - ra;
  const phi = lat * rad;
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour));
  const az = Math.atan2(-Math.sin(hour), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(hour));
  return { az: (((az / rad) % 360) + 360) % 360, el: el / rad };
}

// The sun's day: its path above the horizon every 10 minutes, sunrise,
// sunset and the highest point. Kept per day and place.
const SUN_HORIZON = -0.833;
const SUN_DAYS = new Map();
function sunDay(date, lat, lon) {
  const start = startOfDay(date).getTime();
  const key = `${start}|${lat}|${lon}`;
  if (SUN_DAYS.has(key)) return SUN_DAYS.get(key);
  const day = { rise: null, set: null, top: null, path: [], hours: [] };
  let prev = null;
  for (let at = start; at <= start + 86400000; at += 120000) {
    const p = sunPosition(new Date(at), lat, lon);
    const up = p.el >= SUN_HORIZON;
    // The moment it crosses the horizon, between the two samples.
    const cross = () => Math.round(at - 120000 + (120000 * (SUN_HORIZON - prev.el)) / (p.el - prev.el));
    if (prev && up && !prev.up) day.rise = { at: cross(), az: p.az };
    if (prev && !up && prev.up) day.set = { at: cross(), az: prev.az };
    if (up && (!day.top || p.el > day.top.el)) day.top = { at, az: p.az, el: p.el };
    if (up && (at - start) % 600000 === 0) day.path.push({ at, az: p.az, el: Math.max(0, p.el) });
    if (up && (at - start) % 3600000 === 0 && at < start + 86400000) day.hours.push({ at, az: p.az, el: Math.max(0, p.el) });
    prev = { ...p, up };
  }
  // The path from the horizon to the horizon.
  if (day.rise) day.path.unshift({ at: day.rise.at, az: day.rise.az, el: 0 });
  if (day.set) day.path.push({ at: day.set.at, az: day.set.az, el: 0 });
  day.path.sort((a, b) => a.at - b.at);
  if (SUN_DAYS.size > 8) SUN_DAYS.clear();
  SUN_DAYS.set(key, day);
  return day;
}

// `sun: true` or `sun: { orientation, irradiance, latitude, longitude }`:
// the place from Home Assistant's settings, the sun's position now from
// `sun.sun` when there is one, the house's orientation (the compass
// direction its front faces) and a light sensor (W/m²).
function sunData(hass, config, now = new Date()) {
  const opt = config.sun && typeof config.sun === "object" ? config.sun : {};
  const lat = Number.parseFloat(opt.latitude ?? hass?.config?.latitude);
  const lon = Number.parseFloat(opt.longitude ?? hass?.config?.longitude);
  const located = Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90;
  const state = hass?.states?.["sun.sun"];
  const ha = { az: Number.parseFloat(state?.attributes?.azimuth), el: Number.parseFloat(state?.attributes?.elevation) };
  const pos = Number.isFinite(ha.az) && Number.isFinite(ha.el) ? ha : located ? sunPosition(now, lat, lon) : null;
  if (!pos) return null;
  const today = located ? sunDay(now, lat, lon) : null;
  const yesterday = located ? sunDay(addDays(now, -1), lat, lon) : null;
  const length = (d) => (d?.rise && d?.set ? d.set.at - d.rise.at : null);
  const orientation = Number.parseFloat(opt.orientation);
  const light = typeof opt.irradiance === "string" ? hass?.states?.[opt.irradiance] : null;
  // When the house's front has the sun: the times the sun is up and less
  // than 90° from the way the front faces.
  let front = null;
  if (Number.isFinite(orientation) && today) {
    front = [];
    for (const p of today.path) {
      const off = Math.abs(((p.az - orientation + 540) % 360) - 180);
      const last = front.at(-1);
      if (off < 90 && last && last.open) last.to = p.at;
      else if (off < 90) front.push({ from: p.at, to: p.at, open: true });
      else if (last) last.open = false;
    }
    front = front.filter((r) => r.to > r.from).map(({ from, to }) => ({ from, to }));
  }
  // What comes next: today's sunset while the sun is up, else the next sunrise.
  const nextRise = today?.rise && today.rise.at > now.getTime() ? today.rise : located ? sunDay(addDays(now, 1), lat, lon).rise : null;
  const up = pos.el >= SUN_HORIZON;
  return {
    at: now.getTime(),
    upcoming: up ? (today?.set ? { kind: "set", at: today.set.at } : null) : nextRise ? { kind: "rise", at: nextRise.at } : null,
    front,
    now: { az: pos.az, el: pos.el, up },
    day: today,
    dayLength: length(today),
    dayChange: isNum(length(today)) && isNum(length(yesterday)) ? length(today) - length(yesterday) : null,
    orientation: Number.isFinite(orientation) ? ((orientation % 360) + 360) % 360 : null,
    irradiance: light && stateNumber(light) !== null ? { value: stateNumber(light), unit: stateUnit(light) || "W/m²", entityId: light.entity_id } : null,
    entityId: state ? "sun.sun" : null,
  };
}

// The forecast sensors of Solcast or Forecast.Solar, found by their usual
// entity ids, for the quick start: { today, remaining, tomorrow }.
function detectPvForecast(hass) {
  const states = hass?.states || {};
  const find = (pattern) => Object.keys(states).filter((id) => id.startsWith("sensor.") && pattern.test(id) && kwhOf(states[id]) !== null).sort()[0] || "";
  const today = find(/_(forecast_today|energy_production_today)(_\d+)?$/);
  if (!today) return null;
  return {
    today,
    remaining: find(/_(forecast_remaining_today|energy_production_today_remaining)(_\d+)?$/),
    tomorrow: find(/_(forecast_tomorrow|energy_production_tomorrow)(_\d+)?$/),
  };
}

// Forecast.Solar: `pv_forecast: { today, remaining, days: [...] }`, where
// `days` lists the sensors for tomorrow and the days after it.
// The hourly PV forecast as average watts per hour, keyed by the hour's
// start (ms). Solcast keeps it in the forecast sensors' attributes:
// detailedHourly, or detailedForecast by the half hour (pv_estimate in kW).
function forecastHoursFromStates(hass, config, allDays = false) {
  const f = config.pv_forecast;
  if (!f || typeof f !== "object" || Array.isArray(f) || (f.hourly === false && !allDays)) return null;
  const hours = new Map();
  const counts = new Map();
  for (const id of [f.today, ...(Array.isArray(f.days) ? f.days.slice(0, allDays ? undefined : 1) : [])]) {
    const a = typeof id === "string" ? hass?.states?.[id]?.attributes : null;
    const list = Array.isArray(a?.detailedHourly) ? a.detailedHourly : Array.isArray(a?.detailedForecast) ? a.detailedForecast : null;
    for (const item of list || []) {
      const at = Date.parse(item?.period_start);
      const kw = Number.parseFloat(item?.pv_estimate);
      if (!Number.isFinite(at) || !Number.isFinite(kw)) continue;
      const hour = new Date(at);
      hour.setMinutes(0, 0, 0);
      const key = hour.getTime();
      hours.set(key, (hours.get(key) || 0) + kw * 1000);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  for (const [key, sum] of hours) hours.set(key, sum / counts.get(key));
  return hours.size ? hours : null;
}

// The same from Home Assistant's energy forecast (Forecast.Solar, Solcast or
// any integration chosen in the Energy dashboard): watt-hours per hour,
// summed over the forecast entries (e.g. Forecast.Solar's roof planes).
async function loadEnergyForecastHours(hass) {
  let response = null;
  try {
    response = await hass.callWS({ type: "energy/solar_forecast" });
  } catch (error) {
    // No forecast set up in the Energy dashboard.
  }
  const hours = new Map();
  for (const entry of Object.values(response || {})) {
    for (const [at, wh] of Object.entries(entry?.wh_hours || {})) {
      const ms = Date.parse(at);
      const value = Number(wh);
      if (Number.isFinite(ms) && Number.isFinite(value)) hours.set(ms, (hours.get(ms) || 0) + value);
    }
  }
  return hours.size ? hours : null;
}

// The hourly forecast on the chart's buckets: each hour's average power at
// the middle of the hour, straight lines in between; nothing outside the
// forecast's hours.
function forecastSeries(hours, spec) {
  if (!hours?.size) return null;
  const HOUR = 3600000;
  const series = Array.from({ length: spec.count }, (_, i) => {
    const t = spec.start.getTime() + (i + 0.5) * spec.bucketMs;
    const base = new Date(t - HOUR / 2);
    base.setMinutes(0, 0, 0);
    const a = base.getTime();
    const before = hours.get(a);
    const after = hours.get(a + HOUR);
    if (!isNum(before) && !isNum(after)) return null;
    if (!isNum(before) || !isNum(after)) return isNum(before) ? (t - a - HOUR / 2 <= HOUR / 2 ? before : null) : (a + HOUR + HOUR / 2 - t <= HOUR / 2 ? after : null);
    const share = (t - (a + HOUR / 2)) / HOUR;
    return Math.max(0, before + (after - before) * share);
  });
  return series.some((v) => isNum(v) && v > 0) ? series : null;
}

function pvForecastData(hass, config, today, now = new Date()) {
  const f = config.pv_forecast;
  if (!f || typeof f !== "object" || Array.isArray(f)) return null;
  const states = hass?.states || {};
  const read = (id) => (typeof id === "string" ? kwhOf(states[id]) : null);
  const total = read(f.today);
  const remaining = read(f.remaining);
  const ids = Array.isArray(f.days) ? f.days : [];
  // Solcast: the pessimistic (10%) and optimistic (90%) estimate of a day.
  // `range: false` leaves it out.
  const range = (id) => {
    if (f.range === false) return {};
    const a = typeof id === "string" ? states[id]?.attributes : null;
    const low = Number.parseFloat(a?.estimate10);
    const high = Number.parseFloat(a?.estimate90);
    return Number.isFinite(low) && Number.isFinite(high) && high >= low ? { low, high } : {};
  };
  const days = [{ date: startOfDay(now), value: total, entityId: f.today, today: true, ...range(f.today) }, ...ids.map((id, i) => ({
    date: startOfDay(addDays(now, i + 1)),
    value: read(id),
    entityId: id,
    ...range(id),
  }))].filter((d) => isNum(d.value));
  if (!days.length && !isNum(remaining)) return null;
  return { total, remaining, produced: isNum(today.solar) ? today.solar : null, days, entityId: f.remaining || f.today };
}

// One day's forecast hour by hour (#163), for the panel under the PV
// forecast: each hour's expected energy (kWh) and, for today, what was
// produced; the hours from the first to the last with sun, and the peak.
function pvDayHours(date, forecast, actual, now = new Date()) {
  if (!forecast?.size) return null;
  const end = startOfDay(addDays(date, 1)).getTime();
  const rows = [];
  for (const at = new Date(startOfDay(date)); at.getTime() < end; at.setHours(at.getHours() + 1)) {
    const ms = at.getTime();
    const next = new Date(ms);
    next.setHours(next.getHours() + 1);
    const w = forecast.get(ms);
    const kwh = actual?.get(ms);
    rows.push({
      at: ms,
      forecast: isNum(w) ? Math.max(0, w) / 1000 : null,
      actual: actual && ms <= now.getTime() && isNum(kwh) ? Math.max(0, kwh) : null,
      done: next.getTime() <= now.getTime(),
      current: ms <= now.getTime() && next.getTime() > now.getTime(),
    });
  }
  const lit = (r) => (r.forecast || 0) > 0.005 || (r.actual || 0) > 0.005;
  const first = rows.findIndex(lit);
  if (first < 0 || !rows.some((r) => isNum(r.forecast))) return null;
  let last = rows.length - 1;
  while (last > first && !lit(rows[last])) last--;
  const hours = rows.slice(first, last + 1);
  const peak = hours.reduce((best, r) => ((r.forecast || 0) > (best?.forecast || 0) ? r : best), null);
  // Today: what came so far against what the hours gone were expected to bring.
  const gone = hours.filter((r) => r.done && isNum(r.forecast) && isNum(r.actual));
  const expected = gone.reduce((sum, r) => sum + r.forecast, 0);
  const produced = gone.reduce((sum, r) => sum + (r.actual || 0), 0);
  return { hours, peak, expected: gone.length ? expected : null, produced: gone.length ? produced : null };
}

// How an hour did against its forecast: over, under or as expected (±10%).
function pvHourState(r) {
  if (!isNum(r.actual) || !r.done) return "";
  const f = r.forecast || 0;
  if (f < 0.02) return r.actual > 0.02 ? "over" : "";
  const ratio = r.actual / f;
  return ratio >= 1.1 ? "over" : ratio <= 0.9 ? "under" : "even";
}

// The short note at the solar reading: what is still expected today.
function pvForecastNote(m) {
  const f = m.pvForecast;
  if (!f) return "";
  if (isNum(f.remaining)) return fill(m.t.pvLeft, { kwh: formatEnergy(f.remaining, m.locale) });
  return isNum(f.total) ? fill(m.t.pvForecastNote, { kwh: formatEnergy(f.total, m.locale) }) : "";
}

// Long-term statistics query for a period other than today.
// The statistics behind a period. `offset` steps back by whole periods
// (browsing with the arrows): a day, three days, a week, a month or a year;
// a period in the past has an end.
function statsSpec(period, offset = 0, config = {}) {
  const now = new Date();
  const k = Math.max(0, Math.round(Number(offset)) || 0);
  const span = (start, days) => ({ start, end: k ? addDays(start, days) : undefined });
  // The billing period (`billing_period:`), a month without it. `until`: when
  // the period ends, also while it runs.
  const billing = period === "billing" ? billingSpan(config.billing_period, now, k) : null;
  if (billing) return { period, start: billing.start, end: k ? billing.end : undefined, until: billing.end, statPeriod: "day", ttl: k ? 60 * 60000 : 15 * 60000 };
  if (period === "billing") return { ...statsSpec("month", offset), period };
  // This week, from Monday (the consumers' cost).
  if (period === "week") {
    const monday = startOfDay(addDays(now, -((now.getDay() + 6) % 7) - 7 * k));
    return { period, ...span(monday, 7), statPeriod: "day", ttl: k ? 60 * 60000 : 15 * 60000 };
  }
  if (period === "today") return { period, ...span(startOfDay(addDays(now, -k)), 1), statPeriod: "hour", ttl: k ? 60 * 60000 : 5 * 60000 };
  if (period === "3d") return { period, ...span(startOfDay(addDays(now, -2 - 3 * k)), 3), statPeriod: "day", ttl: k ? 60 * 60000 : 15 * 60000 };
  if (period === "7d") return { period, ...span(startOfDay(addDays(now, -6 - 7 * k)), 7), statPeriod: "day", ttl: k ? 60 * 60000 : 15 * 60000 };
  if (period === "month" || period === "last_month") {
    // The previous month is the current one a month back, and always ended.
    const back = k + (period === "last_month" ? 1 : 0);
    const start = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const end = back ? new Date(now.getFullYear(), now.getMonth() - back + 1, 1) : undefined;
    return { period, start, end, statPeriod: "day", ttl: back ? 60 * 60000 : 15 * 60000 };
  }
  if (period === "year") {
    const start = new Date(now.getFullYear() - k, 0, 1);
    return { period, start, end: k ? new Date(now.getFullYear() - k + 1, 0, 1) : undefined, statPeriod: "month", ttl: 60 * 60000 };
  }
  return { period, start: new Date(2015, 0, 1), statPeriod: "month", ttl: 60 * 60000 };
}

// The dates a period covers, for the line between the arrows.
function periodRangeLabel(spec, locale) {
  const last = addDays(spec.end || new Date(), spec.end ? -1 : 0);
  const day = (d, opts) => d.toLocaleDateString(locale, opts);
  if (spec.period === "today") return day(spec.start, { weekday: "short", day: "numeric", month: "short" });
  if (spec.period === "3d" || spec.period === "7d") {
    const sameMonth = spec.start.getMonth() === last.getMonth();
    return `${day(spec.start, sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" })} – ${day(last, { day: "numeric", month: "short", year: last.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined })}`;
  }
  if (spec.period === "month" || spec.period === "last_month") return day(spec.start, { month: "long", year: "numeric" });
  if (spec.period === "billing" && spec.until) {
    // The whole billing period, also while it runs.
    const end = addDays(spec.until, -1);
    const year = end.getFullYear() !== new Date().getFullYear() || spec.start.getFullYear() !== end.getFullYear() ? "numeric" : undefined;
    return `${day(spec.start, { day: "numeric", month: "short", year: spec.start.getFullYear() !== end.getFullYear() ? "numeric" : undefined })} – ${day(end, { day: "numeric", month: "short", year })}`;
  }
  if (spec.period === "year") return String(spec.start.getFullYear());
  return "";
}

async function loadStatistics(hass, spec, energy) {
  const sources = energySources(energy);
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: spec.start.toISOString(),
    end_time: (spec.end || new Date()).toISOString(),
    statistic_ids: [...new Set(Object.values(sources).flat())],
    period: spec.statPeriod,
    types: ["change"],
    units: { energy: "kWh" },
  });
  const byKey = new Map();
  for (const [name, ids] of Object.entries(sources)) {
    for (const row of statRows(response, ids)) {
      const start = new Date(statStart(row.start));
      const key = spec.statPeriod === "month" ? `${start.getFullYear()}-${start.getMonth()}` : spec.statPeriod === "hour" ? String(start.getTime()) : start.toDateString();
      const bucket = byKey.get(key) || { start };
      bucket[name] = Math.max(0, Number(row.change) || 0);
      byKey.set(key, bucket);
    }
  }
  let buckets;
  if (spec.statPeriod === "day") {
    // A fixed day axis, so a missing day shows as a gap instead of shifting.
    buckets = [];
    for (let day = new Date(spec.start); spec.end ? day < spec.end : day <= new Date(); day = addDays(day, 1)) {
      buckets.push(byKey.get(day.toDateString()) || { start: new Date(day) });
    }
  } else {
    buckets = [...byKey.values()].sort((a, b) => a.start - b.start);
  }
  return { buckets };
}

// Statistics are compiled hourly; today's bucket comes from the live Today
// sensors instead so the totals do not lag behind.
function withLiveToday(buckets, spec, today) {
  if (spec.statPeriod !== "day") return buckets;
  const key = new Date().toDateString();
  return buckets.map((bucket) => {
    if (bucket.start.toDateString() !== key) return bucket;
    const next = { ...bucket };
    for (const name of ENERGY_ORDER) if (isNum(today[name])) next[name] = today[name];
    return next;
  });
}

function sumBuckets(buckets) {
  const totals = {};
  for (const name of ENERGY_ORDER) {
    const values = buckets.map((bucket) => bucket[name]).filter(isNum);
    totals[name] = values.length ? values.reduce((sum, value) => sum + value, 0) : null;
  }
  return totals;
}

// Options renamed before 1.0; the old names keep working.
const OPTION_ALIASES = { show_autarky: "show_self_sufficiency" };

function migrateConfig(config) {
  const next = { ...config };
  for (const [old, current] of Object.entries(OPTION_ALIASES)) {
    if (old in next) {
      if (!(current in next)) next[current] = next[old];
      delete next[old];
    }
  }
  return next;
}

// `net`: with virtual storage, the import and export left after hourly
// balancing (see hourlyNet()).
function periodSummary(totals, config, t, locale, net = null, money = undefined) {
  const { solar, load, gridImport, gridExport } = totals;
  const items = [];
  const show = (key) => config[key] !== false;
  const hasSolar = show("show_solar");
  const countAsOwn = Boolean(net) && virtualStorageConfig(config)?.countAsOwn;
  const ownImport = countAsOwn ? net.gridImport : gridImport;
  if (show("show_self_sufficiency") && isNum(load) && isNum(ownImport) && load > 0.05) {
    items.push(["autarky", t.autarky, formatPercent(clamp(((load - ownImport) / load) * 100, 0, 100), locale)]);
  }
  // Both values, unless the balanced energy already counts as your own.
  if (!countAsOwn && net && show("show_self_sufficiency") && isNum(load) && load > 0.05) {
    items.push(["autarky", t.autarkyHourly, formatPercent(clamp(((load - net.gridImport) / load) * 100, 0, 100), locale)]);
  }
  if (hasSolar && show("show_self_use") && isNum(solar) && isNum(gridExport) && solar > 0.05) {
    items.push(["selfuse", t.selfUse, formatPercent(clamp(((solar - gridExport) / solar) * 100, 0, 100), locale)]);
  }
  // Prices from sensors: worked out hour by hour by the card (money), "…"
  // while the statistics load.
  if (money !== undefined) {
    // Without an import price there is nothing to save against: the value
    // of the energy sold instead.
    const label = money?.kind === "exportValue" ? t.exportValue : t.savings;
    const value = money?.value;
    const amount = (v) => `${formatNumber(v, locale, 2)} ${config.currency ?? t.currency}`.trim();
    if (show("show_savings")) items.push(["money", label, isNum(value) ? amount(value) : "…"]);
    // show_costs: what the energy bought cost and what the energy sold was worth.
    if (config.show_costs === true && money?.kind !== "exportValue") {
      if (isNum(money?.cost)) items.push(["cost", t.importCost, amount(money.cost)]);
      if (isNum(money?.sold) && money.sold > 0.005) items.push(["sold", t.exportValue, amount(money.sold)]);
    }
    return items.concat(periodSummaryRest(totals, config, t, locale));
  }
  const priceImport = positiveNumber(config.price_import);
  if (show("show_savings") && priceImport !== null && isNum(load) && isNum(gridImport)) {
    const priceExport = positiveNumber(config.price_export) || 0;
    // Hourly balancing: billed are only the import and export left after it.
    const billedImport = net ? net.gridImport : gridImport;
    const billedExport = net ? net.gridExport : gridExport;
    const saved = (load - billedImport) * priceImport + (isNum(billedExport) ? billedExport : 0) * priceExport;
    const amount = (v) => `${formatNumber(v, locale, 2)} ${config.currency ?? t.currency}`.trim();
    items.push(["money", t.savings, amount(saved)]);
    if (config.show_costs === true) {
      items.push(["cost", t.importCost, amount(billedImport * priceImport)]);
      if (priceExport && isNum(billedExport) && billedExport > 0.005) items.push(["sold", t.exportValue, amount(billedExport * priceExport)]);
    }
  }
  return items.concat(periodSummaryRest(totals, config, t, locale));
}

// The summary items after the savings: avoided CO₂ and the specific yield.
function periodSummaryRest(totals, config, t, locale) {
  const { solar } = totals;
  const items = [];
  const show = (key) => config[key] !== false;
  const hasSolar = show("show_solar");
  if (hasSolar && show("show_co2") && isNum(solar)) {
    const factor = Number.parseFloat(config.co2_factor);
    const kg = solar * (Number.isFinite(factor) && factor >= 0 ? factor : 0.5);
    items.push(["co2", t.co2, kg >= 1000 ? `${formatNumber(kg / 1000, locale, 2)} t` : `${formatNumber(kg, locale, kg < 10 ? 1 : 0)} kg`]);
  }
  const pvCapacity = positiveNumber(config.pv_capacity);
  if (hasSolar && show("show_yield") && pvCapacity !== null && isNum(solar)) {
    const yieldValue = solar / pvCapacity;
    items.push(["yield", t.specificYield, `${formatNumber(yieldValue, locale, yieldValue < 10 ? 2 : 0)} kWh/kWp`]);
  }
  return items;
}

// A picture's address for the card: a path on Home Assistant (/local/…), a
// web address or an embedded image; anything else is ignored.
function imageUrl(value) {
  if (typeof value !== "string") return null;
  const url = value.trim();
  return /^(\/|https?:\/\/|data:image\/)/i.test(url) ? url : null;
}

// An electric car (`ev: { power, soc, name, color, image, image_night, mirror }`),
// drawn in the Diorama and Schematic scenes.
function evData(hass, config) {
  const ev = config.ev;
  if (!ev || typeof ev !== "object") return null;
  const states = hass?.states || {};
  const power = typeof ev.power === "string" && states[ev.power] ? wattsOf(states[ev.power]) : null;
  const soc = typeof ev.soc === "string" && states[ev.soc] ? stateNumber(states[ev.soc]) : null;
  if (!isNum(power) && !isNum(soc)) return null;
  return {
    name: ev.name ? String(ev.name) : null,
    color: typeof ev.color === "string" ? ev.color : null,
    power: isNum(power) ? Math.max(0, power) : null,
    soc: isNum(soc) ? clamp(soc, 0, 100) : null,
    charging: isNum(power) && power > ACTIVE_W,
    entityId: (states[ev.power] && ev.power) || (states[ev.soc] && ev.soc) || null,
    image: imageUrl(ev.image),
    imageNight: imageUrl(ev.image_night),
    mirror: ev.mirror === true,
  };
}

// A heat pump (`heat_pump: { power, name }`), drawn in the Schematic theme
// beside the home (#173).
function heatPumpData(hass, config) {
  const hp = config.heat_pump;
  if (!hp || typeof hp !== "object" || typeof hp.power !== "string") return null;
  const stateObj = hass?.states?.[hp.power];
  if (!stateObj) return null;
  const power = wattsOf(stateObj);
  return {
    name: hp.name ? String(hp.name) : null,
    power: isNum(power) ? Math.max(0, power) : null,
    active: isNum(power) && power > ACTIVE_W,
    entityId: hp.power,
  };
}

// More devices to charge (`devices: [{ name, power, soc, image, icon }]`,
// up to three), each with its own picture or icon, in a row under the home in
// the Schematic theme (#173): e-bikes, a scooter, a second car, a mower.
const MAX_DEVICES = 3;
function devicesData(hass, config) {
  if (!Array.isArray(config.devices)) return [];
  const states = hass?.states || {};
  return config.devices.filter((d) => d && typeof d === "object").slice(0, MAX_DEVICES).map((d) => {
    const power = typeof d.power === "string" && states[d.power] ? wattsOf(states[d.power]) : null;
    const soc = typeof d.soc === "string" && states[d.soc] ? stateNumber(states[d.soc]) : null;
    // A device stays on the drawing while its sensors are unavailable (an
    // e-bike's battery taken off, a charger switched off), shown as offline
    // (#199); only one without any sensor set is left out.
    if (typeof d.power !== "string" && typeof d.soc !== "string") return null;
    return {
      offline: !isNum(power) && !isNum(soc),
      name: d.name ? String(d.name) : null,
      power: isNum(power) ? Math.max(0, power) : null,
      soc: isNum(soc) ? clamp(soc, 0, 100) : null,
      charging: isNum(power) && power > ACTIVE_W,
      entityId: (states[d.power] && d.power) || (states[d.soc] && d.soc) || null,
      image: imageUrl(d.image),
      icon: iconName(d.icon) || "mdi:power-plug-battery",
    };
  }).filter(Boolean);
}

// Payback (`payback: { cost, saved_before }` or `payback: <cost>`): the
// all-time savings against what the system cost, and when it is paid back
// at the average rate so far.
function paybackConfig(config) {
  const p = config.payback;
  const cost = positiveNumber(typeof p === "object" && p ? p.cost : p);
  if (!cost) return null;
  const before = Number.parseFloat(typeof p === "object" && p ? p.saved_before : 0);
  return { cost, before: Number.isFinite(before) && before > 0 ? before : 0 };
}

function paybackData(setup, saved, since, now = new Date()) {
  if (!setup || !isNum(saved)) return null;
  const total = setup.before + Math.max(0, saved);
  const share = clamp((total / setup.cost) * 100, 0, 100);
  // The average saving per day since the statistics begin, at least a month.
  let at = null;
  if (since && total < setup.cost && saved > 0) {
    const days = Math.max(30, (now - since) / 864e5);
    const perDay = saved / days;
    const left = (setup.cost - total) / perDay;
    if (left < 365 * 40) at = new Date(now.getTime() + left * 864e5);
  }
  return { cost: setup.cost, saved: total, share, done: total >= setup.cost, at };
}

const FORECAST_MAX_HOURS = 48;

// Time until full while charging, until the reserve while discharging.
function batteryForecast(live, config) {
  const capacity = positiveNumber(config.battery_capacity);
  const minSoc = clamp(Number.parseFloat(config.battery_min_soc ?? 10) || 0, 0, 90);
  if (!isNum(live.soc)) return { capacity, minSoc, soc: null, mode: "unknown" };
  const soc = clamp(live.soc, 0, 100);
  const forecast = { capacity, minSoc, soc, stored: capacity !== null ? (soc / 100) * capacity : null, mode: "idle" };
  if (capacity === null) return forecast;
  if (live.charge > 50 && soc < 99.5) {
    forecast.mode = "charging";
    forecast.hours = (((100 - soc) / 100) * capacity) / (live.charge / 1000);
  } else if (live.discharge > 50 && soc > minSoc) {
    forecast.mode = "discharging";
    forecast.hours = (((soc - minSoc) / 100) * capacity) / (live.discharge / 1000);
  }
  // Beyond two days the rate is too small for a useful time (a trickle of
  // charge in the evening); report the direction without one.
  if (forecast.hours > FORECAST_MAX_HOURS) {
    forecast.slow = forecast.mode;
    forecast.mode = "idle";
    delete forecast.hours;
  }
  if (forecast.hours !== undefined) forecast.at = new Date(Date.now() + forecast.hours * 3600000);
  return forecast;
}

// ---------------------------------------------------------------------------
// The battery over the next day: the charge level simulated hour by hour
// from the PV forecast and the home's usual consumption at that hour.
// ---------------------------------------------------------------------------

// The usual consumption by hour of the day (W), from the hourly energy
// statistics of the last days; the load is derived when it has no sensor.
function loadProfile(hourly, now = new Date()) {
  if (!hourly) return null;
  const hours = new Set();
  for (const map of Object.values(hourly)) for (const at of map.keys()) hours.add(at);
  const current = startOfHour(now).getTime();
  const sums = Array.from({ length: 24 }, () => [0, 0]);
  for (const at of hours) {
    if (at >= current) continue;
    const row = deriveLoadEnergy(Object.fromEntries(Object.entries(hourly).map(([name, map]) => [name, map.get(at)]).filter(([, v]) => isNum(v))));
    // An hour above 50 kWh is a counter glitch, not a home.
    if (!isNum(row.load) || row.load > 50) continue;
    const slot = sums[new Date(at).getHours()];
    slot[0] += row.load * 1000;
    slot[1] += 1;
  }
  const filled = sums.filter(([, n]) => n);
  if (filled.length < 12) return null;
  const mean = filled.reduce((total, [sum, n]) => total + sum / n, 0) / filled.length;
  return sums.map(([sum, n]) => (n ? sum / n : mean));
}

function simulateBattery(forecast, pvHours, profile, now = new Date()) {
  const { capacity, minSoc } = forecast;
  if (!capacity || !isNum(forecast.soc) || !profile) return null;
  const HOUR = 3600000;
  const start = now.getTime();
  // As far as the PV forecast reaches, a day at most; without solar, a day.
  const reach = pvHours ? Math.max(...pvHours.keys()) + HOUR : start + 24 * HOUR;
  const end = Math.min(start + 24 * HOUR, reach);
  if (end - start < 3 * HOUR) return null;
  const floor = Math.min(forecast.soc, minSoc) / 100 * capacity;
  let energy = (forecast.soc / 100) * capacity;
  const soc = () => (energy / capacity) * 100;
  const out = { points: [{ at: start, soc: soc() }], fullAt: null, reserveAt: null, low: { soc: soc(), at: start }, end };
  for (let at = start; at < end;) {
    const hour = startOfHour(new Date(at)).getTime();
    const until = Math.min(hour + HOUR, end);
    const share = (until - at) / HOUR;
    const net = ((pvHours?.get(hour) ?? 0) - profile[new Date(hour).getHours()]) / 1000 * share;
    // Charging loses a little on the way in.
    const delta = net > 0 ? net * 0.95 : net;
    const before = energy;
    energy = clamp(before + delta, floor, capacity);
    const crossed = (level) => new Date(at + (until - at) * ((level - before) / delta));
    if (!out.fullAt && before < capacity * 0.995 && energy >= capacity * 0.995) out.fullAt = crossed(capacity * 0.995);
    if (!out.reserveAt && delta < 0 && before > floor && energy <= floor) out.reserveAt = crossed(floor);
    if (soc() < out.low.soc - 0.05) out.low = { soc: soc(), at: until };
    out.points.push({ at: until, soc: soc() });
    at = until;
  }
  return out;
}

// The simulated charge level on a chart's buckets after now.
function socAheadSeries(day, spec, now = Date.now()) {
  if (!day) return null;
  const series = Array.from({ length: spec.count }, (_, i) => {
    const at = spec.start.getTime() + (i + 0.5) * spec.bucketMs;
    if (at < now - spec.bucketMs || at > day.end) return null;
    const next = day.points.findIndex((point) => point.at >= at);
    if (next <= 0) return day.points[0].soc;
    const [a, b] = [day.points[next - 1], day.points[next]];
    return a.soc + (b.soc - a.soc) * ((at - a.at) / (b.at - a.at));
  });
  return series.some(isNum) ? series : null;
}

// DeyeCloud device sensors are named "<key> <serial>"; newer versions also
// expose the key as an attribute.
function deviceKey(stateObj) {
  const attrs = stateObj.attributes || {};
  if (attrs.device_key) return String(attrs.device_key);
  const serial = String(attrs.device_sn || "");
  const words = String(attrs.friendly_name || "").split(/\s+/);
  const index = serial ? words.lastIndexOf(serial) : -1;
  return index > 0 ? words[index - 1] : "";
}

// Inverter readings set in the card config, for any inverter: string power,
// voltage and current (`entities: pv1_power … pv4_current`, the power is
// worked out from voltage × current when missing) and `inverter_details:`,
// a list of any sensors.
function configuredInverter(hass, config) {
  const states = hass?.states || {};
  const configured = config.entities || {};
  const device = { serial: "", strings: new Map(), temperatures: [], battery: [], grid: [], other: [] };
  const read = (entityId, key) => {
    const stateObj = states[entityId];
    if (!stateObj) return null;
    const value = stateNumber(stateObj);
    return { entityId, key, value, unit: stateUnit(stateObj), text: value === null ? String(stateObj.state) : null };
  };
  for (let n = 1; n <= 4; n++) {
    const string = {};
    const power = configured[`pv${n}_power`] ? read(configured[`pv${n}_power`], `PV${n} power`) : null;
    if (isNum(power?.value)) string.W = { ...power, value: wattsOf(states[power.entityId]), unit: "W" };
    for (const [unit, name] of [["V", "voltage"], ["A", "current"]]) {
      const r = configured[`pv${n}_${name}`] ? read(configured[`pv${n}_${name}`], `PV${n} ${name}`) : null;
      if (isNum(r?.value)) string[unit] = r;
    }
    if (!string.W && string.V && string.A) string.W = { ...string.V, key: `PV${n} power`, value: string.V.value * string.A.value, unit: "W" };
    if (Object.keys(string).length) device.strings.set(n, string);
  }
  const details = Array.isArray(config.inverter_details) ? config.inverter_details : [];
  for (const item of details) {
    const entityId = typeof item === "string" ? item : item?.entity;
    const r = entityId ? read(entityId, (typeof item === "object" && item?.name) || states[entityId]?.attributes?.friendly_name || entityId) : null;
    if (r) device.other.push(r);
  }
  return device.strings.size || device.other.length ? device : null;
}

// Readings that only repeat another one:
// - a numbered battery reading at zero (no second battery);
// - a single numbered one equal to the total;
// - the load side's voltages while they follow the grid's: all of them are
//   shown only when the grid is down or a phase differs by more than 10 V
//   (the inverter runs off-grid), so the phases never show half and half.
function withoutEchoes(readings) {
  const near = (a, b, tolerance) => Math.abs(a - b) <= tolerance;
  const loads = readings.filter((r) => r.kind === "loadVoltage");
  const grids = readings.filter((r) => r.kind === "voltage");
  const offGrid = loads.some((l) => {
    const grid = grids.find((g) => g.phase === l.phase);
    return !grid || grid.value < 50 || !near(l.value, grid.value, 10);
  });
  return readings.filter((r, _, all) => {
    if (r.kind === "loadVoltage") return offGrid;
    if (!r.number) return true;
    const total = all.find((t) => t.kind === r.kind && !t.number);
    const numbered = all.filter((n) => n.kind === r.kind && n.number && Math.abs(n.value) > 0.05);
    if (Math.abs(r.value) <= 0.05 && (total || numbered.length)) return false;
    return !(total && numbered.length === 1 && near(r.value, total.value, Math.max(0.1, Math.abs(total.value) * 0.02)));
  });
}

function batteryReadingMeaning(key, unit) {
  const number = key.match(/(\d)$/)?.[1] || "";
  const kind = { V: "batVoltage", A: "batCurrent", W: "batPower", "°C": "tempBattery" }[unit] || "other";
  return { id: kind === "other" ? key : `${kind}${number}`, kind, number };
}

// What a grid-side inverter reading is: the voltage of a phase (L1–L3, also
// as R/S/T or A/B/C), the load side's voltage, the frequency, or other.
function gridReadingMeaning(key, unit) {
  if (unit === "Hz") return { id: "frequency", kind: "frequency", order: 9 };
  const tail = key.replace(/\s+/g, "");
  const match = tail.match(/L([123])$/i) || tail.match(/(?:RUA|SVB|TWC)$/i) || tail.match(/U([ABC])$/i) || tail.match(/phase([ABC123])/i);
  const phase = !match ? null : /RUA$/i.test(tail) ? 1 : /SVB$/i.test(tail) ? 2 : /TWC$/i.test(tail) ? 3 : "1A".includes(match[1]?.toUpperCase()) ? 1 : "2B".includes(match[1]?.toUpperCase()) ? 2 : 3;
  if (!phase) return { id: key, kind: "other", order: 8 };
  const load = /load/i.test(key);
  return { id: `${load ? "load" : "grid"}-${phase}`, kind: load ? "loadVoltage" : "voltage", phase, order: (load ? 3 : 0) + phase };
}

// DeyeCloud's inverter readings are added beside the card's own only while
// the card's solar power comes from DeyeCloud. With both integrations
// installed and the solar read from the other one (Deye local), they would
// repeat the same inverter (#205).
function inverterReadings(resolved, hass, config = {}) {
  const own = configuredInverter(hass, config);
  if (!own) return deyeInverterReadings(resolved);
  const solar = resolved.live?.solar;
  const ids = solar ? solar.entityIds || [solar.entityId] : [];
  const fromDeye = ids.some((id) => resolved.candidates.some(([entityId]) => entityId === id));
  return fromDeye ? [own, ...deyeInverterReadings(resolved)] : [own];
}

function deyeInverterReadings(resolved) {
  const devices = resolved.candidates.filter(([, s]) => s.attributes?.sensor_type === "device");
  const inverters = devices.filter(([, s]) => String(s.attributes?.device_type || "").includes("INVERTER"));
  const bySerial = new Map();
  for (const [entityId, stateObj] of inverters.length ? inverters : devices) {
    const key = deviceKey(stateObj);
    const value = stateNumber(stateObj);
    if (!key || value === null) continue;
    const serial = String(stateObj.attributes?.device_sn || "");
    const device = bySerial.get(serial) || { serial, strings: new Map(), temperatures: [], battery: [], grid: [], other: [] };
    const unit = stateUnit(stateObj);
    const reading = { entityId, key, value, unit };
    const stringMatch = key.match(/PV\s*(\d+)/i);
    if (stringMatch && ["V", "A", "W", "kW"].includes(unit) && !/total|daily|energy/i.test(key)) {
      const index = Number(stringMatch[1]);
      const string = device.strings.get(index) || {};
      string[unit === "kW" ? "W" : unit] = { ...reading, value: unit === "kW" ? value * 1000 : value };
      device.strings.set(index, string);
    } else if (/^(battery|bms|bat)/i.test(key) && ["V", "A", "°C", "W"].includes(unit)) {
      // BatteryCurrent and BatteryTotalCurrent are the same reading on a
      // single battery; numbered ones (BatteryCurrent2) are not.
      const meaning = batteryReadingMeaning(key, unit);
      if (!device.battery.some((r) => r.id === meaning.id)) device.battery.push({ ...reading, ...meaning });
    } else if (unit === "°C" || /temp/i.test(key)) {
      device.temperatures.push({ ...reading, kind: /^ac/i.test(key) ? "tempAc" : /^dc/i.test(key) ? "tempDc" : /batt|bms/i.test(key) ? "tempBattery" : "other" });
    } else if (unit === "Hz" || (unit === "V" && /grid|ac|phase|l\d|ua|ub|uc/i.test(key))) {
      // One reading per meaning: Deye reports the phase voltages twice
      // (ACVoltageRUA and GridVoltageL1 are both L1).
      const meaning = gridReadingMeaning(key, unit);
      if (!device.grid.some((r) => r.id === meaning.id)) device.grid.push({ ...reading, ...meaning });
    }
    bySerial.set(serial, device);
  }
  for (const device of bySerial.values()) {
    device.grid = withoutEchoes(device.grid.sort((a, b) => a.order - b.order)).slice(0, 7);
    device.battery = withoutEchoes(device.battery);
  }
  return [...bySerial.values()].filter((d) => d.strings.size || d.temperatures.length || d.battery.length || d.grid.length);
}

// Optimizer / per-panel production: DeyeCloud optimizer sensors, or the
// `panels:` option (entity ids of each panel's energy today).
function panelData(hass, resolved, config) {
  const states = hass?.states || {};
  let panels = [];
  if (Array.isArray(config.panels) && config.panels.length) {
    panels = config.panels.map((item, i) => {
      const entityId = typeof item === "string" ? item : item?.entity;
      const powerId = typeof item === "object" ? item?.power : null;
      return {
        serial: entityId || String(i),
        name: (typeof item === "object" && item?.name) || `#${i + 1}`,
        entityId,
        today: stateNumber(states[entityId]),
        power: powerId ? stateNumber(states[powerId]) : null,
      };
    }).filter((panel) => panel.entityId);
  } else {
    const byDevice = new Map();
    for (const [entityId, stateObj] of resolved.candidates) {
      const attrs = stateObj.attributes || {};
      if (attrs.sensor_type !== "optimizer" || !attrs.device_sn) continue;
      const panel = byDevice.get(attrs.device_sn) || { serial: String(attrs.device_sn) };
      if (attrs.metric_key === "today") {
        panel.today = stateNumber(stateObj);
        panel.entityId = entityId;
      } else if (attrs.metric_key === "power") {
        panel.power = stateNumber(stateObj);
      }
      byDevice.set(attrs.device_sn, panel);
    }
    panels = [...byDevice.values()]
      .filter((panel) => panel.entityId)
      .sort((a, b) => a.serial.localeCompare(b.serial, undefined, { numeric: true }))
      .map((panel, i) => ({ ...panel, name: `#${i + 1}` }));
  }
  if (!panels.length) return null;
  const max = Math.max(0.01, ...panels.map((p) => p.today).filter(isNum));
  for (const panel of panels) panel.share = isNum(panel.today) ? clamp(panel.today / max, 0, 1) : 0;
  // Strings: the panels on each string (`panels_per_string`, a list or one
  // number) in panel order, otherwise `panel_strings` equal parts.
  const setting = config.panels_per_string;
  const counts = (Array.isArray(setting) ? setting : []).map((n) => Math.round(Number(n)) || 0).filter((n) => n > 0);
  const each = Array.isArray(setting) ? 0 : Math.round(Number(setting)) || 0;
  const strings = [];
  if (counts.length || each > 0) {
    let i = 0;
    for (const n of counts) {
      if (i >= panels.length) break;
      strings.push(panels.slice(i, i + n));
      i += n;
    }
    const size = each > 0 ? each : panels.length;
    for (; i < panels.length; i += size) strings.push(panels.slice(i, i + size));
  } else {
    const stringCount = clamp(Math.round(Number(config.panel_strings) || (panels.length > 8 ? 2 : 1)), 1, panels.length);
    const perString = Math.ceil(panels.length / stringCount);
    for (let i = 0; i < panels.length; i += perString) strings.push(panels.slice(i, i + perString));
  }
  // Average, median and weakest panel: over all panels, or for each string
  // on its own (`panels_average: per_string`, for strings facing different
  // ways). A panel is weak below 85% of the median of its group.
  const perString = config.panels_average === "per_string" && strings.length > 1;
  const groups = (perString ? strings : [panels]).map(panelStats);
  for (const group of groups) if (group.weakest) group.weakest.weak = true;
  const weak = groups.map((g) => g.weakest && { ...g, ratio: g.weakest.today / g.median }).filter(Boolean)
    .sort((a, b) => a.ratio - b.ratio)[0];
  return {
    panels,
    strings,
    stringStats: perString ? groups : null,
    median: weak ? weak.median : groups[0].median,
    weakest: weak ? weak.weakest : null,
    average: panelStats(panels).average,
  };
}

function panelStats(list) {
  const values = list.map((p) => p.today).filter(isNum);
  const sorted = [...values].sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;
  let weakest = null;
  for (const panel of list) if (isNum(panel.today) && (!weakest || panel.today < weakest.today)) weakest = panel;
  if (!(median >= 0.05 && weakest && weakest.today < median * 0.85)) weakest = null;
  return { median, weakest, average: values.length ? values.reduce((s, v) => s + v, 0) / values.length : null };
}

// Installation details: power per phase, inverter load, battery (BMS) and
// generator. `key` is the option under `entities:`, `deye` the DeyeCloud
// device keys tried in order (an inverter's device sensors).
const SYSTEM_METRICS = {
  loadL1: { key: "load_power_l1", deye: ["LoadPowerL1", "LoadPhasePowerA"] },
  loadL2: { key: "load_power_l2", deye: ["LoadPowerL2", "LoadPhasePowerB"] },
  loadL3: { key: "load_power_l3", deye: ["LoadPowerL3", "LoadPhasePowerC"] },
  gridL1: { key: "grid_power_l1", deye: ["GridPowerL1"] },
  gridL2: { key: "grid_power_l2", deye: ["GridPowerL2"] },
  gridL3: { key: "grid_power_l3", deye: ["GridPowerL3"] },
  voltL1: { key: "grid_voltage_l1", deye: ["GridVoltageL1", "LoadVoltageL1", "ACVoltageRUA"] },
  voltL2: { key: "grid_voltage_l2", deye: ["GridVoltageL2", "LoadVoltageL2", "ACVoltageSVB"] },
  voltL3: { key: "grid_voltage_l3", deye: ["GridVoltageL3", "LoadVoltageL3", "ACVoltageTWC"] },
  batteryTemp: { key: "battery_temperature", deye: ["Temperature- Battery", "BatteryTemperature", "BMSTemperature"] },
  batteryVoltage: { key: "battery_voltage", deye: ["BatteryVoltage", "BMSVoltage"] },
  batteryCurrent: { key: "battery_current", deye: ["BatteryTotalCurrent", "BatteryCurrent", "BMSCurrent", "BatteryCurrent1"] },
  inverterPower: { key: "inverter_power", deye: ["TotalInverterOutputPower"] },
  ratedPower: { key: "inverter_rated_power", deye: ["RatedPower"] },
  generator: { key: "generator_power", deye: ["TotalGeneratorPower", "GeneratorActivePower"] },
};
// Battery temperatures outside this range limit charging on most LiFePO4 packs.
const BATTERY_COLD = 10;
const BATTERY_HOT = 45;

function normalizeKey(key) {
  return String(key).toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Power in W and energy in kWh, whichever of the usual units a sensor
// reports (W/kW/MW, Wh/kWh/MWh). Other units are taken as they are.
const POWER_SCALE = { w: 1, kw: 1000, mw: 1e6 };
const ENERGY_SCALE = { wh: 0.001, kwh: 1, mwh: 1000 };
function unitScale(stateObj, table) {
  return table[stateUnit(stateObj).trim().toLowerCase()] ?? 1;
}
function wattsOf(stateObj) {
  const value = stateNumber(stateObj);
  return value === null ? null : value * unitScale(stateObj, POWER_SCALE);
}
function kwhOf(stateObj) {
  const value = stateNumber(stateObj);
  return value === null ? null : value * unitScale(stateObj, ENERGY_SCALE);
}

// The installation sensors (SYSTEM_METRICS): from `entities:`, else the
// first DeyeCloud inverter's device sensors.
// Grid guard. Above the voltage limit (230 V + 10 %) an inverter limits its
// power or disconnects; `voltage_limit: false` turns the check off.
// `main_fuse` (A per phase) shows each phase's share of the main fuse.
const VOLTAGE_LIMIT = 253;
function voltageLimit(config) {
  if (config.voltage_limit === false || config.voltage_limit === 0) return null;
  const limit = positiveNumber(config.voltage_limit);
  return limit && limit > 100 ? limit : VOLTAGE_LIMIT;
}

// Today's voltage of each phase from the recorder: the highest reading and
// the time spent above the limit (the worst phase).
async function loadVoltageDay(hass, phases, start, limit) {
  const ids = phases.map((p) => p.voltageId);
  const nowMs = Date.now();
  const response = await hass.callWS({
    type: "history/history_during_period",
    start_time: start.toISOString(),
    end_time: new Date(nowMs).toISOString(),
    entity_ids: ids,
    minimal_response: true,
    no_attributes: true,
    significant_changes_only: false,
  });
  const out = { max: null, maxAt: null, phase: null, minutes: 0 };
  for (const phase of phases) {
    const points = historyPoints(response?.[phase.voltageId]).filter(([, v]) => v > 50 && v < 500);
    let over = 0;
    points.forEach(([at, value], i) => {
      if (out.max === null || value > out.max) Object.assign(out, { max: value, maxAt: new Date(Math.max(at, start.getTime())), phase: phase.name });
      // A reading holds until the next one, at most 15 minutes.
      const until = Math.min(points[i + 1]?.[0] ?? nowMs, at + 15 * 60000);
      if (value > limit) over += Math.max(0, until - Math.max(at, start.getTime()));
    });
    out.minutes = Math.max(out.minutes, over / 60000);
  }
  return out.max === null ? null : out;
}

function systemEntities(hass, resolved, config) {
  const states = hass?.states || {};
  const configured = config.entities || {};
  // Device sensors of the first inverter, by normalized key.
  const devices = resolved.candidates.filter(([, s]) => s.attributes?.sensor_type === "device"
    && String(s.attributes?.device_type || "").includes("INVERTER"));
  const serial = devices.length ? String(devices[0][1].attributes?.device_sn || "") : "";
  const byKey = new Map();
  for (const [entityId, stateObj] of devices) {
    if (String(stateObj.attributes?.device_sn || "") !== serial) continue;
    const key = deviceKey(stateObj);
    if (key) byKey.set(normalizeKey(key), { entityId, stateObj });
  }
  const found = {};
  for (const [name, def] of Object.entries(SYSTEM_METRICS)) {
    const id = configured[def.key];
    if (id && states[id]) found[name] = { entityId: id, stateObj: states[id] };
    else found[name] = def.deye.map((key) => byKey.get(normalizeKey(key))).find((entry) => entry && stateNumber(entry.stateObj) !== null) || null;
  }
  return found;
}

function systemData(hass, resolved, config, baseline) {
  const found = systemEntities(hass, resolved, config);
  const watts = (name) => (found[name] ? wattsOf(found[name].stateObj) : null);
  const number = (name) => (found[name] ? stateNumber(found[name].stateObj) : null);
  const gridSign = config.invert_grid ? -1 : 1;
  const phases = [1, 2, 3].map((n) => ({
    // phase_names: your own names, e.g. for three meters that are not phases.
    name: (Array.isArray(config.phase_names) && String(config.phase_names[n - 1] ?? "").trim()) || `L${n}`,
    custom: Boolean(Array.isArray(config.phase_names) && String(config.phase_names[n - 1] ?? "").trim()),
    load: watts(`loadL${n}`),
    grid: isNum(watts(`gridL${n}`)) ? watts(`gridL${n}`) * gridSign : null,
    voltage: number(`voltL${n}`),
    entityId: found[`loadL${n}`]?.entityId || found[`gridL${n}`]?.entityId || found[`voltL${n}`]?.entityId || null,
    voltageId: found[`voltL${n}`]?.entityId || null,
  }));
  // A single-phase inverter may still report L2/L3 as 0 W / 0 V: a phase
  // counts when it has voltage or carries power. Without voltage sensors,
  // any phase with a power sensor counts.
  const hasVoltage = phases.some((p) => isNum(p.voltage) && p.voltage > 50);
  const present = phases.filter((p) => (hasVoltage
    ? (isNum(p.voltage) && p.voltage > 50) || Math.abs(p.load || 0) > ACTIVE_W || Math.abs(p.grid || 0) > ACTIVE_W
    : isNum(p.load) || isNum(p.grid)));
  const hasPhases = present.length >= 2;
  // Without per-phase consumption (e.g. only a grid meter), the grid power
  // of each phase is the main reading.
  const gridOnly = !present.some((p) => isNum(p.load)) && present.some((p) => isNum(p.grid));
  if (gridOnly) for (const p of present) p.main = "grid";
  const loads = present.map((p) => (gridOnly ? (isNum(p.grid) ? Math.abs(p.grid) : null) : p.load)).filter(isNum);
  const rated = positiveNumber(config.inverter_power_rating) ? positiveNumber(config.inverter_power_rating) * 1000 : watts("ratedPower");
  const inverterPower = watts("inverterPower");
  const batteryTemp = number("batteryTemp");
  const generator = watts("generator");
  const data = {
    phases: hasPhases ? present : null,
    phaseMax: Math.max(1, ...loads),
    phaseSpread: loads.length >= 2 ? Math.max(...loads) - Math.min(...loads) : null,
    inverter: isNum(inverterPower) ? {
      power: inverterPower,
      rated: isNum(rated) && rated > 0 ? rated : null,
      share: isNum(rated) && rated > 0 ? clamp((Math.abs(inverterPower) / rated) * 100, 0, 100) : null,
      entityId: found.inverterPower.entityId,
    } : null,
    battery: [
      ["temperature", found.batteryTemp, batteryTemp, "°C"],
      ["voltage", found.batteryVoltage, number("batteryVoltage"), "V"],
      ["current", found.batteryCurrent, isNum(number("batteryCurrent")) ? Math.abs(number("batteryCurrent")) : null, "A"],
    ].filter(([, entry, value]) => entry && isNum(value)).map(([kind, entry, value, unit]) => ({ kind, entityId: entry.entityId, value, unit })),
    batteryTemp,
    batteryWarn: isNum(batteryTemp) ? (batteryTemp < BATTERY_COLD ? "cold" : batteryTemp > BATTERY_HOT ? "hot" : null) : null,
    generator: isNum(generator) && generator > ACTIVE_W ? { power: generator, entityId: found.generator.entityId } : null,
  };
  // Grid guard: phases above the voltage limit, and each phase's current
  // against the main fuse (from its grid power and voltage).
  const limit = voltageLimit(config);
  const fuse = positiveNumber(config.main_fuse);
  for (const p of present) {
    p.over = Boolean(limit) && isNum(p.voltage) && p.voltage > limit;
    if (fuse && isNum(p.grid)) {
      p.amps = Math.abs(p.grid) / (isNum(p.voltage) && p.voltage > 50 ? p.voltage : 230);
      p.fuseShare = clamp((p.amps / fuse) * 100, 0, 100);
    }
  }
  data.voltageLimit = limit;
  data.fuse = fuse || null;
  data.voltagePhases = limit ? present.filter((p) => p.voltageId && isNum(p.voltage) && p.voltage > 50).map((p) => ({ name: p.name, voltageId: p.voltageId })) : [];
  data.voltageOver = hasPhases || present.length ? present.filter((p) => p.over).sort((a, b) => b.voltage - a.voltage)[0] || null : null;
  data.fuseHigh = present.filter((p) => isNum(p.fuseShare) && p.fuseShare >= 90).sort((a, b) => b.fuseShare - a.fuseShare)[0] || null;
  // Several inverters: each on its own, and their total as the inverter load.
  data.inverters = inverterEntries(hass, config).map((item) => {
    const power = item.power ? wattsOf(item.power.stateObj) : item.solar ? wattsOf(item.solar.stateObj) : null;
    const rating = item.rated ? item.rated * 1000 : null;
    return {
      name: item.name,
      power,
      solar: item.solar ? wattsOf(item.solar.stateObj) : null,
      // Lifetime counters (energy_sensors: total): today from the statistics.
      today: !item.energy ? null : config.energy_sensors === "total" ? todayOfCounter(baseline, item.energy) : kwhOf(item.energy.stateObj),
      rated: rating,
      share: rating && isNum(power) ? clamp((Math.abs(power) / rating) * 100, 0, 100) : null,
      entityId: (item.power || item.solar || item.energy).entityId,
    };
  });
  // Several inverters: the load of them all, unless inverter_power is set.
  if ((!data.inverter || (data.inverters.length > 1 && !config.entities?.inverter_power)) && data.inverters.some((item) => isNum(item.power))) {
    const power = data.inverters.reduce((sum, item) => sum + (isNum(item.power) ? item.power : 0), 0);
    const total = data.inverters.every((item) => item.rated) ? data.inverters.reduce((sum, item) => sum + item.rated, 0)
      : positiveNumber(config.inverter_power_rating) ? positiveNumber(config.inverter_power_rating) * 1000 : data.inverter?.rated ?? null;
    data.inverter = { power, rated: total, share: total ? clamp((Math.abs(power) / total) * 100, 0, 100) : null, entityId: data.inverters[0].entityId };
  }
  return data.phases || data.inverter || data.battery.length || data.generator || data.inverters.length ? data : null;
}

// `custom_sections:` sections of the user's own: a title and any sensors,
// shown as tiles. An entity is a string or {entity, name, max, unit,
// decimals}; `max` draws a bar. Ids custom_1, custom_2… for `sections:`.
function customSections(hass, config) {
  if (!Array.isArray(config.custom_sections)) return [];
  const states = hass?.states || {};
  return config.custom_sections.map((section, i) => {
    if (!section || typeof section !== "object") return null;
    const items = (Array.isArray(section.entities) ? section.entities : []).map((item) => {
      const def = typeof item === "string" ? { entity: item } : item && typeof item === "object" ? item : null;
      if (!def || typeof def.entity !== "string" || !def.entity) return null;
      const stateObj = states[def.entity];
      const raw = stateObj?.state;
      const available = raw !== undefined && raw !== "unavailable" && raw !== "unknown";
      const numeric = available && raw.trim() !== "" && Number.isFinite(Number(raw));
      const value = numeric ? Number(raw) : null;
      const max = Number.parseFloat(def.max);
      return {
        entityId: def.entity,
        name: def.name ? String(def.name) : stateObj?.attributes?.friendly_name || def.entity,
        stateObj,
        state: available ? raw : null,
        value,
        unit: def.unit !== undefined ? String(def.unit) : stateObj?.attributes?.unit_of_measurement || "",
        decimals: Number.isInteger(def.decimals) && def.decimals >= 0 && def.decimals <= 4 ? def.decimals : null,
        share: isNum(value) && max > 0 ? clamp((Math.abs(value) / max) * 100, 0, 100) : null,
        icon: iconName(def.icon),
        tap: tapAction(def.tap_action),
        hold: tapAction(def.hold_action),
        doubleTap: tapAction(def.double_tap_action),
      };
    }).filter(Boolean);
    return { id: `custom_${i + 1}`, title: section.title ? String(section.title) : null, icon: iconName(section.icon), items };
  }).filter((section) => section && section.items.length);
}

// An icon in Home Assistant's form (mdi:solar-power), or null.
function iconName(value) {
  return typeof value === "string" && /^[a-z0-9-]+:[a-z0-9-]+$/i.test(value.trim()) ? value.trim() : null;
}

// A tile's tap, hold or double-tap action as in Home Assistant's cards
// (#168): more-info, navigate (a view's path, or `#…` for a Bubble Card
// pop-up), url (http(s) or a path) or none; anything else is ignored.
function tapAction(value) {
  if (!value || typeof value !== "object") return null;
  const action = String(value.action || "");
  if (action === "none") return { action };
  if (action === "navigate" && typeof value.navigation_path === "string" && /^[/#]/.test(value.navigation_path.trim())) {
    return { action, navigation_path: value.navigation_path.trim() };
  }
  if (action === "url" && typeof value.url_path === "string" && /^(https?:\/\/|\/)/i.test(value.url_path.trim())) {
    return { action, url_path: value.url_path.trim() };
  }
  if (action === "more-info") return typeof value.entity === "string" && value.entity ? { action, entity: value.entity } : { action };
  return null;
}

// A custom tile's value: power and energy as everywhere in the card, other
// numbers with their unit, text states as they are.
function customValue(item, locale) {
  if (item.state === null) return "—";
  if (!isNum(item.value)) return item.state;
  const unit = item.unit.trim();
  if (item.decimals === null && unit.toLowerCase() in POWER_SCALE) return formatPower(item.value * POWER_SCALE[unit.toLowerCase()], locale);
  if (item.decimals === null && unit.toLowerCase() in ENERGY_SCALE) return formatEnergy(item.value * ENERGY_SCALE[unit.toLowerCase()], locale);
  // As many decimals as the sensor reports (49.98 Hz, 231.8 V), at most 2.
  const reported = (/\.(\d+)/.exec(item.state.trim())?.[1].length) || 0;
  const digits = item.decimals ?? Math.min(2, reported);
  const number = formatNumber(item.value, locale, digits);
  return unit ? `${number}${unit === "%" ? "" : "\u00a0"}${unit}` : number;
}

// ---------------------------------------------------------------------------
// Consumers: where the home's power goes. `consumers:` lists devices with a
// power and/or an energy sensor; without it the individual devices of Home
// Assistant's Energy dashboard are used (`consumers: false` turns it off).
// ---------------------------------------------------------------------------

function consumerList(hass, config) {
  if (config.consumers === false) return [];
  const states = hass?.states || {};
  const known = (id) => (typeof id === "string" && states[id] ? id : null);
  const own = Array.isArray(config.consumers);
  const source = own
    ? config.consumers.filter((item) => item && typeof item === "object").map((item) => ({ name: item.name, power: item.power, energy: item.energy, parent: null, cycles: cycleSetting(item) }))
    : config._energy?.devices || [];
  return source.map((item) => {
    const power = known(item.power);
    const energy = known(item.energy);
    if (!power && !energy) return null;
    const stateObj = states[power || energy];
    return { name: item.name ? String(item.name) : stateObj.attributes?.friendly_name || power || energy, power, energy, parent: item.parent || null, cycles: item.cycles || null };
  }).filter(Boolean);
}

// Each consumer's energy since `start` (midnight by default; kWh by
// sensor): the hourly statistics plus what the sensor added since the last
// hour.
async function loadConsumers(hass, list, start = startOfDay(new Date())) {
  const ids = [...new Set(list.map((item) => item.energy).filter(Boolean))];
  if (!ids.length) return {};
  const midnight = start.getTime();
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: new Date(midnight - 3600000).toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: ids,
    period: "hour",
    types: ["change", "state"],
    units: { energy: "kWh" },
  });
  const out = {};
  for (const id of ids) {
    let change = 0;
    let last = null;
    // Each hour's energy too, for what it cost at that hour's price.
    const hours = new Map();
    for (const row of response?.[id] || []) {
      const at = statStart(row.start);
      if (at >= midnight) {
        const kwh = Math.max(0, Number(row.change) || 0);
        change += kwh;
        hours.set(at, kwh);
      }
      if (Number.isFinite(Number(row.state))) last = Number(row.state);
    }
    if (response?.[id]?.length) out[id] = { change, last, hours };
  }
  return out;
}

// The consumer pop-up's ranges: today, the last 7 and 30 days (today
// included) and the billing period, each with when the one before began
// (for the comparison over as long a stretch).
const POPUP_RANGES = ["today", "7d", "30d", "billing"];
function popupRange(range, config, now = new Date()) {
  if (range === "billing") {
    const current = billingSpan(config.billing_period, now, 0);
    if (current) return { range, start: current.start, prevStart: billingSpan(config.billing_period, now, 1).start, until: current.end };
  }
  const days = { "7d": 7, "30d": 30 }[range] || 1;
  const start = startOfDay(addDays(now, 1 - days));
  return { range: days === 1 ? "today" : range, start, prevStart: addDays(start, -days) };
}

// A device's standby: the low end (10th percentile) of its 5-minute mean
// power over the last week, from the power sensor's short-term statistics
// (kept about 10 days); null without them.
async function loadStandby(hass, powerId) {
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: new Date(Date.now() - 7 * 864e5).toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: [powerId],
    period: "5minute",
    types: ["mean"],
    units: { power: "W" },
  });
  const means = (response?.[powerId] || []).map((row) => Number(row.mean)).filter(Number.isFinite).sort((a, b) => a - b);
  if (means.length < 288) return null;
  return Math.max(0, means[Math.floor(means.length * 0.1)]);
}

// Cycles of a device that runs in programmes (a dishwasher, a washing
// machine; `cycles: true` on a consumer): it runs while it draws more than
// `cycle_threshold` watts (5 W), and pauses shorter than `cycle_gap`
// minutes (20) do not end a run.
function cycleSetting(item) {
  if (item.cycles !== true) return null;
  return { threshold: positiveNumber(item.cycle_threshold) ?? 5, gap: positiveNumber(item.cycle_gap) ?? 20 };
}

// A device's 5-minute statistics (Home Assistant keeps them about 10 days):
// its mean power and its energy each 5 minutes, { from, power: Map,
// energy: Map } (ms -> W, kWh).
async function loadShortTerm(hass, item) {
  const ids = [item.power, item.energy].filter(Boolean);
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: new Date(Date.now() - 10 * 864e5).toISOString(),
    end_time: new Date().toISOString(),
    statistic_ids: ids,
    period: "5minute",
    types: ["mean", "change"],
    units: { power: "W", energy: "kWh" },
  });
  const read = (id, key) => (id ? new Map((response?.[id] || []).filter((row) => Number.isFinite(Number(row[key]))).map((row) => [statStart(row.start), Number(row[key])])) : null);
  const power = read(item.power, "mean");
  const energy = read(item.energy, "change");
  const starts = [...(power?.keys() || []), ...(energy?.keys() || [])];
  return { from: starts.length ? Math.min(...starts) : null, power: power?.size ? power : null, energy: energy?.size ? energy : null };
}

// The runs in a device's slots ({ at, minutes, watts, kwh }, oldest first):
// each { start, end, kwh, hours: Map(hour -> kWh), approx (from hourly
// statistics), running (still on, or paused shorter than the gap) }.
// Blips shorter than 15 minutes or under 20 Wh are not runs.
function detectCycles(slots, setting, now = Date.now()) {
  const out = [];
  let run = null;
  let idle = 0;
  const finish = () => {
    if (run && (run.end - run.start >= 15 * 60000 || run.approx) && run.kwh >= 0.02) out.push(run);
    run = null;
  };
  for (const slot of slots) {
    if (slot.watts > setting.threshold) {
      if (!run) run = { start: slot.at, end: slot.at, kwh: 0, hours: new Map(), approx: false };
      run.end = slot.at + slot.minutes * 60000;
      idle = 0;
    } else if (run) {
      idle += slot.minutes;
      if (idle >= setting.gap) { finish(); idle = 0; }
    }
    if (run) {
      run.kwh += slot.kwh;
      const hour = new Date(slot.at);
      hour.setMinutes(0, 0, 0);
      run.hours.set(hour.getTime(), (run.hours.get(hour.getTime()) || 0) + slot.kwh);
      if (slot.minutes >= 60) run.approx = true;
    }
  }
  if (run) {
    const running = now - run.end < setting.gap * 60000;
    if (running) out.push({ ...run, running: true });
    else finish();
  }
  return out;
}

// The consumers with their power now and energy today, the biggest first,
// and "other": what the home uses beyond the listed devices. A device that
// is part of another listed one (Energy dashboard: "included in") is not
// counted twice.
function consumersData(hass, config, live, today, stats) {
  const list = consumerList(hass, config);
  if (!list.length) return null;
  const states = hass.states;
  const items = list.map((item) => {
    const watts = item.power ? wattsOf(states[item.power]) : null;
    const now = item.energy ? kwhOf(states[item.energy]) : null;
    const stat = item.energy ? stats?.[item.energy] : null;
    return {
      name: item.name,
      energy: item.energy || null,
      entityId: item.power || item.energy,
      power: isNum(watts) ? Math.max(0, watts) : null,
      today: stat ? stat.change + (isNum(now) && isNum(stat.last) ? Math.max(0, now - stat.last) : 0) : null,
      nested: Boolean(item.parent && list.some((other) => other.energy === item.parent)),
    };
  });
  const top = items.filter((item) => !item.nested);
  const sum = (key) => top.reduce((total, item) => total + (isNum(item[key]) ? item[key] : 0), 0);
  const powered = top.some((item) => isNum(item.power));
  const counted = top.some((item) => isNum(item.today));
  const otherPower = powered && isNum(live.load) ? live.load - sum("power") : null;
  const otherToday = counted && isNum(today.load) ? today.load - sum("today") : null;
  const scale = Math.max(isNum(live.load) ? live.load : 0, ...items.map((item) => item.power || 0), 1);
  items.sort((a, b) => (b.power ?? -1) - (a.power ?? -1) || (b.today ?? -1) - (a.today ?? -1));
  return {
    items,
    scale,
    powered,
    counted,
    other: (isNum(otherPower) && otherPower > ACTIVE_W) || (isNum(otherToday) && otherToday > 0.05)
      ? { power: isNum(otherPower) ? Math.max(0, otherPower) : null, today: isNum(otherToday) ? Math.max(0, otherToday) : null } : null,
  };
}

// Several batteries (the `batteries:` option): the themes show them as one
// combined battery, the Installation section lists each. Power is signed
// like battery_power (+ discharging); `invert: true` flips one battery.
function batteryBank(hass, config) {
  if (!Array.isArray(config.batteries) || !config.batteries.length) return null;
  const states = hass?.states || {};
  const flip = config.invert_battery ? -1 : 1;
  const items = config.batteries.map((item, i) => {
    if (!item || typeof item !== "object") return null;
    const entity = (id) => (typeof id === "string" && states[id] ? states[id] : null);
    const watts = entity(item.power) ? wattsOf(entity(item.power)) : null;
    return {
      name: item.name ? String(item.name) : `#${i + 1}`,
      soc: entity(item.soc) ? stateNumber(entity(item.soc)) : null,
      power: isNum(watts) ? watts * flip * (item.invert ? -1 : 1) : null,
      capacity: positiveNumber(item.capacity),
      voltage: entity(item.voltage) ? stateNumber(entity(item.voltage)) : null,
      temperature: entity(item.temperature) ? stateNumber(entity(item.temperature)) : null,
      entityId: (entity(item.soc) && item.soc) || (entity(item.power) && item.power) || null,
    };
  }).filter((item) => item && (isNum(item.soc) || isNum(item.power)));
  if (!items.length) return null;
  const powered = items.filter((item) => isNum(item.power));
  const charged = items.filter((item) => isNum(item.soc));
  const weighted = charged.length && charged.every((item) => item.capacity);
  const total = (list, read) => list.reduce((sum, item) => sum + read(item), 0);
  return {
    items,
    power: powered.length ? total(powered, (item) => item.power) : null,
    soc: !charged.length ? null : weighted
      ? total(charged, (item) => item.soc * item.capacity) / total(charged, (item) => item.capacity)
      : total(charged, (item) => item.soc) / charged.length,
    capacity: items.every((item) => item.capacity) ? total(items, (item) => item.capacity) : null,
  };
}

// History sources for each battery of the bank: bank_power_<i>, bank_soc_<i>.
function bankHistorySources(hass, config) {
  const states = hass?.states || {};
  const sources = {};
  if (config.show_battery === false || !Array.isArray(config.batteries)) return sources;
  config.batteries.forEach((item, i) => {
    if (!item || typeof item !== "object") return;
    if (typeof item.power === "string" && states[item.power]) sources[`bank_power_${i}`] = { entityId: item.power, stateObj: states[item.power] };
    if (typeof item.soc === "string" && states[item.soc]) sources[`bank_soc_${i}`] = { entityId: item.soc, stateObj: states[item.soc] };
  });
  return sources;
}

// Combined battery power and charge over time from the bank's history.
function combineBankSeries(series, config) {
  if (config.show_battery === false || !Array.isArray(config.batteries)) return {};
  const flip = config.invert_battery ? -1 : 1;
  const powers = [];
  const socs = [];
  config.batteries.forEach((item, i) => {
    if (series[`bank_power_${i}`]) powers.push([series[`bank_power_${i}`], flip * (item?.invert ? -1 : 1)]);
    if (series[`bank_soc_${i}`]) socs.push([series[`bank_soc_${i}`], positiveNumber(item?.capacity) || 1]);
  });
  const combine = (list, value, weight) => {
    if (!list.length) return null;
    return list[0][0].map((_, k) => {
      const points = list.filter(([values]) => isNum(values[k]));
      if (!points.length) return null;
      const total = points.reduce((sum, entry) => sum + value(entry, k), 0);
      return weight ? total / points.reduce((sum, [, w]) => sum + w, 0) : total;
    });
  };
  return {
    battery: combine(powers, ([values, sign], k) => values[k] * sign, false),
    soc: combine(socs, ([values, w], k) => values[k] * w, true),
  };
}

// Today's highlights from the power history (5-minute buckets): the solar
// and consumption peaks with their time, the battery's range, battery
// cycles and the time the home ran without the grid.
function dayHighlights(data, spec, today, forecast) {
  if (!data || data.kind !== "power") return null;
  const at = (i) => new Date(spec.start.getTime() + (i + 0.5) * spec.bucketMs);
  const peak = (values) => {
    if (!values) return null;
    let best = -1;
    values.forEach((v, i) => { if (isNum(v) && (best < 0 || v > values[best])) best = i; });
    return best >= 0 && values[best] > ACTIVE_W ? { value: values[best], at: at(best) } : null;
  };
  const socs = (data.soc || []).filter(isNum);
  let offGrid = 0;
  let measured = 0;
  (data.load || []).forEach((load, i) => {
    if (!isNum(load)) return;
    measured++;
    const grid = data.grid?.[i];
    if (load > ACTIVE_W && (!isNum(grid) || grid <= 4 * ACTIVE_W)) offGrid++;
  });
  const minutes = spec.bucketMs / 60000;
  return {
    solarPeak: peak(data.solar),
    loadPeak: peak(data.load),
    socMin: socs.length ? Math.min(...socs) : null,
    socMax: socs.length ? Math.max(...socs) : null,
    cycles: forecast?.capacity && isNum(today.charge) ? today.charge / forecast.capacity : null,
    offGridMinutes: measured && data.grid ? offGrid * minutes : null,
  };
}

// Today against yesterday, the 7-day average and this month, per flow.
// The same days of this month a year ago (1st to today's date), from the
// daily statistics: totals per flow, or null without data that old.
async function loadYearAgo(hass, energy) {
  const now = new Date();
  const start = new Date(now.getFullYear() - 1, now.getMonth(), 1);
  const end = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate() + 1);
  const sources = energySources(energy);
  const response = await hass.callWS({
    type: "recorder/statistics_during_period",
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    statistic_ids: [...new Set(Object.values(sources).flat())],
    period: "day",
    types: ["change"],
    units: { energy: "kWh" },
  });
  const totals = {};
  for (const [name, ids] of Object.entries(sources)) {
    const rows = statRows(response, ids);
    if (rows.length) totals[name] = rows.reduce((sum, row) => sum + Math.max(0, Number(row.change) || 0), 0);
  }
  return Object.keys(totals).length ? deriveLoadEnergy(totals) : null;
}

function comparisonRows(today, week, month, yearAgo = null) {
  const days = week.buckets || [];
  const yesterday = days.length >= 2 ? days[days.length - 2] : null;
  const rows = ["solar", "load", "gridImport", "gridExport"].map((name) => {
    const values = days.map((d) => d[name]).filter(isNum);
    return {
      name,
      today: today[name],
      yesterday: yesterday ? yesterday[name] : null,
      average: values.length ? values.reduce((s, v) => s + v, 0) / values.length : null,
      month: month.totals?.[name] ?? null,
      yearAgo: yearAgo?.[name] ?? null,
    };
  }).filter((row) => [row.today, row.yesterday, row.month].some(isNum));
  return rows.length ? rows : null;
}

// Weather from a Home Assistant weather entity (the `weather_entity` option,
// otherwise the first one found), for themes that draw the sky.
const WEATHER_LOOK = {
  "sunny": { clouds: 0 },
  "clear-night": { clouds: 0 },
  "partlycloudy": { clouds: 2 },
  "cloudy": { clouds: 4, grey: 0.35, sun: false },
  "fog": { clouds: 1, grey: 0.45, sun: false, fog: true },
  "rainy": { clouds: 4, grey: 0.45, sun: false, rain: 1 },
  "pouring": { clouds: 5, grey: 0.6, sun: false, rain: 2 },
  "snowy": { clouds: 4, grey: 0.35, sun: false, snow: true },
  "snowy-rainy": { clouds: 4, grey: 0.45, sun: false, rain: 1, snow: true },
  "hail": { clouds: 5, grey: 0.55, sun: false, rain: 2 },
  "lightning": { clouds: 5, grey: 0.6, sun: false, lightning: true },
  "lightning-rainy": { clouds: 5, grey: 0.6, sun: false, rain: 2, lightning: true },
  "windy": { clouds: 3, wind: true },
  "windy-variant": { clouds: 4, grey: 0.25, wind: true },
  "exceptional": { clouds: 3, grey: 0.3 },
};

function weatherData(hass, config) {
  if (config.show_weather === false) return null;
  const states = hass?.states || {};
  const entityId = config.weather_entity && states[config.weather_entity]
    ? config.weather_entity
    : Object.keys(states).find((id) => id.startsWith("weather."));
  const stateObj = entityId ? states[entityId] : null;
  if (!stateObj || !(stateObj.state in WEATHER_LOOK)) return null;
  const temperature = Number.parseFloat(stateObj.attributes?.temperature);
  return {
    entityId,
    condition: stateObj.state,
    temperature: Number.isFinite(temperature) ? temperature : null,
    unit: stateObj.attributes?.temperature_unit || "°C",
    ...WEATHER_LOOK[stateObj.state],
  };
}

// Panels without optimizers (`panels_per_string`): an estimate per panel
// from the inverter's string power, split evenly over the string's panels,
// and today's PV energy split evenly over all panels. Strings are taken in
// order; a single number applies to every string in use.
function estimatePanels(readings, config, today) {
  const setting = config.panels_per_string;
  const counts = Array.isArray(setting) ? setting.map((n) => Math.round(Number(n)) || 0) : [];
  const each = Math.round(Number(setting)) || 0;
  if (!counts.some((n) => n > 0) && each <= 0) return null;
  const device = (readings || []).find((d) => d.strings.size);
  if (!device) return null;
  let strings = [...device.strings.entries()].sort((a, b) => a[0] - b[0]);
  if (counts.length) strings = strings.slice(0, counts.length);
  else {
    const total = positiveNumber(config.pv_panels);
    const inUse = strings.filter(([, s]) => (s.V?.value ?? 0) > 50 || (s.W?.value ?? 0) > ACTIVE_W);
    strings = total ? strings.slice(0, Math.max(1, Math.round(total / each))) : inUse.length ? inUse : strings;
  }
  const groups = strings.map(([index, s], i) => ({ index, count: counts.length ? counts[i] : each, power: s.W?.value ?? null, entityId: (s.W || s.V || s.A)?.entityId }))
    .filter((g) => g.count > 0);
  const totalPanels = groups.reduce((sum, g) => sum + g.count, 0);
  if (!totalPanels) return null;
  const perPanelToday = isNum(today.solar) ? today.solar / totalPanels : null;
  const maxPer = Math.max(1, ...groups.map((g) => (isNum(g.power) ? g.power / g.count : 0)));
  let n = 0;
  const panelGroups = groups.map((g) => {
    const power = isNum(g.power) ? Math.max(0, g.power) / g.count : null;
    return Array.from({ length: g.count }, () => ({
      serial: `PV${g.index}`,
      name: `#${++n}`,
      entityId: g.entityId,
      today: perPanelToday,
      power,
      share: isNum(power) ? clamp(power / maxPer, 0, 1) : 0,
    }));
  });
  return {
    estimate: true,
    panels: panelGroups.flat(),
    strings: panelGroups,
    stringPower: groups.map((g) => (isNum(g.power) ? Math.max(0, g.power) / g.count : null)),
    median: perPanelToday,
    weakest: null,
    average: perPanelToday,
  };
}

// Status used by themes that show one (LCARS): alert when offline or the
// battery reached its reserve, caution when delayed, close to the reserve,
// a panel is underperforming or the battery is too cold or hot.
function systemStatus(status, forecast, panels, system, gridOff = false) {
  if (status.state === "offline" || (isNum(forecast.soc) && forecast.soc <= forecast.minSoc + 1)) return "alert";
  if (gridOff || status.state === "delayed" || (isNum(forecast.soc) && forecast.soc < forecast.minSoc + 15) || panels?.weakest || system?.batteryWarn || system?.voltageOver || system?.fuseHigh) return "warn";
  return "nominal";
}
