/*!
 * Home Energy Hub for Home Assistant (formerly Solar Flow Card)
 * https://github.com/gratak/solar-flow-card
 * Copyright (C) 2026 gratak
 *
 * This program is free software: you can redistribute it and/or modify it
 * under the terms of the GNU General Public License as published by the Free
 * Software Foundation, either version 3 of the License, or (at your option)
 * any later version. It is distributed WITHOUT ANY WARRANTY; see the GNU
 * General Public License for details: LICENSE in the repository, or
 * <https://www.gnu.org/licenses/>.
 *
 * Versions up to 1.8.0-beta.9 were released under the MIT License and stay
 * available under it. The translations (translations/*.json) remain MIT.
 *
 * The data layer started from the Energy Flow card of hass-deyecloud
 * (https://github.com/heavenknows1978/hass-deyecloud), which is under the
 * MIT License:
 *
 *   Copyright (c) 2024 Trần Công Tuấn Anh
 *
 *   Permission is hereby granted, free of charge, to any person obtaining a
 *   copy of this software and associated documentation files (the
 *   "Software"), to deal in the Software without restriction, including
 *   without limitation the rights to use, copy, modify, merge, publish,
 *   distribute, sublicense, and/or sell copies of the Software, and to
 *   permit persons to whom the Software is furnished to do so, subject to
 *   the following conditions: The above copyright notice and this
 *   permission notice shall be included in all copies or substantial
 *   portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT
 *   WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
 *   THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 *   NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
 *   LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
 *   OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
 *   WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * Built from src/*.js by scripts/build.mjs. Edit the sources, not this file.
 */
const CARD_VERSION = "2.4.0-beta.14";
// The card's type is custom:home-energy-hub since 2.0.0. The old name stays
// registered so dashboards with custom:solar-flow-card keep working.
const CARD_TAG = "home-energy-hub";
const EDITOR_TAG = "home-energy-hub-editor";
const LEGACY_CARD_TAG = "solar-flow-card";
const LEGACY_EDITOR_TAG = "solar-flow-card-editor";
const CARD_TYPE = `custom:${CARD_TAG}`;
const LEGACY_CARD_TYPE = `custom:${LEGACY_CARD_TAG}`;
const THEMES = ["diorama", "schematic", "aurora", "paper", "lcars", "atlantis", "expanse", "foundation", "galaxy", "gate", "reactor"];
// Every period a tab can show; `periods:` picks and orders them.
const PERIODS = ["today", "3d", "7d", "month", "last_month", "billing", "year", "all"];
const DEFAULT_PERIODS = ["today", "3d", "7d", "month", "all"];
// Periods charted month by month.
const MONTHLY_PERIODS = ["year", "all"];
// The billing period tab is there only with `billing_period:` set, and then
// among the default tabs too.
function periodList(config) {
  const billing = Boolean(billingSetting(config?.billing_period));
  const list = Array.isArray(config?.periods)
    ? [...new Set(config.periods.map((p) => String(p).trim().toLowerCase()).filter((p) => PERIODS.includes(p) && (p !== "billing" || billing)))]
    : [];
  if (list.length) return list;
  return billing ? ["today", "3d", "7d", "month", "billing", "all"] : DEFAULT_PERIODS;
}

// `billing_period: { start: "2026-11-15", months: 2 }`: the settlement
// periods run from that date, each that many months long (1 by default).
// null when not set or not a date.
function billingSetting(value) {
  if (!value || typeof value !== "object") return null;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(value.start ?? "").trim());
  if (!match) return null;
  const start = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(start.getTime()) || start.getDate() !== Number(match[3])) return null;
  const months = Math.round(Number(value.months ?? 1));
  // from_month_end: every period starts as many days before the end of its
  // month as the first one (the 19th of November, 11 days before the end,
  // then the 20th of December and the 17th of February).
  const fromEnd = value.from_month_end === true;
  const toEnd = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate() - start.getDate();
  return { start, months: Number.isFinite(months) && months >= 1 && months <= 24 ? months : 1, fromEnd, toEnd };
}

// The billing period that holds `now`, or `back` periods before it:
// { start, end } (end: when the next one starts). A start on the 31st falls
// on the last day of shorter months; with from_month_end, the same number of
// days before the end of each month.
function billingSpan(value, now = new Date(), back = 0) {
  const b = billingSetting(value);
  if (!b) return null;
  const at = (n) => {
    const year = b.start.getFullYear();
    const month = b.start.getMonth() + n * b.months;
    const last = new Date(year, month + 1, 0).getDate();
    return new Date(year, month, b.fromEnd ? Math.max(1, last - b.toEnd) : Math.min(b.start.getDate(), last));
  };
  let n = Math.floor(((now.getFullYear() - b.start.getFullYear()) * 12 + now.getMonth() - b.start.getMonth()) / b.months);
  while (at(n) > now) n -= 1;
  while (at(n + 1) <= now) n += 1;
  n -= Math.max(0, Math.round(Number(back)) || 0);
  return { start: at(n), end: at(n + 1) };
}
// The values along the showroom picture (#214): `showroom_order` first, in its
// order, then the rest as usual.
const SHOWROOM_ITEMS = ["solar", "battery", "grid", "home", "ev", "heat_pump"];
function showroomOrder(config) {
  const own = Array.isArray(config?.showroom_order) ? config.showroom_order.map((v) => String(v).trim().toLowerCase()) : [];
  const first = [...new Set(own.filter((v) => SHOWROOM_ITEMS.includes(v)))];
  return [...first, ...SHOWROOM_ITEMS.filter((v) => !first.includes(v))];
}
// A flow below this many watts counts as idle.
const ACTIVE_W = 5;
