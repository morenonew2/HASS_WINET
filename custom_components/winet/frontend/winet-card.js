/* WINET card - stile "pannello tecnico", nessuna dipendenza esterna.
 * Servita e registrata automaticamente dall'integrazione WINET.
 *
 *   type: custom:winet-card
 *   entity: climate.winet          # opzionale: senza, usa la prima stufa WINET
 *
 * Opzioni:
 *   name: Stufa sala               # titolo
 *   show_image: true               # miniatura della stufa nell'intestazione
 *   show_water: false              # nasconde la temperatura acqua
 *   confirm: false                 # niente conferma su accendi/spegni
 *   entities:                      # solo per forzare un'entita'
 *     status: sensor.xxx
 */
(() => {
  const IMG = "/winet_static/img/";
  const STEEL = "#7c8b99";
  const STATUS = {
    off: { img: "stove_off.png", color: STEEL, icon: "mdi:power-sleep", flame: false },
    on: { img: "stove_on.png", color: "#ff8a1f", icon: "mdi:fire", flame: true },
    flame_wait: { img: "stove_on.png", color: "#ffd000", icon: "mdi:timer-sand", flame: true },
    standby: { img: "stove_on.png", color: "#38b6ff", icon: "mdi:sleep", flame: false },
    final_cleaning: { img: "stove_final.png", color: "#1de9b6", icon: "mdi:broom", flame: false },
    brazier_cleaning: { img: "stove_final.png", color: "#1de9b6", icon: "mdi:broom", flame: false },
    alarm: { img: "stove_alarm.png", color: "#ff3d57", icon: "mdi:alert-octagon", flame: false },
    unmanaged: { img: "stove_unmanaged.png", color: STEEL, icon: "mdi:help-network-outline", flame: false },
    unknown: { img: "stove_unknown.png", color: STEEL, icon: "mdi:help-circle-outline", flame: false },
  };
  const TEXT = {
    it: { room: "Ambiente", target: "Set", power: "Potenza", flue: "Fumi", water: "Acqua", rpm: "Estrattore", on: "Accendi", off: "Spegni", confirm: "Procedo?", missing: "Nessuna stufa WINET trovata", sync: "Sync" },
    en: { room: "Room", target: "Set", power: "Power", flue: "Flue", water: "Water", rpm: "Extractor", on: "Turn on", off: "Turn off", confirm: "Proceed?", missing: "No WINET stove found", sync: "Sync" },
  };

  const NS = "http://www.w3.org/2000/svg";
  const CX = 110;
  const TICKS = 60;
  const R_IN = 74;
  const polar = (r, deg) => [CX + r * Math.cos((deg * Math.PI) / 180), CX + r * Math.sin((deg * Math.PI) / 180)];
  const angleOf = (i) => 135 + (270 * i) / (TICKS - 1);

  class WinetCard extends HTMLElement {
    static getStubConfig(hass) {
      const ents = hass.entities || {};
      const id = Object.keys(ents).find((e) => e.startsWith("climate.") && ents[e].platform === "winet");
      return { entity: id || "" };
    }

    setConfig(config) {
      this._config = config || {};
      this._map = null;
      this._built = false;
    }

    getCardSize() {
      return 7;
    }

    set hass(hass) {
      this._hass = hass;
      if (!this._config) return;
      if (!this._map) this._map = this._resolve();
      if (!this._built) this._build();
      this._update();
    }

    _t(key) {
      const lang = (this._hass.language || "en").slice(0, 2);
      return (TEXT[lang] || TEXT.en)[key];
    }

    _resolve() {
      const ents = this._hass.entities || {};
      const map = { ...(this._config.entities || {}) };
      let deviceId = this._config.entity && ents[this._config.entity] && ents[this._config.entity].device_id;
      if (!deviceId) {
        const climate = Object.keys(ents).find((e) => e.startsWith("climate.") && ents[e].platform === "winet");
        deviceId = climate && ents[climate].device_id;
      }
      if (!deviceId) return map;
      for (const [id, e] of Object.entries(ents)) {
        if (e.device_id === deviceId && e.platform === "winet" && e.translation_key && !map[e.translation_key]) {
          map[e.translation_key] = id;
        }
      }
      return map;
    }

    _st(role) {
      const id = this._map[role];
      return id ? this._hass.states[id] : undefined;
    }

    _num(stateObj) {
      if (!stateObj) return null;
      const n = parseFloat(stateObj.state);
      return Number.isFinite(n) ? n : null;
    }

    _build() {
      this._built = true;
      if (!this._root) this._root = this.attachShadow({ mode: "open" });
      this._root.innerHTML = `
        <style>
          :host { display: block; }
          ha-card {
            --accent: ${STEEL};
            --bg: #0a1016; --bg2: #101b24; --fg: #e4f0f7; --dim: #7e93a3; --line: rgba(255,255,255,.09);
            --mono: ui-monospace, "SF Mono", "Cascadia Mono", "Roboto Mono", Menlo, Consolas, monospace;
            position: relative; overflow: hidden; padding: 16px 16px 18px; color: var(--fg); font-family: var(--mono);
            border: 1px solid color-mix(in srgb, var(--accent) 35%, transparent);
            background:
              linear-gradient(var(--line) 1px, transparent 1px) 0 0 / 100% 22px,
              linear-gradient(90deg, var(--line) 1px, transparent 1px) 0 0 / 22px 100%,
              radial-gradient(120% 60% at 50% 0%, color-mix(in srgb, var(--accent) 20%, transparent), transparent 70%),
              linear-gradient(180deg, var(--bg2), var(--bg));
            background-blend-mode: normal;
            transition: border-color .5s;
          }
          ha-card::after { content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .5;
            background: repeating-linear-gradient(0deg, rgba(255,255,255,.03) 0 1px, transparent 1px 3px); }
          .cr { position: absolute; width: 14px; height: 14px; border: 0 solid var(--accent); opacity: .9; transition: border-color .5s; }
          .cr.tl { top: 6px; left: 6px; border-top-width: 2px; border-left-width: 2px; }
          .cr.tr { top: 6px; right: 6px; border-top-width: 2px; border-right-width: 2px; }
          .cr.bl { bottom: 6px; left: 6px; border-bottom-width: 2px; border-left-width: 2px; }
          .cr.br { bottom: 6px; right: 6px; border-bottom-width: 2px; border-right-width: 2px; }
          #main { position: relative; z-index: 1; }

          .head { display: flex; align-items: center; gap: 10px; padding: 0 6px; }
          .head img { width: 40px; height: 40px; object-fit: contain; filter: drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 50%, transparent)); }
          .title { flex: 1; min-width: 0; text-transform: uppercase; letter-spacing: 2px; font-size: .95em; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .title i { font-style: normal; color: var(--accent); margin-right: 6px; }
          .pill { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; text-transform: uppercase; letter-spacing: 1.5px; font-size: .78em; font-weight: 700; color: var(--accent);
                  padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); background: color-mix(in srgb, var(--accent) 12%, transparent);
                  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px); }
          .led { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 8px var(--accent), 0 0 2px var(--accent); }
          .pill.alarm .led { animation: blink .8s steps(2) infinite; }
          .pill.live .led { animation: pulse 1.8s ease-in-out infinite; }
          .pill ha-icon { --mdc-icon-size: 15px; }

          .dial { position: relative; width: min(268px, 86%); margin: 8px auto 0; aspect-ratio: 1; }
          .dial svg { width: 100%; height: 100%; display: block; overflow: visible; }
          .ring { fill: none; stroke: var(--accent); stroke-width: 1; opacity: .35; }
          .tick { stroke: rgba(255,255,255,.16); stroke-width: 2.2; stroke-linecap: round; transition: stroke .3s; }
          .tick.lit { stroke: var(--accent); }
          .live .tick.lit { filter: drop-shadow(0 0 3px var(--accent)); }
          .mark { fill: var(--accent); filter: drop-shadow(0 0 4px var(--accent)); transition: transform .6s ease; }
          .lim { fill: var(--dim); font-size: 9px; font-family: var(--mono); text-anchor: middle; }
          .center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; }
          .flame { --mdc-icon-size: 26px; color: var(--accent); opacity: .35; margin-bottom: 2px; transition: opacity .4s; }
          .live .flame { opacity: 1; animation: flicker 1.4s ease-in-out infinite; transform-origin: 50% 90%; filter: drop-shadow(0 0 6px var(--accent)); }
          .big { font-size: 3.1em; font-weight: 700; line-height: 1; letter-spacing: -1px; font-variant-numeric: tabular-nums; text-shadow: 0 0 16px color-mix(in srgb, var(--accent) 65%, transparent); }
          .big small { font-size: .38em; font-weight: 400; margin-left: 3px; color: var(--accent); text-shadow: none; letter-spacing: 0; }
          .cap { margin-top: 6px; color: var(--dim); font-size: .7em; text-transform: uppercase; letter-spacing: 3px; }

          .ctl { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: -6px; }
          .sq { all: unset; box-sizing: border-box; cursor: pointer; width: 46px; height: 40px; display: flex; align-items: center; justify-content: center; color: var(--accent);
                background: color-mix(in srgb, var(--accent) 12%, transparent); border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent);
                clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px); transition: background .2s, transform .1s; }
          .sq:hover { background: color-mix(in srgb, var(--accent) 26%, transparent); }
          .sq:active { transform: scale(.94); }
          .sq:disabled { opacity: .3; cursor: default; }
          .set { min-width: 7em; text-align: center; cursor: pointer; }
          .set span { display: block; color: var(--dim); font-size: .68em; letter-spacing: 3px; text-transform: uppercase; }
          .set b { font-size: 1.55em; font-variant-numeric: tabular-nums; }

          .sec { margin-top: 16px; padding: 0 4px; }
          .sec .row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 7px; color: var(--dim); font-size: .7em; letter-spacing: 3px; text-transform: uppercase; }
          .sec .row b { color: var(--fg); letter-spacing: 1px; font-size: 1.25em; }
          .segs { display: flex; gap: 5px; height: 22px; }
          .seg { all: unset; cursor: pointer; flex: 1; transform: skewX(-18deg); background: rgba(255,255,255,.06); border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent); transition: background .25s, box-shadow .25s; }
          .seg.on { background: var(--accent); border-color: var(--accent); box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 70%, transparent); }
          .seg:disabled { cursor: default; }

          .tele { display: grid; grid-template-columns: repeat(auto-fit, minmax(104px, 1fr)); gap: 8px; margin-top: 16px; }
          .tele:empty { display: none; }
          .cell { cursor: pointer; padding: 8px 10px; border: 1px solid var(--line); border-top: 2px solid var(--accent); background: rgba(255,255,255,.035); }
          .cell .l { display: flex; align-items: center; gap: 5px; color: var(--dim); font-size: .65em; letter-spacing: 2px; text-transform: uppercase; }
          .cell .l ha-icon { --mdc-icon-size: 14px; color: var(--accent); }
          .cell b { display: block; margin-top: 4px; font-size: 1.12em; white-space: nowrap; font-variant-numeric: tabular-nums; }

          .pwr { all: unset; box-sizing: border-box; cursor: pointer; display: block; width: 100%; margin-top: 18px; padding: 1.5px; background: var(--btn);
                 clip-path: polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px); transition: filter .2s, transform .1s; }
          .pwr:hover { filter: brightness(1.15); }
          .pwr:active { transform: scale(.99); }
          .pwr .in { display: flex; align-items: center; justify-content: center; gap: 10px; height: 46px; background: var(--bg); color: var(--btn); text-transform: uppercase; letter-spacing: 4px; font-weight: 700;
                     clip-path: polygon(13px 0, 100% 0, 100% calc(100% - 13px), calc(100% - 13px) 100%, 0 100%, 0 13px); }
          .pwr.fill .in { background: var(--btn); color: #1a0f05; }
          .pwr ha-icon { --mdc-icon-size: 20px; }
          .foot { margin-top: 12px; text-align: center; color: var(--dim); font-size: .62em; letter-spacing: 3px; text-transform: uppercase; }
          .msg { padding: 28px; text-align: center; color: var(--dim); text-transform: uppercase; letter-spacing: 2px; }

          @keyframes flicker { 0%,100% { transform: scale(1) rotate(-2deg); } 25% { transform: scale(1.12,1.22) rotate(2deg); } 50% { transform: scale(.95,1.05) rotate(-1deg); } 75% { transform: scale(1.08,1.16) rotate(3deg); } }
          @keyframes blink { 50% { opacity: .15; } }
          @keyframes pulse { 50% { opacity: .35; } }
          @media (prefers-reduced-motion: reduce) { .live .flame, .pill .led { animation: none !important; } }
        </style>
        <ha-card>
          <i class="cr tl"></i><i class="cr tr"></i><i class="cr bl"></i><i class="cr br"></i>
          <div class="msg" id="msg" hidden></div>
          <div id="main">
            <div class="head">
              <img id="thumb" alt="" hidden>
              <div class="title" id="title"></div>
              <div class="pill" id="pill"><span class="led"></span><ha-icon id="pillicon"></ha-icon><span id="pilltxt"></span></div>
            </div>
            <div class="dial" id="dial">
              <svg viewBox="0 0 220 220" aria-hidden="true">
                <path class="ring" id="ring"></path>
                <g id="ticks"></g>
                <polygon class="mark" id="mk" points="0,-7 6,5 -6,5" style="display:none"></polygon>
                <text class="lim" id="limlo" x="54" y="196"></text>
                <text class="lim" id="limhi" x="166" y="196"></text>
              </svg>
              <div class="center" id="center">
                <ha-icon class="flame" icon="mdi:fire"></ha-icon>
                <div class="big" id="air"></div>
                <div class="cap" id="airlbl"></div>
              </div>
            </div>
            <div class="ctl">
              <button class="sq" id="tm" aria-label="-"><ha-icon icon="mdi:minus"></ha-icon></button>
              <div class="set" id="tbox"><span id="tlbl"></span><b id="tval"></b></div>
              <button class="sq" id="tp" aria-label="+"><ha-icon icon="mdi:plus"></ha-icon></button>
            </div>
            <div class="sec" id="power">
              <div class="row"><span id="plbl"></span><b id="pval"></b></div>
              <div class="segs" id="segs"></div>
            </div>
            <div class="tele" id="tele"></div>
            <button class="pwr" id="pwr"><span class="in"><ha-icon icon="mdi:power"></ha-icon><span id="pwrtxt"></span></span></button>
            <div class="foot" id="foot"></div>
          </div>
        </ha-card>`;
      const $ = (id) => this._root.getElementById(id);
      this._el = {};
      ["msg", "main", "thumb", "title", "pill", "pillicon", "pilltxt", "dial", "ring", "ticks", "mk", "limlo", "limhi", "center", "air", "airlbl", "tm", "tp", "tbox", "tval", "tlbl", "power", "plbl", "pval", "segs", "tele", "pwr", "pwrtxt", "foot"].forEach((i) => (this._el[i] = $(i)));
      this._el.card = this._root.querySelector("ha-card");

      // tacche del quadrante
      this._ticks = [];
      for (let i = 0; i < TICKS; i++) {
        const a = angleOf(i);
        const long = i % 6 === 0;
        const [x1, y1] = polar(R_IN, a);
        const [x2, y2] = polar(long ? 91 : 85, a);
        const l = document.createElementNS(NS, "line");
        l.setAttribute("class", "tick");
        l.setAttribute("x1", x1); l.setAttribute("y1", y1); l.setAttribute("x2", x2); l.setAttribute("y2", y2);
        this._el.ticks.appendChild(l);
        this._ticks.push(l);
      }
      const [sx, sy] = polar(100, 135);
      const [ex, ey] = polar(100, 405);
      this._el.ring.setAttribute("d", `M ${sx} ${sy} A 100 100 0 1 1 ${ex} ${ey}`);

      this._el.tm.onclick = () => this._bump(-1);
      this._el.tp.onclick = () => this._bump(1);
      this._el.center.onclick = () => this._more("air_temp");
      this._el.tbox.onclick = () => this._more("air_setpoint");
      this._el.pill.onclick = () => this._more("status");
      this._el.pwr.onclick = () => this._toggle();
      this._segCount = 0;
    }

    _more(role) {
      const entityId = this._map[role];
      if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
    }

    _toggle() {
      const id = this._map.power_switch;
      if (!id) return;
      const on = this._hass.states[id]?.state === "on";
      if (this._config.confirm !== false && !window.confirm(`${this._t(on ? "off" : "on")}? ${this._t("confirm")}`)) return;
      this._hass.callService("switch", on ? "turn_off" : "turn_on", { entity_id: id });
    }

    // Anteprima immediata, invio ritardato: si puo' premere piu' volte + / - o toccare un segmento
    _queue(kind, value, send) {
      this._pending = this._pending || {};
      this._timers = this._timers || {};
      this._pending[kind] = value;
      this._update();
      clearTimeout(this._timers[kind]);
      this._timers[kind] = setTimeout(() => {
        send(value);
        setTimeout(() => { delete this._pending[kind]; this._update(); }, 4000);
      }, 600);
    }

    _bump(delta) {
      const clim = this._st("stove");
      if (!clim) return;
      const a = clim.attributes;
      const current = this._pending?.temp ?? a.temperature ?? a.min_temp ?? 20;
      const value = Math.min(a.max_temp ?? 40, Math.max(a.min_temp ?? 10, Number(current) + delta * (a.target_temp_step ?? 1)));
      this._queue("temp", value, (v) => this._hass.callService("climate", "set_temperature", { entity_id: this._map.stove, temperature: v }));
    }

    _setPower(value) {
      if (!this._map.power_level) return;
      this._queue("power", value, (v) => this._hass.callService("number", "set_value", { entity_id: this._map.power_level, value: v }));
    }

    _fmt(stateObj, unit) {
      if (!stateObj || ["unknown", "unavailable"].includes(stateObj.state)) return "—";
      if (this._hass.formatEntityState) return this._hass.formatEntityState(stateObj);
      return `${stateObj.state}${unit ? " " + unit : ""}`;
    }

    _update() {
      if (!this._el) return;
      const m = this._map || {};
      if (!m.stove && !m.status) {
        this._el.msg.hidden = false;
        this._el.main.hidden = true;
        this._el.msg.textContent = this._t("missing");
        return;
      }
      this._el.msg.hidden = true;
      this._el.main.hidden = false;

      const status = this._st("status");
      const code = status && STATUS[status.state] ? status.state : "unknown";
      const look = STATUS[code];
      this._el.card.style.setProperty("--accent", look.color);
      this._el.card.style.setProperty("--btn", look.flame || code === "alarm" ? look.color : "#ff8a1f");
      this._el.dial.classList.toggle("live", look.flame);
      this._el.pill.classList.toggle("live", look.flame);
      this._el.pill.classList.toggle("alarm", code === "alarm");
      this._el.pilltxt.textContent = this._fmt(status);
      this._el.pillicon.setAttribute("icon", look.icon);
      const name = this._config.name || this._st("stove")?.attributes.friendly_name || "WINET";
      this._el.title.innerHTML = "<i>&#9656;</i>";
      this._el.title.append(name);
      this._el.thumb.hidden = !this._config.show_image;
      if (this._config.show_image) this._el.thumb.src = IMG + look.img;

      // quadrante a tacche: ambiente (tacche accese), set (indicatore esterno)
      const clim = this._st("stove");
      const min = clim?.attributes.min_temp ?? 10;
      const max = clim?.attributes.max_temp ?? 40;
      const frac = (v) => Math.min(1, Math.max(0, (v - min) / (max - min)));
      const air = this._num(this._st("air_temp"));
      const target = this._pending?.temp ?? clim?.attributes.temperature ?? this._num(this._st("air_setpoint"));
      this._el.air.innerHTML = air == null ? "--" : `${air.toFixed(1)}<small>°C</small>`;
      this._el.airlbl.textContent = this._t("room");
      const lit = air == null ? -1 : Math.round(frac(air) * (TICKS - 1));
      this._ticks.forEach((t, i) => t.classList.toggle("lit", i <= lit));
      this._el.limlo.textContent = Math.round(min);
      this._el.limhi.textContent = Math.round(max);
      if (target == null) {
        this._el.mk.style.display = "none";
      } else {
        const a = 135 + 270 * frac(target);
        const [x, y] = polar(101, a);
        this._el.mk.style.display = "";
        this._el.mk.setAttribute("transform", `translate(${x} ${y}) rotate(${a - 90})`);
      }
      this._el.tlbl.textContent = this._t("target");
      this._el.tval.textContent = target == null ? "--" : `${Number(target).toFixed(1)}°C`;
      this._el.tm.disabled = this._el.tp.disabled = !clim;

      // potenza: segmenti LED cliccabili
      const pnum = this._st("power_level");
      const power = this._pending?.power ?? this._num(pnum) ?? this._num(this._st("power"));
      const maxP = Math.max(1, Math.round(pnum?.attributes.max ?? 4));
      this._el.plbl.textContent = this._t("power");
      this._el.pval.textContent = power == null ? "--" : `${String(power).padStart(2, "0")}/${String(maxP).padStart(2, "0")}`;
      if (this._segCount !== maxP) {
        this._segCount = maxP;
        this._el.segs.replaceChildren(
          ...Array.from({ length: maxP }, (_, i) => {
            const b = document.createElement("button");
            b.className = "seg";
            b.setAttribute("aria-label", String(i + 1));
            b.onclick = () => this._setPower(i + 1);
            return b;
          })
        );
      }
      [...this._el.segs.children].forEach((b, i) => {
        b.classList.toggle("on", power != null && i < power);
        b.disabled = !pnum;
      });
      this._el.power.hidden = !pnum && power == null;

      // telemetria (solo se disponibile)
      const cells = [];
      const add = (label, role, icon, unit) => {
        const s = this._st(role);
        if (s && !["unknown", "unavailable"].includes(s.state)) cells.push({ label, role, icon, text: this._fmt(s, unit) });
      };
      add(this._t("flue"), "flue_temp", "mdi:smoke", "°C");
      if (this._config.show_water !== false) add(this._t("water"), "water_temp", "mdi:water-thermometer", "°C");
      add(this._t("rpm"), "extractor_rpm", "mdi:fan", "rpm");
      this._el.tele.replaceChildren(
        ...cells.map((c) => {
          const d = document.createElement("div");
          d.className = "cell";
          const l = document.createElement("div");
          l.className = "l";
          const ic = document.createElement("ha-icon");
          ic.setAttribute("icon", c.icon);
          l.append(ic, c.label);
          const b = document.createElement("b");
          b.textContent = c.text;
          d.append(l, b);
          d.onclick = () => this._more(c.role);
          return d;
        })
      );

      const sw = this._st("power_switch");
      const isOn = sw?.state === "on";
      this._el.pwr.hidden = !sw;
      this._el.pwr.classList.toggle("fill", !isOn);
      this._el.pwrtxt.textContent = this._t(isOn ? "off" : "on");

      const upd = status?.last_updated ? new Date(status.last_updated) : null;
      this._el.foot.textContent = upd && !isNaN(upd) ? `${this._t("sync")} ${upd.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}` : "";
    }
  }

  if (!customElements.get("winet-card")) customElements.define("winet-card", WinetCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "winet-card",
    name: "WINET",
    description: "Pannello tecnico per stufe WINET / Stufasmart, senza dipendenze",
    preview: true,
  });
})();
