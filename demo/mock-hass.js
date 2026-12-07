// A small stand-in for Home Assistant: DeyeCloud-style sensors plus the two
// recorder WebSocket calls the card uses. For the demo page and screenshots.

const STATION = "62745671";

export const SCENARIOS = {
  noon: { label: "Noon, charging", hour: 12.5, weather: "sunny", generationPower: 5200, consumptionPower: 640, batteryPower: -3900, purchasePower: 0, gridPower: 660, batterySOC: 71 },
  afternoon: { label: "Afternoon, mixed", hour: 15.5, weather: "partlycloudy", generationPower: 1550, consumptionPower: 2760, batteryPower: 1320, purchasePower: 8, gridPower: 0, batterySOC: 55 },
  evening: { label: "Evening, battery", hour: 19.5, weather: "cloudy", generationPower: 0, consumptionPower: 1850, batteryPower: 1850, purchasePower: 0, gridPower: 0, batterySOC: 38 },
  losses: { label: "Evening, inverter losses", hour: 22.25, weather: "rainy", generationPower: 0, consumptionPower: 823, batteryPower: 924, purchasePower: 0, gridPower: 0, batterySOC: 33 },
  night: { label: "Night, grid", hour: 3, weather: "clear-night", generationPower: 0, consumptionPower: 420, batteryPower: 0, purchasePower: 420, gridPower: 0, batterySOC: 10 },
};

function sun(h) {
  return Math.max(0, Math.sin(((h - 6.5) / 12) * Math.PI)) * 5600;
}

function profile(t) {
  const d = new Date(t);
  const h = d.getHours() + d.getMinutes() / 60;
  const pv = sun(h) * (0.85 + 0.15 * Math.sin(t / 7e5));
  const load = 380 + (h > 17 && h < 22 ? 1500 : 0) + (h > 7 && h < 8 ? 2100 : 0) + 120 * Math.sin(t / 3e5);
  const battery = Math.max(-3500, Math.min(3500, load - pv));
  const soc = Math.max(12, Math.min(100, h < 9 ? 35 - h * 2 : h < 15 ? 17 + (h - 9) * 14 : 100 - (h - 15) * 7));
  return {
    generationPower: pv,
    consumptionPower: load,
    batteryPower: battery,
    purchasePower: h < 5 ? 300 : 0,
    gridPower: pv - load > 3500 ? pv - load - 3500 : 0,
    batterySOC: soc,
  };
}

// Gas and water for the utility tabs: a house heated with gas in winter
// (m³ per hour) and a family of four (litres per hour), a little different
// every day.
function utilityUse(kind, t) {
  const d = new Date(t);
  const h = d.getHours();
  const day = Math.floor(t / 864e5);
  const vary = 0.85 + 0.3 * Math.abs(Math.sin(day * 1.9 + h * 0.7));
  if (kind === "gas") return (0.12 + 0.36 * Math.exp(-((h - 6.5) ** 2) / 3) + 0.3 * Math.exp(-((h - 18.5) ** 2) / 6) + (h < 5 || h > 22 ? 0.08 : 0.05)) * vary;
  return (1.5 + 34 * Math.exp(-((h - 7) ** 2) / 1.6) + 22 * Math.exp(-((h - 20) ** 2) / 2.5) + 8 * Math.exp(-((h - 13) ** 2) / 3) + (h < 6 ? 0 : 3)) * vary;
}

// A meter's reading (m³) at an instant: the hours used since a fixed start.
const METER_START = { gas: 4012.4, water: 296.8 };
function meterAt(kind, t) {
  const start = Date.UTC(2026, 9, 1);
  let total = 0;
  for (let at = start; at + 36e5 <= t; at += 36e5) total += utilityUse(kind, at);
  const hour = Math.floor((t - start) / 36e5) * 36e5 + start;
  total += utilityUse(kind, hour) * ((t - hour) / 36e5);
  return METER_START[kind] + (kind === "water" ? total / 1000 : total);
}

