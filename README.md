# WINET for Home Assistant

🇬🇧 **English** · 🇮🇹 [Italiano](README.it.md)

[![Marketplace](https://img.shields.io/badge/Marketplace-HACS-41BDF5.svg?style=flat-square)](https://hacs.xyz)
[![Release](https://img.shields.io/github/v/release/morenonew2/HASS_WINET?style=flat-square)](https://github.com/morenonew2/HASS_WINET/releases)
[![Validate](https://img.shields.io/github/actions/workflow/status/morenonew2/HASS_WINET/validate.yml?style=flat-square&label=validate)](https://github.com/morenonew2/HASS_WINET/actions)

Integration for **WINET pellet stoves** ([Stufasmart](http://stufasmart.it/)): control power on/off, temperature and power level from Home Assistant, **locally** (the board's IP address) or through the **WINET cloud** (API key).

It includes a **dedicated card** with five styles (technical, classic, modern, vintage, cast iron), registered automatically by the integration: **no dependencies**, no resources to add by hand.

<p align="center">
  <img src="https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-locale.png" alt="WINET card, local connection" width="300">
  &nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-cloud.png" alt="WINET card, cloud connection" width="300">
</p>
<p align="center"><sub>Previews with sample data: local connection on the left, cloud on the right.</sub></p>

## Features

- **Two connection modes**: local (the board's HTTP API) or cloud (`ws.cloudwinet.it`).
- **Thermostat** (`climate`) with room temperature and target temperature (10–40 °C).
- **Switch** to turn the stove on and off.
- **Power level** adjustable, with the maximum level chosen in the options (1–9).
- **Sensors**: status, power, air temperature and, locally, water, flue gas and extractor speed.
- **`custom:winet-card`** included, with a different color for each state, a graduated dial, segmented power and telemetry.
- Set up from the UI; interface in **Italian** and **English**.

## Installation

The integration is in the Home Assistant **Marketplace** (called **HACS** before Home Assistant 2026.11): you do not need to add any custom repository.

- **Home Assistant 2026.11 or newer:** the Marketplace is built in. Open **Settings → Marketplace**, search for **WINET (Stufasmart)** and install it.
- **Older versions:** [HACS](https://hacs.xyz) must be installed. Search for **WINET (Stufasmart)** in HACS and press **Download**.

Or use the button:

[![Open the repository in the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=morenonew2&repository=HASS_WINET&category=integration)

Then **restart Home Assistant** if asked, go to **Settings → Devices & services → Add integration** and search for **WINET**.

## Configuration

When adding the integration, choose how the stove is connected.

| Mode | What you need | Notes |
|---|---|---|
| **Local** | The IP address of the WINET board | The stove must be reachable from Home Assistant. Reserve the IP in your router so it does not change. |
| **Cloud** | The API key of your stove in the WINET cloud ([where to find it](#where-to-find-the-cloud-api-key)) | Also works outside your home network. |

In the integration options (**Configure**) you can set the **maximum selectable power** (1–9). It depends on the model: many stoves go up to 4, others up to 9.

### Where to find the cloud API key

The API key is provided by the WINET cloud service, in the web application linked to your account.

1. Sign in at [www.cloudwinet.it](https://www.cloudwinet.it) with the same (free) account you use for the stove in the **WiNET+** app. If you do not have one, create it and add the module with its serial number or MAC address, printed on the module label.
2. On the **device list** page, click the **name of your stove**.
3. The page that opens shows the **API key** (a long string of letters and numbers). Copy it.
4. In Home Assistant: **Settings → Devices & services → Add integration → WINET → Cloud** and paste the key. The field is hidden, like a password.

The key gives access to the stove's controls: do not share or publish it. See also the [Stufasmart documentation on API services](https://stufasmart.it/documentazione-tecnica/servizi-api/) (in Italian).

## Entities

| Entity | Local | Cloud | Description |
|---|:---:|:---:|---|
| `climate` (device name) | ✅ | ✅ | Room and target temperature, power on/off |
| `switch` Power | ✅ | ✅ | On for *on*, *flame wait* and *stand-by* |
| `number` Power level | ✅ | ✅ | Power level, from 1 to the chosen maximum |
| `number` Water temperature | ✅ | – | Target water temperature (40–80 °C) |
| `sensor` Status | ✅ | ✅ | Stove status (see below) |
| `sensor` Set power | ✅ | ✅ | Current power level |
| `sensor` Air / target temperature | ✅ | ✅ | Room and target |
| `sensor` Water / target temperature | ✅ | – | Only stoves with a water circuit |
| `sensor` Flue gas temperature | ✅ | – | |
| `sensor` Flue extractor speed | ✅ | – | |
| `sensor` Status description | ✅ | – | Diagnostic text from the board |

Entity ids depend on the device name (for example `sensor.winet_cloud_stato`). Find them in **Settings → Devices & services → WINET**.

## States

![Stove states](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/stati.png)

The **Status** sensor uses the same values in both modes:

| State | Color | Local | Cloud |
|---|---|:---:|:---:|
| Off | grey | 0 | 0 |
| Flame wait | yellow | – | 1, 2 |
| On | orange | 1 | 3, 4 |
| Stand-by | light blue | – | 5 |
| Final cleaning | teal | 2 | 6 |
| Burn pot cleaning | teal | – | 7 |
| Alarm | red | 3 | 8, 9 |
| Not handled | grey | 4 | – |
| Unknown | grey | other | other |

The numbers are the codes returned by the board or the cloud.

## Card

The card is included and registers itself. Add it from the dashboard with **Add card → WINET**: the visual editor opens, where you choose the stove, the **style** and the options without writing YAML.

### Five styles

Choose from the visual editor, or with `style:` in YAML.

| `style: classico` | `style: tecnico` (default) |
|---|---|
| ![Classic style](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-classico.png) | ![Technical style](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-locale.png) |
| Follows the Home Assistant light/dark theme. Drawn pellet stove with an animated flame that changes with state and power | Dark HUD-style panel |

| `style: moderno` | `style: vintage` | `style: ghisa` |
|---|---|---|
| ![Modern style](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-moderno.png) | ![Vintage style](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-vintage.png) | ![Cast iron style](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-ghisa.png) |
| Minimal temperature ring. Follows the light/dark theme | Analog brass dial on wood, bulbs for the power level | Vintage cast-iron stove with an animated flame, warm-air pipes and gauges for air, flue gas, water and extractor, with thermostat, power selector and a vintage on/off switch |

On the drawn stoves (classic and cast iron) the flame goes out when the stove is off, is small during flame wait and stand-by, grows with the power level and turns into a red glow on alarm.

![Classic style states](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/stati-classico.png)

![Cast iron style states](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/stati-ghisa.png)

In YAML:

```yaml
type: custom:winet-card
style: classico
```

If you have more than one stove, say which one:

```yaml
type: custom:winet-card
style: classico
entity: climate.winet_cloud
name: Living room stove
```

| Option | Description |
|---|---|
| `entity` | The stove's `climate` entity. Optional: without it, the first WINET stove found is used |
| `style` | `tecnico` (default), `classico`, `moderno`, `vintage` or `ghisa` |
| `name` | Card title |
| `show_image` | `true` shows the stove thumbnail in the header (technical style only) |
| `show_water` | `false` hides the water temperature |
| `confirm` | `false` removes the confirmation on power on/off |

**How to use it**
- **− / +** change the target temperature. Several clicks in a row are sent as a single call to the stove.
- Tapping a **power segment** sets that level immediately.
- Tapping the temperature, the status or a telemetry tile opens the Home Assistant dialog with the **history graph**.
- **TURN ON / TURN OFF** asks for confirmation.

After installing or updating, press **CTRL-F5** in the browser to reload the card.

## Example: alarm notification

Create an automation (replace the entity and the notify service with yours):

```yaml
alias: Stove alarm
triggers:
  - trigger: state
    entity_id: sensor.winet_cloud_stato
    to: alarm
actions:
  - action: notify.mobile_app_phone
    data:
      title: WINET stove
      message: The stove is in alarm
```

## Troubleshooting

**"Cannot communicate with the stove"**
Local mode: open `http://<board-IP>/api/global` in the browser of a PC on the same network. If it does not answer, the board is off, disconnected from Wi-Fi or has changed address. Check the IP in your router.

**"Invalid API key"** (cloud)
Check the key and try again: it must be the one linked to your stove in the WINET cloud.

**The card does not show up or says "Custom element not found"**
1. Check in the Marketplace (or HACS) that WINET is installed and that Home Assistant has been restarted.
2. Check that the integration is added under **Devices & services**: the card registers only while the integration is active.
3. Open `https://<your-home-assistant>/winet_static/winet-card.js`: it must show JavaScript code. If it gives *404*, the integration did not start.
4. Press **CTRL-F5** on the dashboard.

**After an update the card is old**
Press CTRL-F5. If needed, clear the browser cache.

**Detailed logs**
To look for an error, in **Settings → System → Logs** filter for `winet`. For more detail add to `configuration.yaml`:

```yaml
logger:
  logs:
    custom_components.winet: debug
```

### The timer programmer turns on when I change the power

On some boards (for example Micronova I023) the power is read as 128 + level (129–133 for 1–5) while the timer programmer is off, and the integration shows it as 1 to 5. When the power is changed through the local API (`/api/power/N`, the only command documented by Stufasmart, values 1–5) the board may switch the timer programmer on (`UT04 = on`): this also happens with the official app if the plain value is written. The stove still changes its power. To turn the programmer off use the stove's panel (`UT04 = off`). The issue is in the board's behavior and should be reported to Stufasmart.

## From the old YAML package

Before version 1.0.3 the repository contained a YAML *package* with a Lovelace view to copy by hand. It is no longer maintained: with the integration you no longer need `rest`, `rest_command`, `input_*` or the package's automations. If you still use it, remove it before adding the integration. It remains available in the repository's commit history.

## Notes

Unofficial project, not affiliated with Stufasmart or WINET. Names and trademarks belong to their respective owners. The cloud connection uses the WINET cloud service's APIs, which may change without notice.

## Support my work

[![paypal](https://www.paypalobjects.com/en_US/i/btn/btn_donate_SM.gif)](https://paypal.me/mletardi)
