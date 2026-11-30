// ---------------------------------------------------------------------------
// Time zone (#182): the card counts hours, days and "today" in the zone of
// the installation, not of the browser that shows it. `Date` inside the card
// is a subclass whose local getters, setters, constructor from parts and
// toLocale…String work in that zone (`time_zone:`, by default Home
// Assistant's own). When the zone is the browser's, it is the plain Date.
// ---------------------------------------------------------------------------

const NativeDate = globalThis.Date;
const TIME_ZONE = { id: null, browser: null };
const zoneFormatters = new Map();
const wallCache = new Map();

function browserZone() {
  if (TIME_ZONE.browser === null) {
    try {
      TIME_ZONE.browser = new Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (error) {
      TIME_ZONE.browser = "";
    }
  }
  return TIME_ZONE.browser;
}

// The zone to count in: `time_zone` (an IANA name, or "browser"), else Home
// Assistant's; null when that is the browser's own or not a known zone.
function setTimeZone(config, hass) {
  const wanted = config?.time_zone === "browser" ? null : (config?.time_zone || hass?.config?.time_zone || null);
  let id = null;
  if (typeof wanted === "string" && wanted && wanted !== browserZone()) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: wanted });
      id = wanted;
    } catch (error) {
      id = null;
    }
  }
  if (id !== TIME_ZONE.id) wallCache.clear();
  TIME_ZONE.id = id;
}

function zoneFormatter(zone) {
  if (!zoneFormatters.has(zone)) {
    zoneFormatters.set(zone, new Intl.DateTimeFormat("en-US", {
      timeZone: zone, hourCycle: "h23", weekday: "short",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    }));
  }
  return zoneFormatters.get(zone);
}

const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// The wall clock of an instant in the zone: year, month (0–11), day, hour,
// minute, second, millisecond and weekday.
function wallOf(ms, zone) {
  const key = `${zone}|${ms}`;
  const hit = wallCache.get(key);
  if (hit) return hit;
  const parts = {};
  for (const { type, value } of zoneFormatter(zone).formatToParts(new NativeDate(ms))) parts[type] = value;
  const wall = {
    y: Number(parts.year), mo: Number(parts.month) - 1, d: Number(parts.day),
    h: Number(parts.hour) % 24, mi: Number(parts.minute), s: Number(parts.second),
    ms: ((ms % 1000) + 1000) % 1000, wd: WEEKDAYS[parts.weekday],
  };
  if (wallCache.size > 4000) wallCache.clear();
  wallCache.set(key, wall);
  return wall;
}

// How far the zone's wall clock is ahead of UTC at an instant, in ms.
function zoneOffset(ms, zone) {
  const w = wallOf(ms, zone);
  return NativeDate.UTC(w.y, w.mo, w.d, w.h, w.mi, w.s, w.ms) - ms;
}

// The instant a wall clock time in the zone stands for (the parts may
// overflow, as with Date: month 12 is next January).
function fromWall(y, mo, d, h, mi, s, ms, zone) {
  const guess = NativeDate.UTC(y, mo, d, h, mi, s, ms);
  const first = guess - zoneOffset(guess, zone);
  const second = guess - zoneOffset(first, zone);
  return second;
}

class ZonedDate extends NativeDate {
  constructor(...args) {
    if (TIME_ZONE.id && args.length >= 2 && args.every((n) => typeof n === "number")) {
      const [y, mo, d = 1, h = 0, mi = 0, s = 0, ms = 0] = args;
      super(fromWall(y, mo, d, h, mi, s, ms, TIME_ZONE.id));
    } else {
      super(...args);
    }
  }

  _wall() { return wallOf(this.getTime(), TIME_ZONE.id); }

  getFullYear() { return TIME_ZONE.id ? this._wall().y : super.getFullYear(); }
  getMonth() { return TIME_ZONE.id ? this._wall().mo : super.getMonth(); }
  getDate() { return TIME_ZONE.id ? this._wall().d : super.getDate(); }
  getDay() { return TIME_ZONE.id ? this._wall().wd : super.getDay(); }
  getHours() { return TIME_ZONE.id ? this._wall().h : super.getHours(); }
  getMinutes() { return TIME_ZONE.id ? this._wall().mi : super.getMinutes(); }
  getSeconds() { return TIME_ZONE.id ? this._wall().s : super.getSeconds(); }
  getTimezoneOffset() { return TIME_ZONE.id ? -zoneOffset(this.getTime(), TIME_ZONE.id) / 60000 : super.getTimezoneOffset(); }

  // Change some wall clock parts and keep the others.
  _setWall(change) {
    const w = { ...this._wall() };
    change(w);
    return this.setTime(fromWall(w.y, w.mo, w.d, w.h, w.mi, w.s, w.ms, TIME_ZONE.id));
  }

  setFullYear(y, mo, d) {
    if (!TIME_ZONE.id) return super.setFullYear(...arguments);
    return this._setWall((w) => { w.y = y; if (mo !== undefined) w.mo = mo; if (d !== undefined) w.d = d; });
  }

  setMonth(mo, d) {
    if (!TIME_ZONE.id) return super.setMonth(...arguments);
    return this._setWall((w) => { w.mo = mo; if (d !== undefined) w.d = d; });
  }

  setDate(d) {
    if (!TIME_ZONE.id) return super.setDate(d);
    return this._setWall((w) => { w.d = d; });
  }

  setHours(h, mi, s, ms) {
    if (!TIME_ZONE.id) return super.setHours(...arguments);
    return this._setWall((w) => { w.h = h; if (mi !== undefined) w.mi = mi; if (s !== undefined) w.s = s; if (ms !== undefined) w.ms = ms; });
  }

  setMinutes(mi, s, ms) {
    if (!TIME_ZONE.id) return super.setMinutes(...arguments);
    return this._setWall((w) => { w.mi = mi; if (s !== undefined) w.s = s; if (ms !== undefined) w.ms = ms; });
  }

  setSeconds(s, ms) {
    if (!TIME_ZONE.id) return super.setSeconds(...arguments);
    return this._setWall((w) => { w.s = s; if (ms !== undefined) w.ms = ms; });
  }

  toDateString() {
    if (!TIME_ZONE.id) return super.toDateString();
    const w = this._wall();
    return `${w.y}-${String(w.mo + 1).padStart(2, "0")}-${String(w.d).padStart(2, "0")}`;
  }

  toLocaleString(locales, options) { return super.toLocaleString(locales, zonedOptions(options)); }
  toLocaleDateString(locales, options) { return super.toLocaleDateString(locales, zonedOptions(options)); }
  toLocaleTimeString(locales, options) { return super.toLocaleTimeString(locales, zonedOptions(options)); }
}

function zonedOptions(options) {
  if (!TIME_ZONE.id || options?.timeZone) return options;
  return { ...(options || {}), timeZone: TIME_ZONE.id };
}

// Inside the card, every Date counts in the installation's zone.
// eslint-disable-next-line no-shadow-restricted-names
const Date = ZonedDate;