export function createHass({ scenario = "afternoon", language = "pl", weather, optimizers = true, ev = "", utilities = false } = {}) {
  const live = SCENARIOS[scenario] || SCENARIOS.afternoon;
  const states = {};
  const now = new Date().toISOString();
  const add = (id, state, attributes) => {
    states[id] = { entity_id: id, state: String(state), attributes: { station_id: STATION, station_name: "Dom", ...attributes }, last_updated: now, last_changed: now };
  };
  const condition = weather || live.weather || "sunny";
  states["weather.home"] = {
    entity_id: "weather.home", state: condition, last_updated: now, last_changed: now,
    attributes: { friendly_name: "Home", temperature: { "clear-night": 6, snowy: -2, "snowy-rainy": 1 }[condition] ?? 14, temperature_unit: "°C" },
  };
  // Two separate batteries for the "two batteries" demo (10 + 13.5 kWh).
  const bank = [["lfp", 10, live.batterySOC + 8, 0.45, 51.6, 21], ["hv", 13.5, live.batterySOC - 6, 0.55, 204.8, 24]];
  for (const [id, , soc, share, voltage, temp] of bank) {
    const plain = (key, value, unit) => { states[`sensor.${id}_${key}`] = { entity_id: `sensor.${id}_${key}`, state: String(value), attributes: { unit_of_measurement: unit }, last_updated: now, last_changed: now }; };
    plain("soc", Math.max(0, Math.min(100, soc)), "%");
    plain("power", live.batteryPower * share, "W");
    plain("voltage", voltage, "V");
    plain("temperature", temp, "°C");
  }
  // An electric car for the "EV" demo: charging (part of the home's use) or parked.
  if (ev) {
    const plain = (id, value, unit) => { states[id] = { entity_id: id, state: String(value), attributes: { unit_of_measurement: unit }, last_updated: now, last_changed: now }; };
    plain("sensor.ev_power", ev === "charging" ? Math.min(2200, live.consumptionPower * 0.8) : 0, "W");
    plain("sensor.ev_soc", ev === "charging" ? 64 : 80, "%");
  }
  const units = { batterySOC: "%" };
  for (const key of ["generationPower", "consumptionPower", "gridPower", "purchasePower", "wirePower", "chargePower", "dischargePower", "batteryPower", "batterySOC"]) {
    add(`sensor.deye_${key.toLowerCase()}`, live[key] ?? 0, { sensor_type: "station_latest", metric_key: key, unit_of_measurement: units[key] || "W" });
  }
  const today = { generationValue: 18.4, consumptionValue: 12.7, gridValue: 3.1, purchaseValue: 0.9, chargeValue: 7.8, dischargeValue: 4.3 };
  for (const [key, value] of Object.entries(today)) {
    add(`sensor.deye_${key.toLowerCase()}_today`, value, { sensor_type: "daily", metric_key: key, relative_day: "today", unit_of_measurement: "kWh", state_class: "total_increasing" });
  }
  const inverter = (key, value, unit) => add(`sensor.deye_inverter_${key.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`, value, {
    sensor_type: "device", device_type: "INVERTER", device_sn: "2603313875", device_key: key, unit_of_measurement: unit,
  });
  const pv1 = live.generationPower * 0.52;
  const pv2 = live.generationPower * 0.48;
  inverter("DCVoltagePV1", pv1 ? 342.1 : 12.4, "V");
  inverter("DCCurrentPV1", pv1 / 342.1, "A");
  inverter("DCPowerPV1", pv1, "W");
  inverter("DCVoltagePV2", pv2 ? 331.4 : 11.8, "V");
  inverter("DCCurrentPV2", pv2 / 331.4, "A");
  inverter("DCPowerPV2", pv2, "W");
  // Unused inputs: Deye inverters report them as 0 V / 0 A.
  for (const n of [3, 4]) {
    inverter(`DCVoltagePV${n}`, 0, "V");
    inverter(`DCCurrentPV${n}`, 0, "A");
    inverter(`DCPowerPV${n}`, 0, "W");
  }
  inverter("ACTemperature", 41.2, "°C");
  inverter("DCTemperature", 37.5, "°C");
  inverter("BatteryVoltage", 52.8, "V");
  inverter("BatteryCurrent", -live.batteryPower / 52.8, "A");
  // Deye also reports the first battery input and an empty second one.
  inverter("BatteryCurrent1", -live.batteryPower / 52.8, "A");
  inverter("BatteryCurrent2", 0, "A");
  for (const [i, v] of [236.9, 239.6, 237.3].entries()) inverter(`LoadVoltageL${i + 1}`, v + 0.4, "V");
  inverter("GridFrequency", 50.01, "Hz");
  inverter("ACOutputFrequency", 50.0, "Hz");
  inverter("ACVoltageRUA", 236.9, "V");
  inverter("Temperature- Battery", scenario === "night" ? 7.5 : 18.5, "°C");
  inverter("BatteryTotalCurrent", Math.abs(live.batteryPower) / 52.8, "A");
  const split = [0.12, 0.5, 0.38];
  const gridNow = (live.purchasePower || 0) - (live.gridPower || 0);
  split.forEach((share, i) => {
    inverter(`LoadPowerL${i + 1}`, live.consumptionPower * share, "W");
    inverter(`GridPowerL${i + 1}`, gridNow / 3, "W");
    inverter(`GridVoltageL${i + 1}`, [236.9, 239.6, 237.3][i], "V");
  });
  inverter("TotalInverterOutputPower", Math.max(0, live.consumptionPower - (live.purchasePower || 0)) * 0.98, "W");
  inverter("RatedPower", 10000, "W");
  inverter("TotalGeneratorPower", 0, "W");
  for (let i = 0; optimizers && i < 16; i++) {
    const serial = `OPT${2400 + i}`;
    const value = i === 11 ? 0.61 : 1.12 + (i % 5) * 0.03;
    add(`sensor.optimizer_${serial.toLowerCase()}_today`, value, { sensor_type: "optimizer", metric_key: "today", device_sn: serial, unit_of_measurement: "kWh" });
    add(`sensor.optimizer_${serial.toLowerCase()}_power`, (live.generationPower / 16) * (i === 11 ? 0.55 : 1), { sensor_type: "optimizer", metric_key: "power", device_sn: serial, unit_of_measurement: "W" });
  }

  if (utilities) {
    for (const kind of ["gas", "water"]) {
      states[`sensor.${kind}_meter`] = { entity_id: `sensor.${kind}_meter`, state: meterAt(kind, Date.now()).toFixed(3), last_updated: now, last_changed: now,
        attributes: { unit_of_measurement: "m³", device_class: kind, state_class: "total_increasing", friendly_name: kind === "gas" ? "Gas meter" : "Water meter" } };
    }
  }

  const callWS = async (message) => {
    await new Promise((resolve) => setTimeout(resolve, 40));
    if (message.type === "energy/get_prefs") {
      if (!utilities) throw new Error("not set up");
      return { energy_sources: [
        { type: "gas", stat_energy_from: "sensor.gas_meter", stat_cost: null, entity_energy_price: null, number_energy_price: 3.62 },
        { type: "water", stat_energy_from: "sensor.water_meter", stat_cost: null, entity_energy_price: null, number_energy_price: 16.5 },
      ], device_consumption: [] };
    }
    if (message.type === "recorder/statistics_during_period" && message.statistic_ids.some((id) => /^sensor\.(gas|water)_meter$/.test(id))) {
      const out = {};
      const step = message.period === "day" ? 864e5 : 36e5;
      const end = Math.min(Date.now(), Date.parse(message.end_time || new Date().toISOString()));
      for (const id of message.statistic_ids) {
        const kind = id.includes("gas") ? "gas" : "water";
        // Litres when the card asks for them; the meters count m³.
        const scale = message.units?.volume === "L" ? 1000 : 1;
        const rows = [];
        for (let t = new Date(message.start_time).getTime(); t < end; ) {
          const next = step === 864e5 ? new Date(new Date(t).setDate(new Date(t).getDate() + 1)).getTime() : t + step;
          if (step === 36e5 && next > end) break;
          const a = meterAt(kind, t);
          const b = meterAt(kind, Math.min(next, end));
          rows.push({ start: t, end: next, change: (b - a) * scale, state: b * scale });
          t = next;
        }
        out[id] = rows;
      }
      return out;
    }
    if (message.type === "history/history_during_period") {
      const start = Date.parse(message.start_time);
      const end = Date.parse(message.end_time);
      const out = {};
      for (const id of message.entity_ids) {
        const key = states[id]?.attributes?.metric_key;
        const rows = [];
        for (let t = start; t <= end; t += 5 * 60000) {
          const p = profile(t);
          const value = key in p ? p[key] : key === "chargePower" || key === "dischargePower" || key === "wirePower" ? 0 : 0;
          rows.push({ s: value.toFixed(0), lu: t / 1000 });
        }
        out[id] = rows;
      }
      return out;
    }
    if (message.type === "recorder/statistics_during_period") {
      const out = {};
      const nowDate = new Date();
      for (const id of message.statistic_ids) {
        const key = states[id]?.attributes?.metric_key;
        const rows = [];
        const scale = { generationValue: 1, consumptionValue: 0.7, purchaseValue: 0.12, gridValue: 0.18, chargeValue: 0.4, dischargeValue: 0.32 }[key] ?? 0.3;
        if (message.period === "day") {
          for (let d = new Date(message.start_time); d <= nowDate; d.setDate(d.getDate() + 1)) {
            const base = 10 + 12 * Math.abs(Math.sin(d.getDate() * 1.7));
            rows.push({ start: d.getTime(), change: base * scale * (key === "consumptionValue" ? 0.9 : 1) + (key === "consumptionValue" ? 5 : 0) });
          }
        } else {
          for (let i = 0; i < 22; i++) {
            const d = new Date(2024, 11 + i, 1);
            if (d > nowDate) break;
            const season = 1 + Math.sin(((d.getMonth() - 2) / 12) * 2 * Math.PI);
            rows.push({ start: d.getTime(), change: key === "consumptionValue" ? 380 : key === "purchaseValue" ? 140 * (2 - season) : 420 * season * scale });
          }
        }
        out[id] = rows;
      }
      return out;
    }
    throw new Error(`Unsupported mock call ${message.type}`);
  };

  return { states, language, locale: { language }, callWS };
}
