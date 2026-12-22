# Home Energy Hub

**Your home's energy in one Home Assistant card:** live power flow, charts, battery and PV forecasts, what each device costs, gas and water, virtual storage, phases and inverter details in eleven themes. Any inverter, with or without solar or a battery; DeyeCloud set up automatically.

*Formerly **Solar Flow Card**. Since 2.0.0 the card type is `custom:home-energy-hub`; `custom:solar-flow-card` keeps working. See [Upgrading to 2.0](#upgrading-to-20).*

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://hacs.xyz/)
[![Release](https://img.shields.io/github/v/release/gratak/solar-flow-card?label=version)](https://github.com/gratak/solar-flow-card/releases)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-blue.svg)](LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/gratak)

[![Open your Home Assistant instance and open this repository in the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=gratak&repository=solar-flow-card&category=plugin)

**[Try it in your browser](https://gratak.github.io/solar-flow-card/demo/)**: all themes, scenarios and languages on demo data, no installation needed.

![Home Energy Hub themes](docs/themes.gif)

Your home's energy in one Home Assistant card:
- **Live power flow** between solar, battery, grid and home.
- **Charts and history:** today, the last days, the month, all time.
- **Forecasts:** how long the battery lasts and the PV production forecast.
- **What each device uses and costs**, hour by hour at that hour's price, with a pop-up per device and its cycles (a dishwasher, a washing machine).
- **Gas and water** on their own pages, or a card for gas and water only.
- **Your billing period**, as on the bills.
- **Virtual storage** for hourly net-balancing tariffs.
- **Installation details:** phases, inverter details and per-panel production.

It comes in eleven themes, compact or wide, as one card or split into several. It works with or without solar panels or a battery.

DeyeCloud sensors are found automatically. Any other inverter works by picking its sensors in the visual editor; see also the [configuration guide for any inverter](docs/configuration.md).

| Diorama | Aurora | Paper | LCARS |
|---|---|---|---|
| ![Diorama](docs/diorama.png) | ![Aurora](docs/aurora.png) | ![Paper](docs/paper.png) | ![LCARS](docs/lcars.png) |

| Atlantis | Expanse | Foundation | Far galaxy |
|---|---|---|---|
| ![Atlantis](docs/atlantis.png) | ![Expanse](docs/expanse.png) | ![Foundation](docs/foundation.png) | ![Far galaxy](docs/galaxy.png) |

**Schematic**, the flow at a glance:

<img src="docs/schematic.png" alt="Schematic" width="420">

**Gate Command**, wide (`wide: true`):

![Gate Command, wide](docs/gate-wide.png)

**Reactor**, compact and wide:

| Reactor | Reactor, wide |
|---|---|
| ![Reactor](docs/reactor.png) | ![Reactor, wide](docs/reactor-wide.png) |

## Features

- **Live power flow** between solar, battery, grid and home, animated in the direction energy moves.
- **Periods** 24H, 3D, 7D, month and all time for production, consumption, grid import/export and battery charge/discharge.
- **Charts** following the selected period: power over the day (24H, 3D) and daily or monthly energy bars (7D, month, all). Hover or tap for values; click a legend entry to hide or show that series (remembered in the browser).
- **Period summary**: self-sufficiency, self-consumption, savings, avoided CO₂ and yield per kWp (energy produced per kW of installed panels; compare days and installations). Each item can be switched off.
- **Installations without PV** (battery with an EMS): `show_solar: false`. **Without a battery** (PV only): `show_battery: false`.
- **Battery forecast**: time until full while charging, time until the reserve while discharging.
- **Installation**: power on each phase (L1/L2/L3) with grid power and voltage and the spread between phases, inverter load against its rated power, battery temperature, voltage and current with a warning when the battery is too cold or hot to charge fully, and the generator while it runs.
- **Inverter details** (tap the inverter or the house): PV strings, temperatures, battery and grid readings.
- **Panels**: one tile per optimizer with today's production; the weakest panel is highlighted when it falls below 85% of the median. Without optimizers, `panels_per_string` shows one tile per string with its power and an estimate per panel.
- **Consumers**: where the home's power goes, each device's energy and what it cost today, this week or in the billing period, worked out hour by hour at that hour's price (the share from your own solar and battery counts at what selling it would have earned). A tap opens a pop-up with the device's use and cost over Today, 7D, 30D or the billing period, its standby power and, for a dishwasher or a washing machine, its cycles with a warning when one used much less or more than usual.
- **Gas and water**: when the Energy dashboard counts them (or with your own meters), tabs at the top of the card, Electricity | Gas | Water, each with today's use against a usual day, a chart, costs and the meter. `electricity: false` makes a card of gas and water alone.
- **Billing period**: set it as on your bills (also counted from the end of the month); the summary, the consumers and gas and water get a billing period tab.
- **Wide layout** (`wide: true`) for every theme: everything visible at once on a wide dashboard, plus "Today at a glance" (peaks, battery range and cycles, time without the grid) and a comparison with yesterday, the week and the month.
- **Eight languages** (English, Polish, Dutch, German, Portuguese, French, Spanish, Italian) and a visual editor with a quick start; [more languages welcome](CONTRIBUTING.md#add-or-improve-a-translation).

History comes from Home Assistant itself (recorder history and long-term statistics), so the card adds no requests to your inverter's cloud.

## Themes

| Theme | Look |
|---|---|
| `diorama` | A rendered house with a solar roof, a home battery, a power line and your car on the driveway, in the style of an EV maker's app: glowing flows, by day and by night. `diorama_style: classic` brings back the drawn isometric house, whose sky follows the time of day and the weather (drifting clouds, rain, snow, fog, lightning). |
| `schematic` | The flow at a glance, like an inverter maker's portal: the Diorama's drawings of the solar panels, the pylon, the battery, the house (and the car and a heat pump, when set) in a cross on small tiles, straight lines with arrows towards where the power goes, a large value under each element, the battery in the colour of its level, and today's self-sufficiency, self-consumption, battery level and solar surplus or deficit beside them. Light or dark with `dark_mode`. |
| `aurora` | Neon rings and glowing flows on a night sky. |
| `paper` | An editorial page: a sentence that explains the moment and a Sankey diagram of where the power goes. |
| `lcars` | A starship operations panel with segment bars, a battery cell gauge and a status line. |
| `atlantis` | A holographic power core: the inverter in a crystal with its load on the ring, hexagonal panels. |
| `expanse` | A ship's power distribution display: bracketed readouts, orbital trajectories and a segmented charge bar with the reserve in red. |
| `foundation` | A radiant of slowly turning golden orbits around the inverter, with a battery forecast written below. |
| `galaxy` | A targeting computer flying down a trench, with the moment told as an opening crawl; the target turns red at the battery reserve. |
| `gate` | A gate control room with a dialing computer listing every flow. Compact: a smaller gate whose four chevrons are the connection points of pictures in the corners (solar cells, a zero point module filled to the battery level, a dial home device for the grid, the mountain base for the home); they pulse while power flows, the other five show the battery level. Wide: the full gate with all nine chevrons for the battery level, the dialing computer and the chart side by side. |
| `reactor` | A helmet HUD around an arc reactor. Its light segments glow with the solar power (one of ten per 10% of the installation's size, `pv_capacity`), with an overdrive glow above 80%; the inner arcs turn while the battery charges or discharges. The weather shows on the visor: sun glare, stars at night, rain running down the glass, snow, fog and lightning. Gauges for the battery level and the solar share, and a status line (nominal output, reserve power, grid assist). |

## Installation

### HACS

The card is in the default HACS store. Click the button to open it in HACS on your Home Assistant (HACS must be installed):

[![Open your Home Assistant instance and open this repository in the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=gratak&repository=solar-flow-card&category=plugin)

Or search HACS for **Home Energy Hub**, **Download**, then reload the browser. HACS adds the dashboard resource for you.

### Manual

Copy `solar-flow-card.js` to `config/www/` and add a dashboard resource `/local/solar-flow-card.js` of type **JavaScript module**.

## Configuration

**Quick start:** for a new card the editor asks whether to use a short wizard or to set the card up by hand (the wizard is also behind its "Quick start" button): first what the card should follow (electricity, gas, water: any of them), then for electricity where the data comes from (DeyeCloud, the Energy dashboard, or your inverter's integration, whose sensors it proposes), the prices, and the installation and extras (PV power, battery capacity, the PV forecast sensors of Solcast or Forecast.Solar, which it finds itself, and the Sun section with the way the house faces), for gas and water the meter and its price, and last the look.

**Works out of the box in two cases:**
- **DeyeCloud:** the integration's sensors are found automatically.
- **Home Assistant's Energy dashboard:** the card uses the sensors set up under *Settings → Dashboards → Energy* (grid, solar, battery, home; several of a kind are added up), including the power sensors and the battery's charge level and capacity where they are set there. Nothing to configure in the card; anything you do set in the card takes precedence. In the editor, **Sensors → "Write them into this card"** copies them into the card's YAML to adjust.


For inverters other than DeyeCloud, the [configuration guide](docs/configuration.md) explains every `entities:` entry, the units and state classes the card expects, the helper sensors to create when something is missing, and has complete examples (including Huawei with a separate energy meter).

At the top of the visual editor, the chips **⚡ Electricity · 🔥 Gas · 💧 Water** choose what the card shows; each one chosen gets a tab on the card and its own settings below. Then come the appearance (the theme, with only that theme's own options) and, for electricity, the **sensors** (pick each one from your Home Assistant entities), the **sections** (tick and reorder), your installation, the devices and consumers, the prices and billing, the periods and summary, the PV forecast and virtual storage; then gas and water, each with its meter and price, and more. Every sensor field shows its value right now (or what DeyeCloud found by itself) and warns about likely mistakes: a sensor that does not exist or has the wrong unit, a lifetime counter set up as a daily one, a size entered in W instead of kW, a grid sensor with the other sign. Options the editor does not show stay in your YAML untouched.

```yaml
type: custom:home-energy-hub
theme: diorama
battery_capacity: 23.5
battery_min_soc: 20
pv_capacity: 8
pv_panels: 16
price_import: 1.10
price_export: 0.30
co2_factor: 0.7
```

### General

| Option | Default | Description |
|---|---|---|
| `theme` | `diorama` | `diorama`, `aurora`, `paper`, `lcars`, `atlantis`, `expanse`, `foundation`, `galaxy`, `gate` or `reactor`. |
| `title` | station name | Card title. |
| `language` | Home Assistant language | `en`, `pl`, `nl`, `de`, `pt`, `fr` or `es`; also in the visual editor. |
| `background` | – | `glass`: a translucent, blurred card that lets the dashboard view's background image show through (a nearly solid frosted white in the light Schematic, Diorama and Paper, so they stay readable on a dark dashboard; dark glass in the other themes). Also in the editor. |
| `wide` | `false` | Wide layout for a wide dashboard (a panel view or a full-width section): the main view and the chart side by side, every section open below in columns, inverter details included. Below about 880 px of card width the card stays compact. Also in the editor. |
| `show_insights` | with `wide` | "Today at a glance" (solar and consumption peaks with their time, the battery's range today, battery cycles, time without the grid) and a comparison of today with yesterday, the 7-day average and this month. Shown in the wide layout; `true` shows it in the compact layout too, `false` hides it. Also in the editor. |
| `period` | `today` | Tab shown when the dashboard opens: `today`, `3d`, `7d`, `month`, `billing` or `all`. |
| `station_id` | first station | DeyeCloud station, when the account has several. |
| `animation` | `true` | Animated flows. |
| `load_fonts` | `false` | `true` loads the theme's own fonts from Google Fonts (see [Fonts](#fonts)). By default the card uses fonts already on your device and connects nowhere. Also in the editor. |
| `font_url` | – | Your own font stylesheet instead, e.g. a self-hosted copy in `/config/www` (`/local/fonts/solar-flow-card.css`). |
| `time_zone` | Home Assistant's | The time zone the card counts hours, days and "today" in, by default Home Assistant's own (`hass.config.time_zone`), so a dashboard viewed from another time zone shows the installation's times. An IANA name such as `Asia/Kolkata`, or `browser` for the viewing device's zone. In the editor under More. |
| `show_weather` | `true` | Diorama and Reactor: draw the weather of a Home Assistant weather entity (the Diorama sky, the Reactor visor), with the temperature next to the clock. In the editor under Appearance, with these themes. |
| `weather_entity` | first `weather.*` entity | Weather entity for the Diorama and Reactor themes. In the editor under Appearance, with these themes. |

### Your installation

| Option | Default | Description |
|---|---|---|
| `show_solar` | `true` | `false` for installations without PV (a battery with an EMS): every theme drops the sun, roof modules, PV production and the PV-based summary items. |
| `show_battery` | `true` | `false` for installations without a battery: every theme drops the battery, its flows, forecast, tiles and chart series; themes that showed the charge level in the middle show today's self-sufficiency instead. |
| `battery_capacity` | – | Usable battery capacity in kWh. Enables the battery forecast and the stored energy. |
| `battery_min_soc` | `10` | Battery reserve in %. "Lasts until" counts down to this level. |
| `pv_capacity` | – | PV size in kWp. Enables the yield per kWp. |
| `pv_panels` | `8` | Modules drawn on the Diorama roof when no optimizers are found. |
| `battery_day` | `true` | The battery over the next 24 hours: the charge level simulated hour by hour from the hourly PV forecast and the home's usual consumption at each hour (the last 7 days of statistics). The battery forecast gets a line such as "Next 24 h: full around 12:40 · lowest 35% around 06:00", and the 24H chart continues the charge level as a dotted line. Needs `battery_capacity` and an hourly PV forecast (Solcast attributes, or a forecast set up in Home Assistant's Energy dashboard such as Forecast.Solar). `false` turns it off. |
| `price_window` | `3` | With hourly prices: the cheapest hours in a row among the coming ones are named under the Energy prices chart and underlined in it, with the solar forecast for those hours when an hourly PV forecast is available. Coming hours with a negative price are listed too. A number of hours (1–12); `false` turns it off. |
| `colors` | theme | Your own colours for the charts, tiles and bars: `colors: { solar: "#f5a400", load: "#f26b5b", grid: "#5b8def", battery: "#1fbf86" }` (any of them). Also in the editor under Appearance. The themes' scenes keep their own artwork. |
| `show_costs` | `false` | With prices set: the summary also shows what the energy bought cost and what the energy sold was worth, next to the savings. |
| `periods` | `[today, 3d, 7d, month, all]` | The period tabs and their order, from `today`, `3d`, `7d`, `month`, `last_month` (the whole previous month), `billing` (the billing period, with `billing_period` set; then among the default tabs too), `year` (this year, month by month) and `all`. Leave one out to hide its tab. Also in the editor under Periods and summary. |
| `period_browse` | `true` | Arrows under the period tabs to browse earlier periods: the day before, the three days or the week before, earlier months and years. The dates in between return to the current period. `false` hides them. In the editor under Periods and summary → Period tabs. |
| `energy_title` | `true` | `false` hides the energy section's heading ("24H · Today"), for a compact card. With a single period under `periods` the tabs are hidden by themselves; with `period_browse: false` too, the section shows just the chart, tiles and summary. In the editor under Periods and summary → Period tabs. |
| `ev` | – | Diorama and Schematic: an electric car beside the house with its charger, a flow while it charges and a pill with the power and charge level: `ev: { power: sensor.wallbox_power, soc: sensor.car_battery, name: Model 3, color: "#b3121b" }` (either sensor is enough; `color` is the paint, pearl white by default). Also in the editor under Devices and consumers → Electric car. Your own car instead of the built-in one: `image: /local/car.webp` (transparent background, the front to the lower left), optionally `image_night:` and `mirror: true` for a car facing the other way. |
| `heat_pump` | – | Diorama (both scenes) and Schematic: a heat pump beside the house, with its power and a line from the house while it runs: `heat_pump: { power: sensor.heat_pump_power, name: Heat pump }`. In the editor under Devices and consumers. |
| `devices` | – | Schematic: up to three more things you charge (e-bikes, a scooter, a second car, a mower) in a row under the house, each with a line from the house while it charges: `devices: [{ name: Bike, power: sensor.bike_charge_power, soc: sensor.bike_battery, image: /local/bike.webp }]`. `image` is your own picture (best with a transparent background); without one, `icon` (default `mdi:power-plug-battery`) is shown. In the editor under Devices and consumers → More devices. |
| `utilities` | `true` | Gas and water tabs at the top of the card, from the Energy dashboard: see [Gas and water](#gas-and-water). `false` hides them. In the editor: the Gas and Water chips at the top. |
| `gas` | Energy dashboard | The gas meter and its price, to use another meter than the Energy dashboard's: `gas: { meter: sensor.gas_meter, price: 3.62 }`. `false` hides the gas tab. `billing_period` here gives gas its own billing period (otherwise the card's). In the editor: the Gas chip at the top and the Gas group. |
| `water` | Energy dashboard | The same for water: `water: { meter: sensor.water_meter, price: 16.5 }` (price per m³). `false` hides the water tab. In the editor: the Water chip at the top and the Water group. |
| `electricity` | `true` | `false`: a card for gas and water only, without electricity (no energy sensors needed), with tabs between gas and water when there are both. In the editor: the Electricity chip at the top. |
| `diorama_style` | `showroom` | Diorama's scene. `showroom` (the default since 2.2.0): a rendered house in the style of an EV maker's app, by day and by night, with glowing flows from the roof, the battery, the grid line and to the car. `classic`: the drawn isometric house from before 2.2.0, with the sky that follows the time of day and the weather. In the editor under Appearance → Scene. |
| `showroom_labels` | `bar` | In the showroom scene: how the values are shown. `bar`: a strip along the bottom of the picture, each value with its icon and name; `icons`: small chips with an icon beside the roof, the battery, the pole, the house and the car. In the editor under Appearance → Values. |
| `showroom_order` | `[solar, battery, grid, home, ev, heat_pump]` | In the showroom scene: the order of the values in the strip along the bottom of the picture, for example as the devices stand in the picture: `[solar, heat_pump, battery, home, ev, grid]`. Values left out follow in the usual order, devices you don't have are skipped. In the editor under Appearance. |
| `clear_flow` | `false` | Diorama, both scenes: `true` adds an arrow where each flow goes and bolder lines, and shows the battery in the colour of its level, in 10% steps from red (empty) through yellow to green (full); in the showroom scene its cabinet lights up and fills to the level. Off by default, so the showroom picture stays realistic. In the editor under Appearance. |
| `dark_mode` | `false` | Diorama: the card around the scene in night colours for dark dashboards. `true`, or `auto` to follow Home Assistant's dark mode. Also in the editor under Appearance. |
| `payback` | – | Payback: `payback: { cost: 42000, saved_before: 3500 }` (or just `payback: 42000`). The energy section shows how much of the system's cost the all-time savings have paid back, with a bar and the estimated payback date at the average rate so far. `saved_before` adds savings from before Home Assistant's statistics begin. Needs prices (`price_import` or a settlement). Also in the editor under Periods and summary. |
| `inverter_power_rating` | from the inverter | Inverter rated power in kW, for the inverter load. DeyeCloud reports it; set it for other inverters. |
| `voltage_limit` | `253` | Grid guard: a phase above this voltage (V) is marked in the Installation section with a warning, and the section and "Today at a glance" show the day's highest voltage and the time spent above the limit. Above 253 V (230 V + 10 %) an inverter limits its power or switches off. `false` turns the check off. Needs the phase voltage sensors (`grid_voltage_l1`…; found automatically with DeyeCloud). |
| `phase_names` | `[L1, L2, L3]` | Your own names for the three phase tiles in the Installation section, e.g. `[Maison, Gîte, Studio]` when the three "phases" are separate meters. Also in the editor under Sensors → Installation readings. |
| `grid_off_states` | – | The states of `entities.grid_status` that mean the grid is down, e.g. `[Off-grid]`, when the card does not recognise them by itself. Without it: a binary sensor is "on" while connected (or "on" when the grid is lost, for a sensor named "Grid lost" / "Off-grid" or with device class `problem`); a text state is read by its words ("Off-grid", "Disconnected", "Pull-out", "Lost"…). With DeyeCloud the inverter's grid relay status is used automatically. While the grid is down the card shows "Grid down" in place of "Balanced". |
| `main_fuse` | – | Main fuse per phase in A, e.g. `25`: each phase tile shows its current and share of the fuse (from the phase's grid power and voltage), with a warning from 90 %. |
| `panels_average` | `all` | `per_string`: the average and the weakest panel for each string on its own, with a summary under each string (useful when the strings face different ways). `all`: over all panels. Also in the editor. |
| `panels_per_string` | – | Panels on each string, a number or a list (`[11, 7]`). Groups the optimizer tiles into strings in that order, and without optimizers shows one tile per string: the string's power and an estimate per panel (≈ power and today's energy), with a note. The editor shows one field per string the inverter reports, with its current voltage. |
| `panel_strings` | `1` (`2` above 8 panels) | Number of strings the panels are split into, in order. |
| `price_import` | – | Price per kWh bought from the grid, a number or a price sensor. Enables the savings. |
| `price_import_add` | – | With a market price sensor as `price_import` (spot, Nord Pool, ENTSO-E, RCE…): what the tariff adds per kWh (margin, distribution, taxes). The purchase price is (price + `price_import_add`) × `price_import_multiplier`. |
| `price_import_multiplier` | – | With a market price sensor as `price_import`: multiplies the price after the surcharge, e.g. `1.23` for VAT. In the editor both are under Prices and billing, beside the purchase price sensor. |
| `price_import_periods` | – | Purchase prices by period, for a tariff whose price depends on the hour, the day or the season: a list of `{ price, from, to, days, months }`, e.g. `{ price: 1.50, from: "16:00", to: "21:00", days: workdays, months: "10-3" }`. `days`: `all` (default), `workdays` or `weekend`; `months`: a range such as `"4-9"` (all year without it). The first period that fits a moment gives its price; outside every period `price_import` applies. A period may run past midnight, its months past the new year. Savings and costs are then worked out hour by hour. In the editor under Prices and billing → Purchase prices by period. |
| `holidays_as_weekend` | `false` | With `price_import_periods`: Poland's public holidays count as weekend days. |
| `price_export` | `0` | Price per kWh sold to the grid, a number or a price sensor (e.g. the hourly RCE price). |
| `energy_prices` | `true` | Without prices of its own (and without Energy Bill) the card takes the grid prices from Home Assistant's Energy dashboard: its fixed price, or the costs (compensation) Home Assistant counts divided by the energy, hour by hour. `false` turns that off. In the editor under Prices and billing. |
| `settlement` | – | `net_billing` or `net_metering`: how the energy sent to the grid is settled, see [below](#settlement-net-billing-or-net-metering). Also in the editor. |
| `billing_factor` | `1.23` | With `net_billing`: what the value of the energy sold is multiplied by for the deposit. |
| `billing_period` | – | Your billing period, as on the bills: `{ start: "2026-11-15", months: 2 }`, the first day of any period and how many months each runs (1 by default, up to 24). For a provider that reads the meter a fixed number of days before the end of the month, `from_month_end: true` starts every period as many days before the end of its month as `start` is (with `start: "2026-11-19"`, 11 days: the 20th in 31-day months, the 19th in 30-day months, the 17th or 18th in February). Adds a billing period tab (`billing`) to the summary, a Billing tab to the Consumers and a period tab to the gas and water pages; the arrows step back period by period. In the editor under Prices and billing. |
| `metering_ratio` | `0.8` / `0.7` | With `net_metering`: what a kWh sent back is worth in kWh bought. |
| `currency` | by language (`zł`, `€`) | Currency shown with the savings. |
| `co2_factor` | `0.5` | kg of CO₂ per kWh from the grid (Poland: about `0.7`). |

### Fonts

By default the card loads nothing from the internet: each theme uses the fonts already on your device (for example Segoe UI, Roboto or San Francisco, a condensed font for the sci-fi themes and a serif for Paper and Foundation). The themes were designed with their own fonts (Nunito, Space Grotesk, Fraunces, Antonio, Exo 2, Rajdhani, Cinzel, Orbitron…), which you can get in two ways:

- `load_fonts: true` loads them from Google Fonts. Your browser then connects to Google's servers, which see your IP address.
- `font_url` loads a stylesheet you host yourself. Download the fonts (for example with [google-webfonts-helper](https://gwfh.mranftl.com/fonts)), put them and a CSS file with their `@font-face` rules in `/config/www/fonts/`, and set `font_url: /local/fonts/solar-flow-card.css`. Keep the font family names (e.g. `"Nunito"`), the themes ask for them by name.

A font installed on your device is used too, with neither option.

### Sections

| Option | Default | Description |
|---|---|---|
| `show_energy` | `true` | Energy section: period tabs, chart, tiles and summary. |
| `show_chart` | `true` | Chart in the energy section. |
| `show_key_figures` | `true` | Schematic: today's self-sufficiency and self-consumption, the battery level and the PV surplus or deficit beside (or below) the drawing. `false` shows only the drawing. Also in the editor. |
| `house_image` | – | Schematic: a picture of your own house (or your whole plot) in place of the built-in home tile, e.g. `/local/house.webp` from Home Assistant's www folder, best with a transparent background and seen from above at an angle. The flow lines end at its edges. `house_image_night:` adds a night picture; without one the day picture is dimmed at night. Also in the editor under Appearance. |
| `show_forecast` | `true` | Battery forecast (needs `battery_capacity`). |
| `show_system` | `true` | Installation: phases, inverter load, battery temperature/voltage/current, generator (shown when the data exists). |
| `show_panels` | `true` | Optimizer / panel tiles (shown only when panel data exists). |
| `inverter_details` | – | Any sensors to show in the Inverter details, e.g. the temperature or status of an inverter that is not DeyeCloud. When the solar power is not from DeyeCloud, they replace DeyeCloud's inverter readings. See the [configuration guide](docs/configuration.md#installation-section-all-optional). |
| `virtual_storage` | – | Virtual storage with hourly net balancing, see [below](#virtual-storage-hourly-net-balancing). |
| `pv_forecast` | – | PV production forecast from Solcast, Forecast.Solar or similar sensors, see [below](#pv-production-forecast). |
| `sun` | – | The **Sun** section: today's path of the sun over your house, sunrise and sunset, the day's length and when the sun is on the front of the house, see [below](#sun). `true`, or `orientation:` / `irradiance:` as below. In the editor under PV forecast. |
| `sections` | all | Which parts the card shows and in what order, see [Choosing and ordering sections](#choosing-and-ordering-sections). |
| `collapsible` | `false` | `true`: tap a section's title to fold it into one line with its key value (also in the editor). The browser remembers what you folded. |
| `collapsed` | – | With `collapsible`: the sections that start folded, e.g. `[panels, system]`. |
| `custom_sections` | – | Sections of your own with any sensors, see [Custom sections](#custom-sections). |

#### Choosing and ordering sections

`sections:` lists what the card shows, in that order. Anything left out is hidden. Without it the card shows everything as before, and the `show_…` options keep working either way.

| Id | Section |
|---|---|
| `flow` | The theme's main view (the animated scene) |
| `today` | Diorama, Aurora and Schematic: the three "today" tiles under the flow |
| `sources` | Diorama, Aurora and Schematic: "Where today's home power comes from" |
| `production` | Diorama, Aurora and Schematic: "Where today's solar went": the share used in the home, stored in the battery and sent to the grid, with the self-consumption. Off unless listed (in the editor: tick it under Sections) |
| `inverter` | Inverter details (opened from the inverter in the main view) |
| `forecast` | Battery forecast |
| `pv_forecast` | PV production forecast |
| `sun` | Sun: the sun's path over the house (needs `sun:` or this id) |
| `prices` | Energy prices by the hour, half hour or quarter hour, from a price sensor |
| `virtual_storage` | Virtual storage |
| `system` | Installation |
| `consumers` | Consumers: where the home's power goes |
| `consumer_cost` | real | What each consumer cost, next to its energy: today, this week (from Monday) or in the billing period (`billing_period`), by the tabs above the list; hour by hour at that hour's price. By default the real cost: in each hour the share the home took from the grid at the purchase price, the rest (solar, battery) at what selling it would have earned. `tariff`: all at the purchase price. `false`: no cost. In the editor under Prices. |
| `consumer_tap` | `popup` | What a tap on a consumer does. `popup` (the default): a pop-up with its energy and cost today, over the last 7 or 30 days or in the billing period (`billing_period`), hour by hour or day by day as bars split into grid and own energy, against as long a stretch before, its share of the home's use and its standby power with what it costs a year; a hold opens the sensor. `more-info`: the sensor right away, as before. Also in the editor under Devices and consumers. |
| `consumers[].cycles` | `false` | A consumer that runs in programmes (a dishwasher, a washing machine): `cycles: true` counts its cycles in its pop-up: how many ran in the range, their average energy, cost and length, the last five, the one running, and a warning when a cycle used under half (or over 1.8 times) the usual energy, the median of the others, such as a dishwasher that did not heat. It runs while it draws more than `cycle_threshold` watts (5) and a pause shorter than `cycle_gap` minutes (20) does not end a cycle. From Home Assistant's 5-minute statistics (about the last 10 days), older cycles from the hourly ones, approximately. In the editor under Devices and consumers, for each consumer. |
| `energy` | Energy: period tabs, chart, tiles and summary |
| `insights` | Today at a glance |
| `comparison` | Comparison with yesterday, the week, the month and, where the statistics go back that far, the same days of this month a year ago |
| `panels` | Panels |
| `custom_1`, `custom_2`… | Your own sections from `custom_sections:`, see below |

```yaml
sections:
  - today
  - sources
  - virtual_storage
  - energy
collapsible: true
collapsed: [energy]
```

#### Custom sections

`custom_sections:` adds sections of your own, each with a title and any sensors shown as tiles: for example each phase's load and voltage, a heat pump or an EV charger. The first one is `custom_1` in `sections:` and `collapsed:`, the second `custom_2`, and so on. Without `sections:` they come after the card's own sections. In the editor: **Sections → Custom sections**.

```yaml
custom_sections:
  - title: Phases
    entities:
      - entity: sensor.load_l1_power
        name: L1 load
        max: 5000              # optional: a bar, here 0–5000 W
      - entity: sensor.load_l2_power
        name: L2 load
        max: 5000
      - sensor.grid_voltage_l1  # just the sensor: its own name and unit
  - title: Heat pump
    icon: mdi:heat-pump        # optional: an icon beside the title
    entities:
      - sensor.heat_pump_power
      - entity: sensor.buffer_temperature
        decimals: 1            # optional: digits after the decimal point
        unit: °C               # optional: instead of the sensor's unit
        icon: mdi:thermometer  # optional: an icon before the name
        tap_action:            # optional: what a tap does
          action: navigate     # more-info (default), navigate, url or none
          navigation_path: /lovelace/heating
        double_tap_action:     # optional: what a double tap does (none by default)
          action: more-info
        hold_action:           # optional: what a hold does (none by default)
          action: navigate
          navigation_path: "#heating"   # a Bubble Card pop-up
sections: [flow, custom_1, energy, system]
```

Power and energy are shown like everywhere in the card (W/kW, kWh). Other values are shown with their unit and as many decimals as the sensor reports (at most two), and text states as they are. A tap on a tile opens the sensor, unless its `tap_action` says otherwise. `double_tap_action` and `hold_action` work the same way and do nothing unless set. Each takes `more-info` (optionally with another `entity`), `navigate` to another view (`navigation_path: /lovelace/…`, or `"#…"` to open a Bubble Card pop-up), `url` to open a link (`url_path: https://…`) or `none`. The section's icon and each sensor's name, icon and three actions (tap, double tap, hold) can be set in the editor too.

**Several cards instead of one.** To place parts of the card separately on a dashboard, add the card several times, each with its own `sections:`. A card without `flow` shows its sections as one plain card (no box inside a box). The cards share the history and statistics they load, so Home Assistant is asked only once:

```yaml
type: custom:home-energy-hub
sections: [flow, today, sources]     # the scene with today's tiles
```

```yaml
type: custom:home-energy-hub
sections: [energy]                   # the chart and the energy totals
```

```yaml
type: custom:home-energy-hub
sections: [system, virtual_storage]  # the installation and the virtual storage
```

Listing `insights` or `comparison` shows them in the compact layout too. In the wide layout the energy section leads across the full width and the others follow in your order. Without `flow` the card uses the compact layout. LCARS and Gate keep their frame: there `flow` always shows, and Gate places the energy section itself.

### Period summary

| Option | Default | Description |
|---|---|---|
| `show_self_sufficiency` | `true` | Self-sufficiency: share of consumption not taken from the grid. (`show_autarky` from the beta versions still works.) |
| `show_self_use` | `true` | Self-consumption: share of PV production used on site. |
| `show_savings` | `true` | Savings (needs `price_import`). |
| `show_co2` | `true` | Avoided CO₂. |
| `show_yield` | `true` | Yield per kWp: energy produced per kW of installed panels (needs `pv_capacity`). |

#### Settlement: net-billing or net-metering

`settlement` says how the energy sent to the grid is paid for. Then you only enter the import price:

| `settlement` | The energy sent to the grid… |
|---|---|
| `net_billing` | is sold at the hourly RCE price, and its value goes to the prosumer deposit multiplied by 1.23 (`billing_factor`, set `1` to turn it off). Without `price_export` the card finds an RCE price sensor itself (e.g. from ProfitEMS or the PSE integration), and the Energy prices chart appears. |
| `net_metering` | is worth `metering_ratio` of a kWh bought: 0.8, or 0.7 above 10 kWp (worked out from `pv_capacity` unless you set it). |
| not set | uses `price_export` as given. |

```yaml
settlement: net_billing
price_import: 1.02                      # per kWh: energy and the per-kWh distribution charges
```

**With [Energy Bill](https://github.com/gratak/ha-energy-bill)**, which works out your bill from your tariff, the card finds its *Current buy price* and *Current sell price* sensors itself, as long as you haven't set `price_import`, `price_import_periods` or `price_export`. Costs and savings then follow your tariff zones (G11, G12, G13…) hour by hour. Energy Bill's sell price already includes the 1.23 deposit multiplier, so the card doesn't multiply it again. The Energy prices chart still takes the hours from an RCE sensor that lists them. In the editor (Prices and billing) and in the quick start, one button sets them for you.

**From the Energy dashboard**: without prices of its own and without Energy Bill, the card uses the prices set for the grid in Home Assistant's Energy dashboard, so its costs match the dashboard's. A fixed price is used as it is. With a cost (compensation) sensor each hour's price is that hour's cost divided by its energy. With a price sensor Home Assistant counts the costs itself and the card uses them the same way, so the price is exact also with prices by the quarter of an hour. An hour with almost no energy takes the price sensor's price, or else the nearest known one. With several meters, the first one with a price counts. `energy_prices: false` turns this off. The quick start offers these prices too.

The import price is what each kWh costs: energy plus the distribution charges billed per kWh. Monthly fixed fees don't change with what you use, so leave them out.

#### Prices that change by the hour

Either price can be a sensor instead of a number, e.g. the hourly RCE price under net-billing, or a dynamic tariff. The savings are then worked out **hour by hour**: each hour's energy at that hour's mean price, from the sensor's long-term statistics (it needs a `state_class`). The hour in progress uses the current price, and with virtual storage the energy left after each hour's balancing counts. Prices per kWh and per MWh are both read correctly.

```yaml
price_import: 1.12                      # fixed tariff, e.g. G11
price_export: sensor.ems_cena_rce       # hourly RCE price, PLN/kWh
```

With a price sensor the card also shows an **Energy prices** section (`prices` in `sections:`), as long as the sensor lists its prices in its attributes (the RCE sensors of ProfitEMS and PSE, Nord Pool, Tibber, OTE and similar do):
- today's prices, and tomorrow's once they are published, from green (cheap) to red (dear), in the sensor's own intervals: by the hour, the half hour or the quarter hour, found on their own, also mixed (e.g. quarter hours today and hours tomorrow);
- the interval now marked, negative prices below the line;
- the cheapest and the dearest of the coming intervals, and the cheapest hours in a row.

The chart uses the export price's sensor, else the import price's. With both prices set, the export price shows as bars and the import price (from its sensor or its periods) as a line over them, so you can see when buying and selling pay off.

**Quarter-hour prices** (#187): with a price sensor in 15- or 30-minute intervals, the savings, the cost of the energy bought and the value of the energy sold are worked out **every 5 minutes**, each at its own price, from Home Assistant's 5-minute statistics. Home Assistant keeps those for about ten days, so this applies to today, yesterday and the last week; longer periods are still worked out hour by hour. Without an import price, the summary shows the value of the energy sold instead of the savings.

### Sensors

| Option | Default | Description |
|---|---|---|
| `entities` | DeyeCloud, automatic | Sensors for other inverters, see below. |
| `panels` | DeyeCloud optimizers | Per-panel energy sensors, see below. |
| `batteries` | – | Several batteries (e.g. a hybrid inverter's BAT1 and BAT2), see below. |
| `inverters` | – | Several inverters (e.g. an on-grid and an off-grid one), see below. |
| `consumers` | Energy dashboard devices | Devices for the Consumers section, see below. `false` hides the section. |
| `invert_battery` | `false` | Your signed battery power is positive while charging. |
| `invert_grid` | `false` | Your signed grid power is positive while exporting. |
| `entities: <key>_history` | – | A recorded copy of a live power sensor for the charts, e.g. `grid_power_history`, when the live one is kept out of the recorder. See the [configuration guide](docs/configuration.md#separate-history-sensors). |
| `energy_sensors` | `daily` | `total`: your energy sensors are lifetime counters (they never reset, like most energy meters); today's energy comes from Home Assistant's hourly statistics, like the Energy dashboard. See the [configuration guide](docs/configuration.md). |

### Other inverters

Set the entities the card should use. Every key is optional; use either separate import/export (charge/discharge) sensors or one signed sensor. Without a consumption sensor (`load_power`, `load_energy`) the card calculates it: panels + grid import − grid export + battery discharge − battery charge.

```yaml
type: custom:home-energy-hub
entities:
  solar_power: sensor.pv_power                 # W
  load_power: sensor.house_power               # W
  battery_power: sensor.battery_power          # W, + discharging / − charging
  battery_soc: sensor.battery_soc              # %
  grid_power: sensor.grid_power                # W, + import / − export
  # or: grid_import_power / grid_export_power, battery_charge_power / battery_discharge_power
  solar_energy: sensor.pv_energy_today         # kWh today, state_class total_increasing
  load_energy: sensor.house_energy_today
  grid_import_energy: sensor.grid_import_today
  grid_export_energy: sensor.grid_export_today
  battery_charge_energy: sensor.battery_charge_today
  battery_discharge_energy: sensor.battery_discharge_today
  # Installation section, all optional:
  load_power_l1: sensor.load_l1                # W per phase, also _l2, _l3
  grid_power_l1: sensor.grid_l1                # W per phase, + import, also _l2, _l3
  grid_voltage_l1: sensor.voltage_l1           # V per phase, also _l2, _l3
  inverter_power: sensor.inverter_output_power # W
  inverter_rated_power: sensor.inverter_rated  # W (or the inverter_power_rating option)
  battery_temperature: sensor.battery_temp     # °C
  battery_voltage: sensor.battery_voltage      # V
  battery_current: sensor.battery_current      # A
  generator_power: sensor.generator_power      # W
  grid_status: binary_sensor.grid_connected    # grid connection, see grid_off_states
panels:                                        # optional, energy today per panel
  - sensor.panel_1_energy_today
  - entity: sensor.panel_2_energy_today
    power: sensor.panel_2_power
    name: South 2
```

### PV production forecast

With forecast sensors from an integration such as [Solcast](https://github.com/BJReplay/ha-solcast-solar) or Forecast.Solar, the card shows:
- what is still expected today at the solar reading ("≈ 3.8 kWh to go"; in Diorama under "Today from the roof");
- a **PV forecast** section with today and the next days as bars. Today's bar also shows what is already produced. With Solcast, a bracket on each bar marks the day's pessimistic–optimistic range (`estimate10`–`estimate90`); `range: false` hides it;
- a click on a day with an hourly forecast opens it **hour by hour**: each hour's expected energy, the peak hour marked, and for today what each hour produced, green above the forecast, red below it, in the solar colour when it is about as expected (±10%), with how much came so far against what was expected by now. A tap on an hour (or the mouse over it) shows its forecast, what it produced and the percentage under the chart; a hold opens the sensor; × closes the hours;
- the hourly forecast as a dashed line in the 24H chart, next to the actual production. It comes from Solcast's `detailedHourly` (or `detailedForecast`) attributes, or else from Home Assistant's own energy forecast (Forecast.Solar and the other integrations chosen in the Energy dashboard). `hourly: false` turns it off; a click on "Forecast" in the legend hides it.

```yaml
pv_forecast:
  today: sensor.solcast_pv_forecast_forecast_today
  remaining: sensor.solcast_pv_forecast_forecast_remaining_today   # optional
  hourly: true                                                      # optional: the forecast line in the 24H chart
  range: true                                                       # optional: the 10–90% brackets on the day bars
  days:                                                             # optional: tomorrow, then the days after
    - sensor.solcast_pv_forecast_forecast_tomorrow
    - sensor.solcast_pv_forecast_forecast_day_3
    - sensor.solcast_pv_forecast_forecast_day_4
```

With Forecast.Solar: `today: sensor.energy_production_today`, `remaining: sensor.energy_production_today_remaining`, `days: [sensor.energy_production_tomorrow]`. The sensors are read in kWh (Wh and MWh are converted). Without `remaining` the card shows today's forecast instead; the value is never calculated, so a missing sensor shows nothing rather than a guess.

### Sun

`sun: true` adds a **Sun** section: a compass with your house in the middle and today's path of the sun over it (solid where the sun has been, dashed where it is going, a dot for each hour), sunrise and sunset on the horizon with their direction, the sun now, its highest point, the day's length against yesterday and, with a PV forecast, the next hours' production. The place comes from Home Assistant's settings (Settings → System → General), the sun now from `sun.sun`; nothing else is needed.

```yaml
sun:
  orientation: 180                   # optional: the compass direction the front of the house faces (0 north, 90 east, 180 south, 270 west)
  irradiance: sensor.solar_radiation # optional: a sunlight sensor in W/m², e.g. from a weather station
```

With `orientation` the house is turned the way it stands, its front marked, and the section says when the sun is on the front today. `latitude:` and `longitude:` set another place. The section is also on with `sun` in `sections:`. In the editor under PV forecast.

### Gas and water

When the Energy dashboard counts **gas** or **water**, the card gets tabs at the top: **Electricity | Gas | Water**.

<img src="docs/utilities.png" alt="The gas page in Diorama and the water page in Aurora" width="560"> Electricity is the card as you know it; Gas and Water each have their own page, without the energy flow:
- **today's use** in large, against a usual day: "6% less than usual by this time" (the average of the last 7 days up to the same hour), what it has cost so far, and how much of a usual day it is;
- a **chart** of today's hours against the usual ones (dashed), or of the last 7 or 30 days, or of the billing period so far (with `billing_period` set), against a usual day;
- the period's **figures**: the total, its cost, the busiest hour or the average a day, the change against the days before, the meter's reading and the price.

Each theme draws it in its own way: an isometric gas boiler or water tank in Diorama and Schematic, a glowing ring in the dark themes, LCARS bars, and an editorial figure with a sparkline in Paper. On a wide card today sits on the left and the chart beside it.

The meters, their units (m³, litres, ft³, gallons or kWh for gas) and prices come from the Energy dashboard, with nothing to set up. The figures come from Home Assistant's statistics; the hour in progress from the meter itself. To use other meters, or without the Energy dashboard:

```yaml
gas:
  meter: sensor.gas_meter        # a total_increasing meter
  price: 3.62                    # per m³ (or per kWh for gas counted in kWh), or a price sensor
water:
  meter: sensor.water_meter
  price: 16.5                    # per m³
```

`utilities: false` hides both tabs; `gas: false` or `water: false` hides one. In the editor the chips at the top do the same, and each medium chosen has its own group with the meter and the price.

**Only gas and water, without electricity:** `electricity: false` (or the Electricity chip off in the editor, or only gas and water in the quick start) makes a card of the gas and water pages alone, with tabs between them when there are both. No energy sensors are needed.

### Virtual storage (hourly net balancing)

Some tariffs balance import and export within each hour: energy sent to the grid earlier in the hour pays for energy taken later in the same hour. `virtual_storage` shows that hour's balance as a virtual battery: the energy exported minus imported since the full hour (green while there is a surplus, red for a deficit), a bar with the time until it resets, and today's hours with a surplus and the energy balanced. The period summary gets an extra value, **self-sufficiency with hourly balancing**: the share of consumption not covered by the import left after each hour's balancing (for 24H, 3D, 7D and month).

```yaml
virtual_storage: true                 # calculated from the grid energy counters
```

```yaml
virtual_storage:
  entity: sensor.net_balance          # optional: a ready sensor, e.g. from ha-balance-neto
  negative: zero                      # show (default): a deficit in red; zero: clamp at 0 kWh
```

| Key | Default | Description |
|---|---|---|
| `entity` | – | A sensor with this hour's balance in kWh (positive = surplus), resetting every full hour, e.g. the net balance of [ha-balance-neto](https://github.com/miguelangellv/ha-balance-neto). Without it the card calculates the balance itself. |
| `negative` | `show` | `zero` shows a deficit as 0 kWh. |
| `count_as_own` | `false` | `true` counts the energy balanced within the hour as your own: self-sufficiency (the period summary, today's bar and the themes' "self-sufficiency today") then includes hourly balancing, and the separate "with hourly balancing" value is not shown. |

With virtual storage, the **savings** follow the hourly settlement: the import and export left after each hour's balancing are what the utility bills. In Diorama, "Where today's power came from" shows the balanced energy as its own segment (virtual storage), and the grid segment only the import left after balancing.

The card calculates the balance from the `grid_import_energy` and `grid_export_energy` sensors (daily or lifetime counters, with `state_class: total_increasing` or `total`): Home Assistant's 5-minute statistics since the full hour plus what the counters added since. Today's hours and the extra self-sufficiency value come from the hourly statistics, so they also need these two sensors when you use `entity`.

### Several batteries

Two or more batteries (on one inverter's two battery inputs, on two inverters, or AC-coupled) are listed under `batteries:`. The themes show them as one battery: the power is summed, the charge level is weighted by capacity (10 kWh at 80% and 5 kWh at 20% make 60%) and the forecast uses the total capacity. The Installation section shows each battery with its charge, power, voltage and temperature.

```yaml
type: custom:home-energy-hub
batteries:
  - name: LiFePO4 48 V
    soc: sensor.bat1_soc                       # %
    power: sensor.bat1_power                   # W or kW, + discharging / − charging
    capacity: 10                               # kWh
    voltage: sensor.bat1_voltage               # optional
    temperature: sensor.bat1_temperature       # optional
  - name: HV 200 V
    soc: sensor.bat2_soc
    power: sensor.bat2_power
    capacity: 13.5
    invert: true                               # this one is + while charging
```

`battery_capacity` defaults to the sum of the capacities; `invert_battery` flips all of them.

### Consumers

The **Consumers** section shows where the home's power goes: each device's power now as a bar against the home's consumption, its energy today, and **Other** for what the listed devices do not explain. The tabs above the list switch the energy and its cost to **this week** (from Monday) or, with `billing_period` set, the **billing period** so far.

- Without any configuration it lists the *individual devices* of Home Assistant's Energy dashboard (Settings → Dashboards → Energy), with their power sensors where those are set there.
- Or list the devices yourself, each with a power sensor, an energy counter, or both:

```yaml
consumers:
  - name: Heat pump
    power: sensor.heat_pump_power            # W or kW
    energy: sensor.heat_pump_energy          # kWh counter (lifetime or daily)
  - name: EV charger
    power: sensor.wallbox_power
```

Today's energy comes from the long-term statistics, so the energy sensors need `state_class: total_increasing`. `consumers: false` hides the section; `sections:` places it (`consumers`).

**A tap on a consumer** (also on Other) opens its pop-up: its power now and, for **Today · 7D · 30D · Billing**, its energy against as long a stretch before, what it cost, how much came from your own energy, its share of the home's use and its average a day, with the hours or days as bars split into grid and own energy. Below, its standby power and what that costs a year. A hold, or the ⓘ in the pop-up, opens the sensor's details; `consumer_tap: more-info` brings back the old tap.

**Cycles** of a dishwasher, a washing machine or a dryer: `cycles: true` on the consumer (a switch beside it in the editor) adds to its pop-up how many cycles ran, their average energy, cost and length, the last ones and the one running now, and a warning when a cycle used under half or over 1.8 times the usual energy, such as a dishwasher that did not heat:

```yaml
consumers:
  - name: Dishwasher
    power: sensor.dishwasher_power
    energy: sensor.dishwasher_energy
    cycles: true
    cycle_threshold: 5    # W: running above this (optional)
    cycle_gap: 20         # minutes: shorter pauses, such as drying, don't end a cycle (optional)
```

### Several inverters

Two or more inverters, of the same or different brands, are listed under `inverters:`. The card sums their solar power and solar energy itself, without helper sensors, and the Installation section shows each inverter with its power, load and today's production.

```yaml
type: custom:home-energy-hub
inverters:
  - name: Huawei (on-grid)
    solar_power: sensor.huawei_input_power     # W or kW: PV power of this inverter
    solar_energy: sensor.huawei_daily_yield    # kWh: today's (or lifetime, see energy_sensors) PV energy
    rated_power: 5.5                           # kW, optional: the load in %
  - name: Off-grid
    solar_power: sensor.offgrid_pv_power
    solar_energy: sensor.offgrid_pv_energy
    power: sensor.offgrid_output_power         # optional: the inverter's output, if not the PV power
    rated_power: 3
```

- `solar_power` and `solar_energy` under `entities:` take precedence over the sums; leave them out to use the sums.
- The total inverter load is the sum of all the inverters, unless `entities: inverter_power` is set. The rated power is the sum of their `rated_power` (or `inverter_power_rating`).
- With `energy_sensors: total` (lifetime counters), each inverter's today comes from the long-term statistics.
- The 24H chart, the history and the statistics use the sum of the inverters.

The 3D, 7D, month and all-time totals and bars come from the long-term statistics of the daily energy sensors, so those need `state_class: total_increasing`. Statistics are compiled hourly; today's part always uses the live sensor.

## Blueprints: use the solar surplus

Two ready-made Home Assistant automations come with the card. Import one with its button, then create an automation from it under *Settings → Automations & scenes → Blueprints*. They are independent of the card: they read your grid power sensor.

**Switch on with solar surplus** switches a device on (a heater, an air conditioner, a water heater, a plug…) while the panels export more than a set power, and off again when the home starts importing.
- Delays for switching on and off, and a minimum run time, keep a passing cloud from switching it on and off.
- Optionally only above a home battery charge level, and only within set hours.
- A device switched on by hand (in the app or a dashboard) is left on.

[![Import the blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fgratak%2Fsolar-flow-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fhome-energy-hub%2Fsurplus_switch.yaml)

**Charge the car with solar surplus** sets a wallbox's charging current to follow the surplus.
- Every minute the current goes up while the home exports and down while it imports, between a minimum (6 A) and a maximum.
- With a charging switch, charging starts when the surplus covers the minimum current for a few minutes, and stops when it has not for a while.
- Needs a number entity for the charging current; one or three phases.

[![Import the blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fgratak%2Fsolar-flow-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fhome-energy-hub%2Fsurplus_ev_charging.yaml)

Both take the grid power with either sign convention ("+ while importing" is the most common) and in W or kW.

## Upgrading to 2.0

2.0.0 renames the card's **type** from `custom:solar-flow-card` to `custom:home-energy-hub`.

- **Your existing cards keep working** without any change: the old type stays registered as an alias.
- **The editor switches the type for you:** open a card in the visual editor, change anything and save; its YAML then says `type: custom:home-energy-hub`.
- **New cards** from "Add card" use the new type.
- **What can break:**
  - **card-mod** or other CSS that targets the element by name: a card whose type was switched is a `home-energy-hub` element, no longer `solar-flow-card`. Update the selector (or keep the old type in that card's YAML).
  - Scripts, browser mods or other cards that look for the `solar-flow-card` element or the `solar-flow-card-editor` element by name, likewise.
- **Unchanged:** the repository, the file name `solar-flow-card.js`, its dashboard resource and the HACS entry, and all options.

## Roadmap

Planned. Ideas and votes are welcome in [issues](https://github.com/gratak/solar-flow-card/issues).

- **More utilities**: gas and water came in 2.4.0. Next: other utilities the Energy dashboard may track, such as district heating, and longer periods (month, year) for gas and water.

## Translations

The card speaks English, Polish, Dutch (thanks to @furian88), German (thanks to @AndiBo62), European Portuguese (thanks to @dresende; Home Assistant set to Brazilian Portuguese uses it too), French (thanks to @lboue), Spanish (thanks to @PedroFlores199) and Italian (thanks to @mvalerio71). Every language is one JSON file in [`translations/`](translations/); adding yours takes a copy of `en.json` and no programming. See [CONTRIBUTING.md](CONTRIBUTING.md#add-or-improve-a-translation).

## Development

The card is built from `src/*.js` and `translations/*.json` into `solar-flow-card.js` (after a merge into `main` a GitHub Action does this automatically):

```sh
node scripts/build.mjs
```

`demo/index.html` (also [online](https://gratak.github.io/solar-flow-card/demo/)) runs the card against a stand-in Home Assistant (`demo/mock-hass.js`) with DeyeCloud-style data; serve the repository root and open it to try themes, scenarios and languages. `node scripts/screenshots.mjs` (needs Playwright) renders the screenshots in `docs/`.

## Support

The card is free and stays free. If it is useful to you and you would like to say thanks, you can [buy me a coffee](https://buymeacoffee.com/gratak) ☕. Bug reports, ideas and translations help just as much.

<a href="https://buymeacoffee.com/gratak"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="48"></a>

## License

[GPL-3.0-or-later](LICENSE). You may use, share and change the card, also commercially, as long as what you distribute stays under the same license with its source code and keeps the copyright notices: nobody can turn it into a closed, paid product.

- Versions up to 1.8.0-beta.8 were released under the MIT License and stay available under it.
- The translations (`translations/*.json`) remain under the [MIT License](translations/LICENSE), the terms their translators contributed under.
- The data layer started from the Energy Flow card of [hass-deyecloud](https://github.com/heavenknows1978/hass-deyecloud) by Trần Công Tuấn Anh (MIT); its notice is kept in the source.
