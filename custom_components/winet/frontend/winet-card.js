/* WINET card - tre stili ("tecnico", "classico", "moderno", "vintage"), nessuna dipendenza esterna.
 * Servita e registrata automaticamente dall'integrazione WINET.
 *
 *   type: custom:winet-card
 *   entity: climate.winet          # opzionale: senza, usa la prima stufa WINET
 *   style: tecnico                 # tecnico (default) | classico | moderno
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
    it: { room: "Ambiente", target: "Set", setpoint: "Impostata", power: "Potenza", flue: "Fumi", water: "Acqua", rpm: "Estrattore", on: "Accendi", off: "Spegni", confirm: "Procedo?", missing: "Nessuna stufa WINET trovata", sync: "Sync" },
    en: { room: "Room", target: "Set", setpoint: "Target", power: "Power", flue: "Flue", water: "Water", rpm: "Extractor", on: "Turn on", off: "Turn off", confirm: "Proceed?", missing: "No WINET stove found", sync: "Sync" },
  };

  const NS = "http://www.w3.org/2000/svg";
  const CX = 110;
  const TICKS = 60;
  const R_IN = 74;
  const polar = (r, deg) => [CX + r * Math.cos((deg * Math.PI) / 180), CX + r * Math.sin((deg * Math.PI) / 180)];
  const angleOf = (i) => 135 + (270 * i) / (TICKS - 1);

  class WinetTechCard extends HTMLElement {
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

  // =====================================================================
  //  Stile "classico": segue il tema di Home Assistant, stufa disegnata in SVG
  // =====================================================================
  const flamePath = (cx, base, w, h) =>
    `M${cx - w},${base} C${cx - w * 1.1},${base - h * 0.4} ${cx - w * 0.3},${base - h * 0.55} ${cx},${base - h} ` +
    `C${cx + w * 0.2},${base - h * 0.55} ${cx + w * 1.1},${base - h * 0.4} ${cx + w},${base} Q${cx},${base + 5} ${cx - w},${base}Z`;
  const tongue = (cls, cx, w, h, core) =>
    `<g class="tg ${cls}">` +
    `<path d="${flamePath(cx, 194, w, h)}" fill="url(#fo)"/>` +
    `<path d="${flamePath(cx, 194, w * 0.66, h * 0.74)}" fill="url(#fm)"/>` +
    (core ? `<path d="${flamePath(cx, 194, w * 0.32, h * 0.45)}" fill="url(#fc)"/>` : "") +
    `</g>`;

  const STOVE_SVG = `
    <svg viewBox="0 -34 240 304" role="img" aria-label="stufa a pellet">
      <defs>
        <linearGradient id="body" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4d545c"/><stop offset=".5" stop-color="#2d3237"/><stop offset="1" stop-color="#1d2125"/></linearGradient>
        <linearGradient id="cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#707880"/><stop offset="1" stop-color="#3a4046"/></linearGradient>
        <linearGradient id="frame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a626a"/><stop offset="1" stop-color="#2a2f34"/></linearGradient>
        <radialGradient id="fg" cx=".5" cy="1" r=".9"><stop offset="0" stop-color="#ffc062" stop-opacity=".95"/><stop offset=".45" stop-color="#ff6a00" stop-opacity=".5"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/></radialGradient>
        <radialGradient id="flr" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".6"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
        <linearGradient id="fo" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e03000"/><stop offset=".55" stop-color="#ff6d00"/><stop offset="1" stop-color="#ffb300" stop-opacity=".9"/></linearGradient>
        <linearGradient id="fm" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff8a00"/><stop offset="1" stop-color="#ffd54f"/></linearGradient>
        <linearGradient id="fc" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd54f"/><stop offset="1" stop-color="#fffbe8"/></linearGradient>
        <clipPath id="win"><rect x="74" y="88" width="92" height="112" rx="8"/></clipPath>
      </defs>

      <ellipse class="fglow" cx="120" cy="252" rx="118" ry="20" fill="url(#flr)"/>
      <ellipse cx="120" cy="257" rx="94" ry="8" fill="#000" opacity=".22"/>

      <g class="heat" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">
        <path class="h1" transform="translate(96 8)" d="M0,0 c6,-6 6,-12 0,-18 c-6,-6 -6,-12 0,-18"/>
        <path class="h2" transform="translate(120 8)" d="M0,0 c6,-6 6,-12 0,-18 c-6,-6 -6,-12 0,-18"/>
        <path class="h3" transform="translate(144 8)" d="M0,0 c6,-6 6,-12 0,-18 c-6,-6 -6,-12 0,-18"/>
      </g>

      <rect x="62" y="243" width="20" height="11" rx="3" fill="#1a1d20"/>
      <rect x="158" y="243" width="20" height="11" rx="3" fill="#1a1d20"/>
      <rect x="52" y="44" width="136" height="204" rx="16" fill="url(#body)"/>
      <rect x="56" y="52" width="5" height="190" rx="2.5" fill="#fff" opacity=".07"/>
      <rect x="46" y="34" width="148" height="18" rx="9" fill="url(#cap)"/>
      <rect x="80" y="16" width="80" height="20" rx="6" fill="#363c42"/>
      <rect x="82" y="17.5" width="76" height="4" rx="2" fill="#fff" opacity=".12"/>
      <rect x="108" y="23" width="24" height="5" rx="2.5" fill="#8a939b"/>

      <rect x="88" y="58" width="64" height="22" rx="6" fill="#0b1210" stroke="#26342d"/>
      <circle class="dled" cx="97" cy="69" r="2.6"/>
      <text class="dtxt" id="dtemp" x="126" y="74.2" text-anchor="middle">--</text>

      <rect x="66" y="82" width="108" height="126" rx="13" fill="url(#frame)" stroke="#1a1d20" stroke-width="1.5"/>
      <rect x="168" y="132" width="4" height="30" rx="2" fill="#aab3bb"/>
      <rect x="74" y="88" width="92" height="112" rx="8" fill="#0f0a08"/>

      <g clip-path="url(#win)">
        <rect class="chamber" x="74" y="88" width="92" height="112" fill="url(#fg)"/>
        <rect class="alarmglow" x="74" y="88" width="92" height="112" fill="#ff1744"/>
        <rect x="74" y="190" width="92" height="14" fill="#221610"/>
        <g class="embers">
          <circle cx="88" cy="191" r="2.4" fill="#ff7a1a"/><circle cx="104" cy="192.5" r="2" fill="#ffa040"/>
          <circle cx="119" cy="191" r="2.6" fill="#ff8a2a"/><circle cx="136" cy="192.5" r="2" fill="#ff7a1a"/>
          <circle cx="151" cy="191" r="2.4" fill="#ffa040"/>
        </g>
        <g class="fl">
          ${tongue("t4", 84, 10, 30, false)}
          ${tongue("t5", 156, 10, 34, false)}
          ${tongue("t2", 99, 15, 54, false)}
          ${tongue("t3", 141, 16, 60, false)}
          ${tongue("t1", 120, 24, 86, true)}
        </g>
        <g class="sparks" fill="#ffd27a">
          <circle class="sp1" cx="108" cy="170" r="1.4"/><circle class="sp2" cx="131" cy="168" r="1.2"/>
          <circle class="sp3" cx="120" cy="174" r="1.5"/><circle class="sp4" cx="96" cy="176" r="1"/>
        </g>
        <path d="M78,90 L112,90 L84,198 L78,198 Z" fill="#fff" opacity=".07"/>
        <path d="M118,90 L128,90 L100,198 L90,198 Z" fill="#fff" opacity=".04"/>
      </g>
      <rect x="74" y="88" width="92" height="112" rx="8" fill="none" stroke="#0a0807" stroke-width="2"/>

      <g fill="#14171a">
        <rect x="88" y="220" width="64" height="3" rx="1.5"/><rect x="88" y="227" width="64" height="3" rx="1.5"/><rect x="88" y="234" width="64" height="3" rx="1.5"/>
      </g>
    </svg>`;

  // intensita' visiva della fiamma per ogni stato
  const VIS = {
    on: { glow: 0.95, ember: 1, spark: 1, heat: 1 },
    flame_wait: { fs: 0.28, glow: 0.45, ember: 0.9, spark: 0, heat: 0 },
    standby: { fs: 0.1, glow: 0.2, ember: 0.7, spark: 0, heat: 0 },
    final_cleaning: { fs: 0.7, glow: 0.8, ember: 1, spark: 0.6, heat: 0.5 },
    brazier_cleaning: { fs: 0.7, glow: 0.8, ember: 1, spark: 0.6, heat: 0.5 },
    alarm: { fs: 0, glow: 0, ember: 0.25, spark: 0, heat: 0, alarm: 1 },
    off: { fs: 0, glow: 0, ember: 0, spark: 0, heat: 0 },
    unmanaged: { fs: 0, glow: 0, ember: 0, spark: 0, heat: 0 },
    unknown: { fs: 0, glow: 0, ember: 0, spark: 0, heat: 0 },
  };

  class WinetClassicCard extends WinetTechCard {
    _build() {
      this._built = true;
      if (!this._root) this._root = this.attachShadow({ mode: "open" });
      this._root.innerHTML = `
        <style>
          :host { display: block; }
          ha-card { --accent: #ff8a1f; padding: 16px 16px 18px; overflow: hidden; }
          .head { display: flex; align-items: center; gap: 10px; }
          .title { flex: 1; min-width: 0; font-size: 1.2em; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .chip { display: inline-flex; align-items: center; gap: 7px; padding: 4px 13px 4px 10px; border-radius: 999px; cursor: pointer; font-size: .85em; font-weight: 600;
                  color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
          .chip i { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
          .chip.alarm i { animation: blink .9s steps(2) infinite; }
          .hero { display: flex; align-items: center; gap: 4px; margin-top: 4px; }
          .stove { flex: 0 0 54%; max-width: 220px; --fs: 0; --glow: 0; --ember: 0; --spark: 0; --heat: 0; --alarm: 0; }
          .stove svg { width: 100%; display: block; overflow: visible; }
          .info { flex: 1; min-width: 0; text-align: center; }
          .lbl { color: var(--secondary-text-color); font-size: .8em; text-transform: uppercase; letter-spacing: 1.5px; }
          .room { font-size: 2.7em; font-weight: 300; line-height: 1.1; font-variant-numeric: tabular-nums; cursor: pointer; }
          .room small { font-size: .42em; color: var(--secondary-text-color); margin-left: 2px; }
          .set { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 4px; }
          .set b { min-width: 3.9em; font-size: 1.25em; font-variant-numeric: tabular-nums; cursor: pointer; }
          .rnd { all: unset; box-sizing: border-box; cursor: pointer; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
                 background: var(--secondary-background-color); color: var(--primary-text-color); transition: transform .1s, background .2s; }
          .rnd:hover { background: color-mix(in srgb, var(--accent) 22%, var(--secondary-background-color)); }
          .rnd:active { transform: scale(.92); }
          .rnd:disabled { opacity: .35; cursor: default; }
          .sec { margin-top: 14px; }
          .row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
          .row b { font-size: 1.05em; }
          .pills { display: flex; gap: 6px; }
          .pill { all: unset; box-sizing: border-box; cursor: pointer; flex: 1; height: 34px; border-radius: 17px; text-align: center; line-height: 31px; font-weight: 600;
                  border: 1.5px solid var(--divider-color); color: var(--secondary-text-color); transition: background .2s, color .2s, border-color .2s; }
          .pill.on { background: var(--accent); border-color: var(--accent); color: #fff; }
          .pill:disabled { cursor: default; }
          .tele { display: grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap: 8px; margin-top: 14px; }
          .tele:empty { display: none; }
          .cell { cursor: pointer; text-align: center; padding: 9px 6px; border-radius: 14px; background: var(--secondary-background-color); }
          .cell ha-icon { --mdc-icon-size: 20px; color: var(--accent); }
          .cell b { display: block; margin-top: 2px; font-size: 1.05em; white-space: nowrap; font-variant-numeric: tabular-nums; }
          .cell span { font-size: .75em; color: var(--secondary-text-color); }
          .pwr { all: unset; box-sizing: border-box; cursor: pointer; width: 100%; margin-top: 16px; height: 48px; border-radius: 24px; display: flex; align-items: center; justify-content: center; gap: 8px;
                 font-size: 1.05em; font-weight: 600; color: #fff; background: var(--btn); transition: filter .2s, transform .1s; }
          .pwr:hover { filter: brightness(1.08); }
          .pwr:active { transform: scale(.985); }
          .pwr.is-on { background: transparent; color: var(--accent); box-shadow: inset 0 0 0 2px var(--accent); }
          .msg { padding: 24px; text-align: center; color: var(--secondary-text-color); }

          /* stufa */
          .dtxt { font: 700 13px ui-monospace, "SF Mono", Menlo, Consolas, monospace; fill: var(--accent); }
          .dled { fill: var(--accent); }
          .fglow { opacity: var(--glow); transition: opacity .8s; }
          .chamber { opacity: var(--glow); transition: opacity .8s; transform-box: fill-box; transform-origin: 50% 100%; animation: breathe 2.4s ease-in-out infinite alternate; }
          .alarmglow { opacity: 0; }
          .stove.alarm .alarmglow { animation: alarmpulse 1s ease-in-out infinite alternate; }
          .embers { opacity: var(--ember); transition: opacity .8s; animation: embers 2.2s ease-in-out infinite alternate; }
          .fl { transform-origin: 120px 194px; transform: scale(var(--fs)); transition: transform .9s ease; }
          .tg { transform-box: fill-box; transform-origin: 50% 100%; transition: opacity .8s; }
          .t2, .t3 { opacity: var(--o23, 1); }
          .t4, .t5 { opacity: var(--o45, 1); }
          .t1 { animation: fa calc(1.5s * var(--spd, 1)) ease-in-out infinite alternate; }
          .t2 { animation: fb calc(1.15s * var(--spd, 1)) ease-in-out infinite alternate; }
          .t3 { animation: fc calc(1.3s * var(--spd, 1)) ease-in-out infinite alternate .2s; }
          .t4 { animation: fb calc(.95s * var(--spd, 1)) ease-in-out infinite alternate .35s; }
          .t5 { animation: fa calc(1.1s * var(--spd, 1)) ease-in-out infinite alternate .1s; }
          .sparks { opacity: var(--spark); }
          .sparks circle { animation: spark calc(2.4s * var(--spd, 1)) ease-out infinite; opacity: 0; }
          .sp2 { animation-delay: .7s !important; } .sp3 { animation-delay: 1.3s !important; } .sp4 { animation-delay: 1.8s !important; }
          .heat { opacity: calc(var(--heat) * .4); transition: opacity .8s; }
          .heat path { animation: heat 2.6s ease-in-out infinite; }
          .h2 { animation-delay: .8s !important; } .h3 { animation-delay: 1.6s !important; }

          @keyframes fa { 0% { transform: scale(1, .93) skewX(-3deg); } 50% { transform: scale(.96, 1.05) skewX(2deg); } 100% { transform: scale(1.04, .97) skewX(4deg); } }
          @keyframes fb { 0% { transform: scale(1.03, .9) skewX(3deg); } 100% { transform: scale(.94, 1.08) skewX(-4deg); } }
          @keyframes fc { 0% { transform: scale(.97, 1.04) skewX(-2deg); } 100% { transform: scale(1.05, .92) skewX(3deg); } }
          @keyframes breathe { from { transform: scale(1); } to { transform: scale(1.07, 1.04); } }
          @keyframes embers { from { filter: brightness(.85); } to { filter: brightness(1.25); } }
          @keyframes alarmpulse { from { opacity: .05; } to { opacity: .6; } }
          @keyframes spark { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: 1; } 100% { transform: translate(6px, -78px); opacity: 0; } }
          @keyframes heat { 0% { transform: translate(var(--x, 0), 0); opacity: 0; } 30% { opacity: 1; } 100% { transform: translate(var(--x, 0), -14px); opacity: 0; } }
          @keyframes blink { 50% { opacity: .15; } }
          @media (prefers-reduced-motion: reduce) { .stove * { animation: none !important; } }
        </style>
        <ha-card>
          <div class="msg" id="msg" hidden></div>
          <div id="main">
            <div class="head">
              <div class="title" id="title"></div>
              <div class="chip" id="chip"><i></i><span id="chiptxt"></span></div>
            </div>
            <div class="hero">
              <div class="stove" id="stove">${STOVE_SVG}</div>
              <div class="info">
                <div class="lbl" id="airlbl"></div>
                <div class="room" id="air"></div>
                <div class="lbl" id="tlbl" style="margin-top:14px"></div>
                <div class="set">
                  <button class="rnd" id="tm" aria-label="-"><ha-icon icon="mdi:minus"></ha-icon></button>
                  <b id="tval"></b>
                  <button class="rnd" id="tp" aria-label="+"><ha-icon icon="mdi:plus"></ha-icon></button>
                </div>
              </div>
            </div>
            <div class="sec" id="power">
              <div class="row"><span class="lbl" id="plbl"></span><b id="pval"></b></div>
              <div class="pills" id="pills"></div>
            </div>
            <div class="tele" id="tele"></div>
            <button class="pwr" id="pwr"><ha-icon icon="mdi:power"></ha-icon><span id="pwrtxt"></span></button>
          </div>
        </ha-card>`;
      const $ = (id) => this._root.getElementById(id);
      this._el = {};
      ["msg", "main", "title", "chip", "chiptxt", "stove", "dtemp", "airlbl", "air", "tlbl", "tm", "tval", "tp", "power", "plbl", "pval", "pills", "tele", "pwr", "pwrtxt"].forEach((i) => (this._el[i] = $(i)));
      this._el.card = this._root.querySelector("ha-card");
      this._el.heatPaths = [...this._root.querySelectorAll(".heat path")];
      this._el.heatPaths.forEach((p, i) => p.style.setProperty("--x", `${[96, 120, 144][i]}px`));
      this._el.tm.onclick = () => this._bump(-1);
      this._el.tp.onclick = () => this._bump(1);
      this._el.air.onclick = () => this._more("air_temp");
      this._el.tval.onclick = () => this._more("air_setpoint");
      this._el.chip.onclick = () => this._more("status");
      this._el.pwr.onclick = () => this._toggle();
      this._pillCount = 0;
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
      this._el.card.style.setProperty("--btn", "#ff8a1f");
      this._el.title.textContent = this._config.name || this._st("stove")?.attributes.friendly_name || "WINET";
      this._el.chiptxt.textContent = this._fmt(status);
      this._el.chip.classList.toggle("alarm", code === "alarm");
      this._el.chip.style.color = look.color;
      this._el.chip.style.background = `color-mix(in srgb, ${look.color} 14%, transparent)`;
      this._el.chip.firstChild.style.background = look.color;

      // stufa: intensita' della fiamma in base a stato e potenza
      const pnum = this._st("power_level");
      const power = this._pending?.power ?? this._num(pnum) ?? this._num(this._st("power"));
      const maxP = Math.max(1, Math.round(pnum?.attributes.max ?? 4));
      const vis = VIS[code] || VIS.unknown;
      let fs = vis.fs;
      const lv = power == null ? 0.6 : maxP > 1 ? (Math.min(Math.max(power, 1), maxP) - 1) / (maxP - 1) : 1; // 0 = minima, 1 = massima
      if (fs === undefined) fs = 0.4 + 0.75 * lv;
      const st = this._el.stove.style;
      st.setProperty("--fs", fs);
      st.setProperty("--spd", (1.5 - 0.7 * lv).toFixed(2)); // piu' potenza = fiamma piu' agitata
      st.setProperty("--o23", lv > 0.15 || vis.fs !== undefined ? 1 : 0);
      st.setProperty("--o45", lv > 0.5 || vis.fs !== undefined ? 1 : 0);
      st.setProperty("--glow", vis.glow);
      st.setProperty("--ember", vis.ember);
      st.setProperty("--spark", vis.spark);
      st.setProperty("--heat", vis.heat);
      this._el.stove.classList.toggle("alarm", !!vis.alarm);
      const air = this._num(this._st("air_temp"));
      this._el.dtemp.textContent = air == null ? "--" : `${air.toFixed(1)}°`;

      this._el.airlbl.textContent = this._t("room");
      this._el.air.innerHTML = air == null ? "--" : `${air.toFixed(1)}<small>°C</small>`;
      const clim = this._st("stove");
      const target = this._pending?.temp ?? clim?.attributes.temperature ?? this._num(this._st("air_setpoint"));
      this._el.tlbl.textContent = this._t("setpoint");
      this._el.tval.textContent = target == null ? "--" : `${Number(target).toFixed(1)} °C`;
      this._el.tm.disabled = this._el.tp.disabled = !clim;

      this._el.plbl.textContent = this._t("power");
      this._el.pval.textContent = power == null ? "--" : `${power} / ${maxP}`;
      if (this._pillCount !== maxP) {
        this._pillCount = maxP;
        this._el.pills.replaceChildren(
          ...Array.from({ length: maxP }, (_, i) => {
            const b = document.createElement("button");
            b.className = "pill";
            b.textContent = String(i + 1);
            b.onclick = () => this._setPower(i + 1);
            return b;
          })
        );
      }
      [...this._el.pills.children].forEach((b, i) => {
        b.classList.toggle("on", power != null && i < power);
        b.disabled = !pnum;
      });
      this._el.power.hidden = !pnum && power == null;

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
          const ic = document.createElement("ha-icon");
          ic.setAttribute("icon", c.icon);
          const b = document.createElement("b");
          b.textContent = c.text;
          const l = document.createElement("span");
          l.textContent = c.label;
          d.append(ic, b, l);
          d.onclick = () => this._more(c.role);
          return d;
        })
      );

      const sw = this._st("power_switch");
      const isOn = sw?.state === "on";
      this._el.pwr.hidden = !sw;
      this._el.pwr.classList.toggle("is-on", isOn);
      this._el.pwrtxt.textContent = this._t(isOn ? "off" : "on");
    }
  }

  // =====================================================================
  //  Stile "moderno": anello della temperatura, minimale, segue il tema
  // =====================================================================
  const RING_R = 84;
  const RING_C = 2 * Math.PI * RING_R;
  const RING_ARC = RING_C * 0.75; // 270 gradi

  class WinetModernCard extends WinetTechCard {
    getCardSize() {
      return 6;
    }

    _build() {
      this._built = true;
      if (!this._root) this._root = this.attachShadow({ mode: "open" });
      this._root.innerHTML = `
        <style>
          :host { display: block; }
          ha-card { --accent: ${STEEL}; padding: 16px 16px 18px; overflow: hidden; position: relative; }
          .head { display: flex; align-items: center; gap: 10px; }
          .title { flex: 1; min-width: 0; font-size: 1.1em; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .chip { display: inline-flex; align-items: center; gap: 7px; cursor: pointer; font-size: .82em; font-weight: 500; padding: 4px 11px; border-radius: 999px;
                  color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
          .chip i { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
          .chip.live i { animation: dot 1.6s ease-in-out infinite; }
          @keyframes dot { 50% { opacity: .3; } }
          .gauge { position: relative; width: 236px; max-width: 100%; margin: 6px auto 0; aspect-ratio: 1; }
          .gauge::before { content: ""; position: absolute; inset: 14%; border-radius: 50%; pointer-events: none; opacity: var(--halo, 0);
                           background: radial-gradient(circle, color-mix(in srgb, var(--accent) 30%, transparent), transparent 70%); transition: opacity .6s; }
          .gauge.live::before { animation: breathe 3.2s ease-in-out infinite; }
          @keyframes breathe { 50% { transform: scale(1.08); opacity: calc(var(--halo, 0) * .6); } }
          svg { position: relative; width: 100%; height: 100%; display: block; }
          .track { stroke: var(--divider-color, rgba(128,128,128,.25)); }
          .prog { stroke: var(--accent); transition: stroke-dasharray .8s ease, stroke .5s; }
          .mark { fill: var(--primary-text-color); stroke: var(--card-background-color, #fff); stroke-width: 3; transition: transform .6s ease; transform-origin: 110px 110px; }
          .mid { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding-bottom: 10px; }
          .mid .lbl { font-size: .78em; letter-spacing: .08em; text-transform: uppercase; color: var(--secondary-text-color); }
          .mid .big { font-size: 3.1em; font-weight: 300; line-height: 1.05; cursor: pointer; font-variant-numeric: tabular-nums; }
          .mid .big small { font-size: .42em; font-weight: 400; color: var(--secondary-text-color); margin-left: 2px; }
          .mid ha-icon { --mdc-icon-size: 22px; color: var(--accent); margin-top: 4px; transition: color .5s; }
          .setrow { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: -22px; position: relative; }
          .setrow .v { min-width: 92px; text-align: center; cursor: pointer; }
          .setrow .v span { display: block; font-size: .72em; letter-spacing: .08em; text-transform: uppercase; color: var(--secondary-text-color); }
          .setrow .v b { font-size: 1.25em; font-weight: 500; font-variant-numeric: tabular-nums; }
          .rnd { width: 40px; height: 40px; border-radius: 50%; border: 0; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
                 color: var(--primary-text-color); background: var(--secondary-background-color, rgba(128,128,128,.15)); }
          .rnd:active { transform: scale(.94); }
          .rnd:disabled { opacity: .35; cursor: default; }
          .sec { margin-top: 18px; }
          .row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 7px; font-size: .82em; color: var(--secondary-text-color); letter-spacing: .06em; text-transform: uppercase; }
          .row b { color: var(--primary-text-color); font-size: 1.2em; letter-spacing: 0; }
          .segs { display: flex; gap: 5px; }
          .seg { flex: 1; height: 26px; border: 0; padding: 0; border-radius: 8px; cursor: pointer; background: var(--secondary-background-color, rgba(128,128,128,.15)); transition: background .25s, transform .1s; }
          .seg.on { background: var(--accent); }
          .seg:active { transform: scaleY(.9); }
          .seg:disabled { cursor: default; }
          .tele { display: flex; gap: 8px; margin-top: 16px; }
          .cell { flex: 1; min-width: 0; text-align: center; padding: 9px 4px 8px; border-radius: 12px; cursor: pointer; background: var(--secondary-background-color, rgba(128,128,128,.12)); }
          .cell ha-icon { --mdc-icon-size: 20px; color: var(--accent); }
          .cell b { display: block; font-size: .95em; font-weight: 500; margin-top: 2px; white-space: nowrap; }
          .cell span { display: block; font-size: .68em; letter-spacing: .06em; text-transform: uppercase; color: var(--secondary-text-color); }
          .pwr { margin-top: 16px; width: 100%; height: 46px; border-radius: 14px; border: 0; cursor: pointer; font: inherit; font-weight: 500; letter-spacing: .04em;
                 display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--primary-text-color); background: var(--secondary-background-color, rgba(128,128,128,.15)); }
          .pwr.fill { color: #fff; background: #ff8a1f; }
          .pwr:active { transform: scale(.985); }
          .msg { padding: 24px 8px; text-align: center; color: var(--secondary-text-color); }
          @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
        </style>
        <ha-card>
          <div class="msg" id="msg" hidden></div>
          <div id="main">
            <div class="head">
              <div class="title" id="title"></div>
              <div class="chip" id="chip"><i></i><span id="chiptxt"></span></div>
            </div>
            <div class="gauge" id="gauge">
              <svg viewBox="0 0 220 220" aria-hidden="true">
                <g transform="rotate(135 110 110)">
                  <circle class="track" cx="110" cy="110" r="${RING_R}" fill="none" stroke-width="14" stroke-linecap="round" stroke-dasharray="${RING_ARC} ${RING_C}"/>
                  <circle class="prog" id="prog" cx="110" cy="110" r="${RING_R}" fill="none" stroke-width="14" stroke-linecap="round" stroke-dasharray="0 ${RING_C}"/>
                  <g class="mark" id="mark"><circle cx="${110 + RING_R}" cy="110" r="7"/></g>
                </g>
              </svg>
              <div class="mid">
                <div class="lbl" id="airlbl"></div>
                <div class="big" id="air"></div>
                <ha-icon id="ico" icon="mdi:fire"></ha-icon>
              </div>
            </div>
            <div class="setrow">
              <button class="rnd" id="tm" aria-label="-"><ha-icon icon="mdi:minus"></ha-icon></button>
              <div class="v" id="tbox"><span id="tlbl"></span><b id="tval"></b></div>
              <button class="rnd" id="tp" aria-label="+"><ha-icon icon="mdi:plus"></ha-icon></button>
            </div>
            <div class="sec" id="power">
              <div class="row"><span id="plbl"></span><b id="pval"></b></div>
              <div class="segs" id="segs"></div>
            </div>
            <div class="tele" id="tele"></div>
            <button class="pwr" id="pwr"><ha-icon icon="mdi:power"></ha-icon><span id="pwrtxt"></span></button>
          </div>
        </ha-card>`;
      const $ = (id) => this._root.getElementById(id);
      this._el = {};
      ["msg", "main", "title", "chip", "chiptxt", "gauge", "prog", "mark", "airlbl", "air", "ico", "tm", "tp", "tbox", "tlbl", "tval", "power", "plbl", "pval", "segs", "tele", "pwr", "pwrtxt"].forEach((i) => (this._el[i] = $(i)));
      this._el.card = this._root.querySelector("ha-card");
      this._el.tm.onclick = () => this._bump(-1);
      this._el.tp.onclick = () => this._bump(1);
      this._el.air.onclick = () => this._more("air_temp");
      this._el.tbox.onclick = () => this._more("air_setpoint");
      this._el.chip.onclick = () => this._more("status");
      this._el.pwr.onclick = () => this._toggle();
      this._segCount = 0;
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
      const live = look.flame || code === "final_cleaning" || code === "brazier_cleaning";
      this._el.card.style.setProperty("--accent", look.color);
      this._el.title.textContent = this._config.name || this._st("stove")?.attributes.friendly_name || "WINET";
      this._el.chiptxt.textContent = this._fmt(status);
      this._el.chip.classList.toggle("live", live);
      this._el.gauge.classList.toggle("live", live);
      this._el.gauge.style.setProperty("--halo", live ? 1 : code === "alarm" ? 0.7 : 0);
      this._el.ico.setAttribute("icon", look.icon);

      const clim = this._st("stove");
      const lo = Number(clim?.attributes.min_temp ?? 10);
      const hi = Number(clim?.attributes.max_temp ?? 30);
      const span = Math.max(1, hi - lo);
      const air = this._num(this._st("air_temp"));
      const target = this._pending?.temp ?? clim?.attributes.temperature ?? this._num(this._st("air_setpoint"));
      const frac = (v) => (v == null ? 0 : Math.min(1, Math.max(0, (Number(v) - lo) / span)));
      this._el.airlbl.textContent = this._t("room");
      this._el.air.innerHTML = air == null ? "--" : `${air.toFixed(1)}<small>°C</small>`;
      this._el.prog.setAttribute("stroke-dasharray", `${(RING_ARC * frac(air)).toFixed(1)} ${RING_C.toFixed(1)}`);
      this._el.mark.style.transform = `rotate(${(270 * frac(target)).toFixed(1)}deg)`;
      this._el.mark.style.visibility = target == null ? "hidden" : "visible";
      this._el.tlbl.textContent = this._t("setpoint");
      this._el.tval.textContent = target == null ? "--" : `${Number(target).toFixed(1)} °C`;
      this._el.tm.disabled = this._el.tp.disabled = !clim;

      const pnum = this._st("power_level");
      const power = this._pending?.power ?? this._num(pnum) ?? this._num(this._st("power"));
      const maxP = Math.max(1, Math.round(pnum?.attributes.max ?? 4));
      this._el.plbl.textContent = this._t("power");
      this._el.pval.textContent = power == null ? "--" : `${power} / ${maxP}`;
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
          const ic = document.createElement("ha-icon");
          ic.setAttribute("icon", c.icon);
          const b = document.createElement("b");
          b.textContent = c.text;
          const l = document.createElement("span");
          l.textContent = c.label;
          d.append(ic, b, l);
          d.onclick = () => this._more(c.role);
          return d;
        })
      );
      this._el.tele.hidden = !cells.length;

      const sw = this._st("power_switch");
      const isOn = sw?.state === "on";
      this._el.pwr.hidden = !sw;
      this._el.pwr.classList.toggle("fill", !isOn);
      this._el.pwrtxt.textContent = this._t(isOn ? "off" : "on");
    }
  }

  // =====================================================================
  //  Stile "vintage": quadrante analogico in ottone, carta crema, lampade
  // =====================================================================
  const VT_LO = 10;
  const VT_HI = 30;
  const vtAngle = (v, lo, hi) => -135 + (270 * Math.min(1, Math.max(0, (v - lo) / Math.max(1, hi - lo))));
  const VT_LAMP = { off: "#6b5a3e", on: "#ffb02e", flame_wait: "#ffe066", standby: "#7ec8ff", final_cleaning: "#6df0c8", brazier_cleaning: "#6df0c8", alarm: "#ff4a3d", unmanaged: "#6b5a3e", unknown: "#6b5a3e" };

  const vtDial = () => {
    let ticks = "";
    for (let v = VT_LO; v <= VT_HI; v++) {
      const a = vtAngle(v, VT_LO, VT_HI);
      const major = v % 5 === 0;
      ticks += `<line x1="110" y1="${major ? 30 : 33}" x2="110" y2="42" transform="rotate(${a} 110 110)" stroke="#3a2a18" stroke-width="${major ? 2.4 : 1.1}"/>`;
      if (major) {
        const [x, y] = polar(60, a - 90);
        ticks += `<text x="${x.toFixed(1)}" y="${(y + 4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#3a2a18">${v}</text>`;
      }
    }
    return `
    <svg viewBox="0 0 220 220" aria-hidden="true">
      <defs>
        <radialGradient id="vface" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#fbf1d6"/><stop offset=".75" stop-color="#ecdcb0"/><stop offset="1" stop-color="#cfb982"/></radialGradient>
        <linearGradient id="vbrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset=".35" stop-color="#b98a2e"/><stop offset=".6" stop-color="#e9cf80"/><stop offset="1" stop-color="#7a5514"/></linearGradient>
        <radialGradient id="vcap" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#f6e3a1"/><stop offset="1" stop-color="#7a5514"/></radialGradient>
      </defs>
      <circle cx="110" cy="110" r="106" fill="url(#vbrass)"/>
      <circle cx="110" cy="110" r="97" fill="#4a3517"/>
      <circle cx="110" cy="110" r="93" fill="url(#vface)"/>
      <circle cx="110" cy="110" r="93" fill="none" stroke="rgba(60,40,10,.35)" stroke-width="2"/>
      ${ticks}
      <g id="vset"><path d="M110,24 l-6,-12 h12 z" fill="#b5321f" stroke="#5a1209" stroke-width="1"/></g>
      <g id="vneedle"><path d="M110,34 L113.2,110 L110,122 L106.8,110 Z" fill="#1d140a"/><circle cx="110" cy="110" r="3" fill="#1d140a"/></g>
      <circle cx="110" cy="110" r="9" fill="url(#vcap)" stroke="#4a3517" stroke-width="1"/>
      <path d="M40,70 A84,84 0 0 1 150,28" fill="none" stroke="#fff" stroke-width="10" opacity=".13" stroke-linecap="round"/>
    </svg>`;
  };

  class WinetVintageCard extends WinetTechCard {
    getCardSize() {
      return 6;
    }

    _build() {
      this._built = true;
      if (!this._root) this._root = this.attachShadow({ mode: "open" });
      this._root.innerHTML = `
        <style>
          :host { display: block; }
          ha-card {
            --wood: #3b2412; --paper: #f2e6c8; --ink: #2b1d0e; --brass: #c9a24b; --accent: #ffb02e;
            position: relative; overflow: hidden; padding: 16px 16px 18px; color: var(--paper);
            font-family: "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif;
            background:
              repeating-linear-gradient(92deg, rgba(0,0,0,.10) 0 2px, transparent 2px 7px),
              repeating-linear-gradient(88deg, rgba(255,220,160,.05) 0 1px, transparent 1px 11px),
              linear-gradient(180deg, #55341a, var(--wood) 55%, #2a190b);
            border: 2px solid #1d1208; box-shadow: inset 0 0 0 3px #6b4524, inset 0 0 28px rgba(0,0,0,.55);
          }
          .scr { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #f6e3a1, #7a5514); box-shadow: 0 1px 1px rgba(0,0,0,.6); }
          .scr.a { top: 8px; left: 8px; } .scr.b { top: 8px; right: 8px; } .scr.c { bottom: 8px; left: 8px; } .scr.d { bottom: 8px; right: 8px; }
          .head { display: flex; align-items: center; gap: 10px; padding: 0 8px; }
          .title { flex: 1; min-width: 0; font-size: 1.05em; font-style: italic; letter-spacing: .06em; color: #f6e3a1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 0 #000; }
          .lamp { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; font-size: .8em; letter-spacing: .1em; text-transform: uppercase; color: var(--paper); }
          .lamp i { width: 13px; height: 13px; border-radius: 50%; background: var(--lc, #6b5a3e); border: 2px solid #8c6a22;
                    box-shadow: 0 0 0 1px #1d1208, 0 0 10px 2px color-mix(in srgb, var(--lc, #6b5a3e) 70%, transparent), inset 0 -2px 3px rgba(0,0,0,.35), inset 1px 1px 2px rgba(255,255,255,.6); }
          .lamp.live i { animation: glow 2.4s ease-in-out infinite; }
          @keyframes glow { 50% { box-shadow: 0 0 0 1px #1d1208, 0 0 4px 0 color-mix(in srgb, var(--lc) 40%, transparent), inset 0 -2px 3px rgba(0,0,0,.35), inset 1px 1px 2px rgba(255,255,255,.4); } }
          .dial { position: relative; width: 232px; max-width: 100%; margin: 8px auto 0; aspect-ratio: 1; filter: drop-shadow(0 6px 8px rgba(0,0,0,.55)); }
          .dial svg { width: 100%; height: 100%; display: block; font-family: inherit; }
          #vneedle, #vset { transform-origin: 110px 110px; transition: transform 1.1s cubic-bezier(.3,1.5,.5,1); }
          .read { position: absolute; left: 50%; top: 66%; transform: translateX(-50%); text-align: center; color: #3a2a18; font-weight: 700; font-size: 1.15em; line-height: 1.2; font-family: inherit; letter-spacing: .06em; cursor: pointer; }
          .ctrl { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 12px; }
          .ctrl .v { min-width: 104px; text-align: center; cursor: pointer; }
          .ctrl .v span { display: block; font-size: .7em; letter-spacing: .16em; text-transform: uppercase; color: #cdb98a; }
          .ctrl .v b { font-size: 1.3em; color: #f6e3a1; font-weight: 700; }
          .knob { width: 40px; height: 40px; border-radius: 50%; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; color: var(--ink);
                  border: 1px solid #5a3f10; background: radial-gradient(circle at 35% 30%, #f6e3a1, #b98a2e 60%, #7a5514); box-shadow: 0 3px 4px rgba(0,0,0,.6), inset 0 1px 1px rgba(255,255,255,.6); }
          .knob:active { transform: translateY(2px); box-shadow: 0 1px 2px rgba(0,0,0,.6); }
          .knob:disabled { opacity: .45; cursor: default; }
          .sec { margin-top: 16px; padding: 10px 12px 12px; border-radius: 8px; background: rgba(0,0,0,.28); box-shadow: inset 0 2px 6px rgba(0,0,0,.6); }
          .row { display: flex; justify-content: space-between; align-items: baseline; font-size: .78em; letter-spacing: .16em; text-transform: uppercase; color: #cdb98a; margin-bottom: 8px; }
          .row b { color: #f6e3a1; font-size: 1.2em; letter-spacing: 0; }
          .bulbs { display: flex; gap: 10px; justify-content: center; }
          .bulb { width: 26px; height: 26px; border-radius: 50%; padding: 0; cursor: pointer; border: 2px solid #8c6a22; background: #2a1d0e; box-shadow: 0 0 0 1px #1d1208, inset 0 3px 5px rgba(0,0,0,.8); transition: background .3s, box-shadow .3s; }
          .bulb.on { background: radial-gradient(circle at 38% 32%, #fff3c0, #ffb02e 60%, #c27a08); box-shadow: 0 0 0 1px #1d1208, 0 0 12px 3px rgba(255,176,46,.65), inset 0 -2px 3px rgba(120,60,0,.5); }
          .bulb:disabled { cursor: default; }
          .tele { display: flex; gap: 8px; margin-top: 14px; }
          .cell { flex: 1; min-width: 0; text-align: center; padding: 7px 4px 6px; cursor: pointer; color: var(--ink); border: 1px solid #5a3f10; border-radius: 4px;
                  background: linear-gradient(180deg, #f1dc9a, #c9a24b); box-shadow: 0 2px 3px rgba(0,0,0,.55), inset 0 1px 1px rgba(255,255,255,.55); }
          .cell b { display: block; font-size: 1.02em; white-space: nowrap; }
          .cell span { display: block; font-size: .64em; letter-spacing: .14em; text-transform: uppercase; opacity: .8; }
          .pwr { margin: 16px auto 0; display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; height: 44px; cursor: pointer; font: inherit; font-weight: 700; letter-spacing: .2em; text-transform: uppercase;
                 color: var(--ink); border: 1px solid #5a3f10; border-radius: 6px; background: linear-gradient(180deg, #f6e3a1, #b98a2e); box-shadow: 0 3px 5px rgba(0,0,0,.6), inset 0 1px 1px rgba(255,255,255,.6); }
          .pwr.is-on { background: linear-gradient(180deg, #d98a6a, #a8412a); color: #fff3e0; }
          .pwr:active { transform: translateY(2px); }
          .msg { padding: 24px 8px; text-align: center; color: #cdb98a; }
          @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
        </style>
        <ha-card>
          <i class="scr a"></i><i class="scr b"></i><i class="scr c"></i><i class="scr d"></i>
          <div class="msg" id="msg" hidden></div>
          <div id="main">
            <div class="head">
              <div class="title" id="title"></div>
              <div class="lamp" id="lamp"><i></i><span id="lamptxt"></span></div>
            </div>
            <div class="dial">${vtDial()}<div class="read" id="read"></div></div>
            <div class="ctrl">
              <button class="knob" id="tm" aria-label="-"><ha-icon icon="mdi:minus"></ha-icon></button>
              <div class="v" id="tbox"><span id="tlbl"></span><b id="tval"></b></div>
              <button class="knob" id="tp" aria-label="+"><ha-icon icon="mdi:plus"></ha-icon></button>
            </div>
            <div class="sec" id="power">
              <div class="row"><span id="plbl"></span><b id="pval"></b></div>
              <div class="bulbs" id="bulbs"></div>
            </div>
            <div class="tele" id="tele"></div>
            <button class="pwr" id="pwr"><ha-icon icon="mdi:power"></ha-icon><span id="pwrtxt"></span></button>
          </div>
        </ha-card>`;
      const $ = (id) => this._root.getElementById(id);
      this._el = {};
      ["msg", "main", "title", "lamp", "lamptxt", "read", "tm", "tp", "tbox", "tlbl", "tval", "power", "plbl", "pval", "bulbs", "tele", "pwr", "pwrtxt"].forEach((i) => (this._el[i] = $(i)));
      this._el.needle = this._root.getElementById("vneedle");
      this._el.set = this._root.getElementById("vset");
      this._el.card = this._root.querySelector("ha-card");
      this._el.tm.onclick = () => this._bump(-1);
      this._el.tp.onclick = () => this._bump(1);
      this._el.read.onclick = () => this._more("air_temp");
      this._el.tbox.onclick = () => this._more("air_setpoint");
      this._el.lamp.onclick = () => this._more("status");
      this._el.pwr.onclick = () => this._toggle();
      this._bulbCount = 0;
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
      const live = STATUS[code].flame || code === "final_cleaning" || code === "brazier_cleaning";
      this._el.title.textContent = this._config.name || this._st("stove")?.attributes.friendly_name || "WINET";
      this._el.lamptxt.textContent = this._fmt(status);
      this._el.lamp.style.setProperty("--lc", VT_LAMP[code] || VT_LAMP.unknown);
      this._el.lamp.classList.toggle("live", live || code === "alarm");

      const clim = this._st("stove");
      const air = this._num(this._st("air_temp"));
      const target = this._pending?.temp ?? clim?.attributes.temperature ?? this._num(this._st("air_setpoint"));
      this._el.needle.style.transform = `rotate(${air == null ? -135 : vtAngle(air, VT_LO, VT_HI)}deg)`;
      this._el.set.style.transform = `rotate(${target == null ? -135 : vtAngle(target, VT_LO, VT_HI)}deg)`;
      this._el.set.style.visibility = target == null ? "hidden" : "visible";
      this._el.read.textContent = air == null ? "--.-°" : `${air.toFixed(1)}°`;
      this._el.tlbl.textContent = this._t("setpoint");
      this._el.tval.textContent = target == null ? "--" : `${Number(target).toFixed(1)} °C`;
      this._el.tm.disabled = this._el.tp.disabled = !clim;

      const pnum = this._st("power_level");
      const power = this._pending?.power ?? this._num(pnum) ?? this._num(this._st("power"));
      const maxP = Math.max(1, Math.round(pnum?.attributes.max ?? 4));
      this._el.plbl.textContent = this._t("power");
      this._el.pval.textContent = power == null ? "--" : `${power} / ${maxP}`;
      if (this._bulbCount !== maxP) {
        this._bulbCount = maxP;
        this._el.bulbs.replaceChildren(
          ...Array.from({ length: maxP }, (_, i) => {
            const b = document.createElement("button");
            b.className = "bulb";
            b.setAttribute("aria-label", String(i + 1));
            b.onclick = () => this._setPower(i + 1);
            return b;
          })
        );
      }
      [...this._el.bulbs.children].forEach((b, i) => {
        b.classList.toggle("on", power != null && i < power);
        b.disabled = !pnum;
      });
      this._el.power.hidden = !pnum && power == null;

      const cells = [];
      const add = (label, role, unit) => {
        const s = this._st(role);
        if (s && !["unknown", "unavailable"].includes(s.state)) cells.push({ label, role, text: this._fmt(s, unit) });
      };
      add(this._t("flue"), "flue_temp", "°C");
      if (this._config.show_water !== false) add(this._t("water"), "water_temp", "°C");
      add(this._t("rpm"), "extractor_rpm", "rpm");
      this._el.tele.replaceChildren(
        ...cells.map((c) => {
          const d = document.createElement("div");
          d.className = "cell";
          const b = document.createElement("b");
          b.textContent = c.text;
          const l = document.createElement("span");
          l.textContent = c.label;
          d.append(b, l);
          d.onclick = () => this._more(c.role);
          return d;
        })
      );
      this._el.tele.hidden = !cells.length;

      const sw = this._st("power_switch");
      const isOn = sw?.state === "on";
      this._el.pwr.hidden = !sw;
      this._el.pwr.classList.toggle("is-on", isOn);
      this._el.pwrtxt.textContent = this._t(isOn ? "off" : "on");
    }
  }

  // =====================================================================
  //  Stile "ghisa": grande stufa d'epoca con fiamma e tubi dell'aria calda
  // =====================================================================

  // manometro d'epoca: quadrante crema, lunetta d'ottone, lancetta nera (R=50 in coordinate locali)
  const gaugeSvg = (id, cx, cy, sc, lo, hi, major, minor, label, bands, needle = "#1d140a") => {
    const pt = (r, a) => [(r * Math.sin((a * Math.PI) / 180)).toFixed(2), (-r * Math.cos((a * Math.PI) / 180)).toFixed(2)];
    const ang = (v) => -135 + (270 * (v - lo)) / (hi - lo);
    let t = "";
    for (let v = lo; v <= hi + 1e-9; v += minor) {
      const mj = Math.abs(v / major - Math.round(v / major)) < 1e-6;
      const a = ang(v);
      const [x1, y1] = pt(41, a);
      const [x2, y2] = pt(mj ? 33.5 : 37, a);
      t += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#3a2a18" stroke-width="${mj ? 1.9 : 1}"/>`;
      if (mj) {
        const [tx, ty] = pt(26, a);
        t += `<text x="${tx}" y="${(+ty + 2.8).toFixed(2)}" text-anchor="middle" font-size="8.4" font-weight="700" fill="#3a2a18">${Math.round(v)}</text>`;
      }
    }
    const arc = (v1, v2, col) => {
      const a1 = ang(v1), a2 = ang(v2);
      const [x1, y1] = pt(38.5, a1), [x2, y2] = pt(38.5, a2);
      return `<path d="M${x1},${y1} A38.5,38.5 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2},${y2}" fill="none" stroke="${col}" stroke-width="4.5" opacity=".6"/>`;
    };
    const zones = (bands || []).map((b) => arc(b[0], b[1], b[2])).join("");
    return `
      <g transform="translate(${cx} ${cy}) scale(${sc})">
        <circle r="51" fill="url(#ggold)"/><circle r="46.5" fill="#3b2a12"/><circle r="45" fill="url(#gface)"/>
        <circle r="45" fill="none" stroke="rgba(60,40,10,.4)" stroke-width="1.4"/>
        ${zones}${t}
        <text y="15" text-anchor="middle" font-size="6" letter-spacing="1" fill="#6b5535">${label}</text>
        <text id="${id}v" y="34" text-anchor="middle" font-size="9.5" font-weight="700" fill="#3a2a18">--</text>
        <g id="${id}n" class="gn"><circle r="40" fill="none"/><path d="M0,-37 L2.6,0 L0,8 L-2.6,0 Z" fill="${needle}"/></g>
        <circle r="5.2" fill="url(#gcap)" stroke="#4a3517" stroke-width=".8"/>
        <path d="M-34,-24 A42,42 0 0 1 14,-40" fill="none" stroke="#fff" stroke-width="7" opacity=".16" stroke-linecap="round"/>
      </g>`;
  };


  // pannello strumenti d'epoca: termostato, selettore potenza, manometri acqua ed estrattore
  const ghisaPanel = () => `
    <svg viewBox="0 0 300 290" role="group" aria-label="strumenti">
      <rect id="gpbg" x="2" y="2" width="296" height="286" rx="12" fill="url(#ginstr)" stroke="url(#ggold)" stroke-width="2.4"/>
      <g fill="url(#ggold)"><circle cx="12" cy="12" r="3"/><circle cx="288" cy="12" r="3"/><circle id="gps1" cx="12" cy="278" r="3"/><circle id="gps2" cx="288" cy="278" r="3"/></g>

      <g id="gpt" style="cursor:pointer">${gaugeSvg("gp", 84, 76, 1.2, 10, 30, 5, 1, "SET °C", [], "#b5321f")}</g>
      <g id="gmm" style="cursor:pointer"><circle cx="48" cy="156" r="15" fill="url(#gcap)" stroke="#4a3208"/><rect x="40" y="154.5" width="16" height="3" rx="1.5" fill="#2b1d0e"/></g>
      <g id="gpp" style="cursor:pointer"><circle cx="120" cy="156" r="15" fill="url(#gcap)" stroke="#4a3208"/><rect x="112" y="154.5" width="16" height="3" rx="1.5" fill="#2b1d0e"/><rect x="118.5" y="148" width="3" height="16" rx="1.5" fill="#2b1d0e"/></g>

      <g id="gpw" transform="translate(218 78)">
        <circle r="56" fill="url(#ggold)"/><circle r="52" fill="#1d130a"/><circle r="50" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2"/>
        <g id="gpl"></g>
        <g id="gpk" class="gn"><circle r="30" fill="none"/><path d="M0,-30 L5,-8 L-5,-8 Z" fill="#e9cf80" stroke="#4a3208" stroke-width=".8"/></g>
        <circle r="15" fill="url(#gcap)" stroke="#4a3208"/><circle r="4" fill="#4a3208"/>
      </g>
      <text x="218" y="150" text-anchor="middle" font-size="8.5" letter-spacing="2.4" fill="#cdb98a">POTENZA</text>
      <text id="gplv" x="218" y="164" text-anchor="middle" font-size="12" font-weight="700" fill="#f6e3a1">--</text>

      <g id="gwgrp" style="cursor:pointer">${gaugeSvg("gw", 84, 232, 0.82, 0, 100, 20, 5, "ACQUA", [[85, 100, "#b5321f"]])}</g>
      <g id="gegrp" style="cursor:pointer">${gaugeSvg("ge", 216, 232, 0.82, 0, 3000, 1000, 250, "RPM", [])}</g>
      <g id="gsw" style="cursor:pointer" transform="translate(150 329)">
        <circle id="gswl1" class="sl l1" cx="-120" cy="0" r="5.5"/><circle id="gswl2" class="sl l2" cx="120" cy="0" r="5.5"/>
        <text id="gswt1" x="-108" y="3.6" font-size="9.5" font-weight="700" letter-spacing="2.2" fill="#8a7550">SPENTO</text>
        <text id="gswt2" x="108" y="3.6" font-size="9.5" font-weight="700" letter-spacing="2.2" text-anchor="end" fill="#8a7550">ACCESO</text>
        <circle r="42" fill="url(#ggold)"/><circle r="38.5" fill="#1d130a"/><circle r="36" fill="none" stroke="#000" stroke-opacity=".6" stroke-width="2"/>
        <g stroke="#e9cf80" stroke-width="2.2" stroke-linecap="round"><line x1="-27" y1="-23" x2="-31" y2="-27"/><line x1="27" y1="-23" x2="31" y2="-27"/></g>
        <g id="gswp" class="gn"><circle r="30" fill="none"/><path d="M0,-30 L5.5,-8 L-5.5,-8 Z" fill="#e9cf80" stroke="#4a3208" stroke-width=".8"/></g>
        <circle r="16" fill="url(#gcap)" stroke="#4a3208"/><circle r="4.2" fill="#4a3208"/>
      </g>
    </svg>`;

  const gTongue = (cls, cx, w, h, core) =>
    `<g class="tg ${cls}">` +
    `<path d="${flamePath(cx, 274, w, h)}" fill="url(#gfo)"/>` +
    `<path d="${flamePath(cx, 274, w * 0.66, h * 0.74)}" fill="url(#gfm)"/>` +
    (core ? `<path d="${flamePath(cx, 274, w * 0.32, h * 0.45)}" fill="url(#gfc)"/>` : "") +
    `</g>`;

  const gPipe = (side) => {
    // tubo dell'aria calda in rame: esce dal fianco, sale e termina con una griglia
    const k = side < 0 ? 1 : -1;
    const x = (v) => (side < 0 ? v : 300 - v);
    return `
      <g transform="translate(0 44)"><g class="pipe">
        <path d="M${x(90)},176 H${x(46)} Q${x(32)},176 ${x(32)},162 V124" fill="none" stroke="#3a1c0b" stroke-width="17" stroke-linecap="butt"/>
        <path d="M${x(90)},176 H${x(46)} Q${x(32)},176 ${x(32)},162 V124" fill="none" stroke="#a85a2e" stroke-width="13.4" stroke-linecap="butt"/>
        <path d="M${x(90)},175 H${x(46)} Q${x(32)},175 ${x(32)},162 V124" fill="none" stroke="#d68c5a" stroke-width="7.6" stroke-linecap="butt" transform="translate(${side < 0 ? "0 -1.6" : "0 -1.6"})" opacity=".85"/>
        <path d="M${x(90)},171.4 H${x(46)} Q${x(36.6)},171.4 ${x(36.6)},162 V124" fill="none" stroke="#fff3dc" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="butt"/>
        <rect x="${x(63) - (side < 0 ? 0 : 8)}" y="167" width="8" height="18" rx="2" fill="url(#ggold)" stroke="#4a3208" stroke-width=".8"/>
        <rect x="${x(32) - 11}" y="146" width="22" height="6" rx="2" fill="url(#ggold)" stroke="#4a3208" stroke-width=".8"/>
        <rect x="${x(32) - 11}" y="104" width="22" height="22" rx="3" fill="url(#ggold)" stroke="#4a3208" stroke-width="1"/>
        <g stroke="#2a1608" stroke-width="2.2" stroke-linecap="round">
          <line x1="${x(32) - 7}" y1="110" x2="${x(32) + 7}" y2="110"/><line x1="${x(32) - 7}" y1="115" x2="${x(32) + 7}" y2="115"/><line x1="${x(32) - 7}" y1="120" x2="${x(32) + 7}" y2="120"/>
        </g>
      </g>
      <g class="air" transform="translate(${x(32)} 98)" fill="none" stroke="#ffd9a0" stroke-width="2.4" stroke-linecap="round">
        <path class="w1" d="M-7,0 c5,-5 -5,-10 0,-15 c5,-5 -5,-10 0,-15"/>
        <path class="w2" d="M0,0 c5,-5 -5,-10 0,-15 c5,-5 -5,-10 0,-15"/>
        <path class="w3" d="M7,0 c5,-5 -5,-10 0,-15 c5,-5 -5,-10 0,-15"/>
      </g></g>`;
  };


  // --- dettagli realistici della stufa (generati) ---
  const GBODY = "M91,198 H209 L211,291 Q211,295 207,295 H93 Q89,295 89,291 Z";
  const gband = (d) =>
    `<path d="${d}" fill="none" stroke="#2a1a06" stroke-width="5" stroke-linecap="round" transform="translate(0 1)"/>` +
    `<path d="${d}" fill="none" stroke="url(#ggold)" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".8" transform="translate(0 -1)"/>`;
  const gRivet = (x, y, r = 2.6) =>
    `<circle cx="${x}" cy="${y + 0.8}" r="${r}" fill="#000" opacity=".5"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#grivet)"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.28}" fill="#fff" opacity=".7"/>`;
  const gScroll = (flip) => {
    const a = "M97,166 c-4,-15 13,-19 17,-8 c3,9 -9,14 -13,6 M99,213 c-4,-13 11,-17 15,-7 c3,8 -8,12 -12,5";
    return `<g fill="none" stroke-linecap="round" ${flip ? 'transform="translate(300 0) scale(-1 1)"' : ""}><g transform="translate(-8 0)">` +
      `<path d="${a}" stroke="#000" stroke-opacity=".7" stroke-width="2.2" transform="translate(.9 1)"/>` +
      `<path d="${a}" stroke="#9a9aa4" stroke-opacity=".6" stroke-width="1.3"/></g></g>`;
  };
  const gBricks = () => {
    let h = "";
    for (let r = 0; r < 9; r++) {
      const y = 206 + r * 8.6;
      for (let c = -1; c < 7; c++) {
        const x = 98 + c * 16 + (r % 2 ? 8 : 0);
        const tone = ["#4a2418", "#3d1d14", "#52291b", "#43211a"][(r * 3 + c * 5 + 20) % 4];
        h += `<rect x="${x}" y="${y}" width="15" height="7.8" rx="1" fill="${tone}" stroke="#150906" stroke-width=".7"/>`;
      }
    }
    return h;
  };
  const gPellets = () => {
    let hot = "", cold = "";
    for (let i = 0; i < 52; i++) {
      const r1 = ((i * 37 + 11) % 100) / 100, r2 = ((i * 53 + 7) % 100) / 100, r3 = ((i * 29 + 3) % 100) / 100;
      const x = 104 + r1 * 92, y = 268 + r2 * 9, rot = Math.round(r3 * 180 - 90);
      const el = (fill) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="2.9" ry="1.4" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${fill}"/>`;
      if (i % 3 === 0) cold += el("#2b1a12");
      else hot += el(i % 3 === 1 ? "#ff7a1a" : "#ffb04a");
    }
    return { hot, cold };
  };

  const GHISA_SVG = `
    <svg viewBox="0 -52 300 392" role="img" aria-label="stufa a ghisa">
      <defs>
        <linearGradient id="giron" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a5a60"/><stop offset=".22" stop-color="#2e2e33"/><stop offset=".7" stop-color="#17171a"/><stop offset="1" stop-color="#2c2c31"/></linearGradient>
        <linearGradient id="giron2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c3c42"/><stop offset="1" stop-color="#18181b"/></linearGradient>
        <linearGradient id="ggold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6e3a1"/><stop offset=".4" stop-color="#b98a2e"/><stop offset=".7" stop-color="#e9cf80"/><stop offset="1" stop-color="#7a5514"/></linearGradient>
        <linearGradient id="gcop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8a06a"/><stop offset=".5" stop-color="#b4643a"/><stop offset="1" stop-color="#6e3216"/></linearGradient>
        <radialGradient id="gfg" cx=".5" cy="1" r=".95"><stop offset="0" stop-color="#ffc062" stop-opacity=".95"/><stop offset=".45" stop-color="#ff6a00" stop-opacity=".55"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/></radialGradient>
        <radialGradient id="gglow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".75"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>
        <linearGradient id="gfo" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e03000"/><stop offset=".55" stop-color="#ff6d00"/><stop offset="1" stop-color="#ffb300" stop-opacity=".9"/></linearGradient>
        <linearGradient id="gfm" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff8a00"/><stop offset="1" stop-color="#ffd54f"/></linearGradient>
        <linearGradient id="gfc" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd54f"/><stop offset="1" stop-color="#fffbe8"/></linearGradient>
        <radialGradient id="gface" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#fbf1d6"/><stop offset=".75" stop-color="#ecdcb0"/><stop offset="1" stop-color="#cfb982"/></radialGradient>
        <radialGradient id="gcap" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#f6e3a1"/><stop offset="1" stop-color="#7a5514"/></radialGradient>
        <linearGradient id="ginstr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34210f"/><stop offset="1" stop-color="#1c1108"/></linearGradient>
        <linearGradient id="gbody" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#17171a"/><stop offset=".13" stop-color="#4d4e55"/><stop offset=".24" stop-color="#2b2b30"/><stop offset=".55" stop-color="#141416"/><stop offset=".86" stop-color="#232327"/><stop offset=".95" stop-color="#3b3c42"/><stop offset="1" stop-color="#101012"/></linearGradient>
        <linearGradient id="gtop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b5c63"/><stop offset="1" stop-color="#2a2a2f"/></linearGradient>
        <linearGradient id="gshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".07"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient>
        <radialGradient id="grefl" gradientUnits="userSpaceOnUse" cx="150" cy="262" r="100"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".6"/><stop offset=".55" stop-color="#ff6a00" stop-opacity=".2"/><stop offset="1" stop-color="#ff6a00" stop-opacity="0"/></radialGradient>
        <radialGradient id="grivet" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8a8a92"/><stop offset="1" stop-color="#1b1b1e"/></radialGradient>
        <linearGradient id="gglass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
        <radialGradient id="gsoot" cx=".5" cy=".55" r=".62"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>
        <filter id="gnoise" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="3" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
        <filter id="gblur1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation=".9"/></filter>
        <filter id="gblur2" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="3.2"/></filter>
        <clipPath id="gbclip"><path d="${GBODY}"/></clipPath>
        <clipPath id="gdclip"><path d="M98,284 V224 Q98,208 150,208 Q202,208 202,224 V284 Z"/></clipPath>
        <clipPath id="gwin"><path d="M104,278 V228 A21.5,15 0 0 1 147,228 V278 Z M153,278 V228 A21.5,15 0 0 1 196,228 V278 Z"/></clipPath>
      </defs>

      <ellipse class="fglow" cx="150" cy="316" rx="146" ry="22" fill="url(#gglow)"/>
      <ellipse cx="150" cy="318" rx="104" ry="9" fill="#000" opacity=".4"/>

      <!-- canna fumaria: sale dritta fino al soffitto -->
      <rect x="141" y="-60" width="18" height="250" fill="url(#gbody)"/>
      <rect x="141" y="-60" width="18" height="250" fill="url(#gshade)" opacity=".6"/>
      <rect x="143.4" y="-60" width="2.6" height="250" fill="#fff" opacity=".22"/>
      <rect x="137" y="44" width="26" height="6" rx="2" fill="url(#ggold)" stroke="#4a3208" stroke-width=".8"/>
      <rect x="137.6" y="44.6" width="24.8" height="1.4" rx=".7" fill="#fff" opacity=".5"/>
      <rect x="138.5" y="150" width="23" height="5" rx="1.5" fill="url(#gbody)" stroke="#050506" stroke-width=".8"/>
      <path d="M139,184 L141,170 H159 L161,184 Z" fill="url(#gbody)" stroke="#050506" stroke-width=".8"/>

      ${gaugeSvg("ga", 56, -2, 0.78, 10, 30, 5, 1, "ARIA °C", [[19, 23, "#4f8a3c"]])}
      ${gaugeSvg("gf", 244, -2, 0.78, 0, 300, 100, 20, "FUMI °C", [[220, 300, "#b5321f"]])}
      ${gPipe(-1)}${gPipe(1)}

      <!-- capillari dei manometri: aria sul tubo dell'aria calda, fumi sulla canna fumaria -->
      <g class="cap">
        <path d="M56,44 V182 Q56,194 42,194" fill="none" stroke="#2a1608" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M56,44 V182 Q56,194 42,194" fill="none" stroke="url(#gcop)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M56,44 V182 Q56,194 42,194" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".9" stroke-linecap="round" transform="translate(-.9 0)"/>
        <path d="M244,44 V60 Q244,68 232,68 H162" fill="none" stroke="#2a1608" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M244,44 V60 Q244,68 232,68 H162" fill="none" stroke="url(#gcop)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M244,44 V60 Q244,68 232,68 H162" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width=".9" stroke-linecap="round" transform="translate(-.9 0)"/>
        <g fill="url(#ggold)" stroke="#4a3208" stroke-width=".8">
          <rect x="52.5" y="36" width="7" height="10" rx="1.5"/><rect x="240.5" y="36" width="7" height="10" rx="1.5"/>
          <rect x="35" y="188" width="8" height="12" rx="2"/><rect x="157" y="62" width="9" height="12" rx="2"/>
        </g>
      </g>

      <g transform="translate(150 315) scale(1.3) translate(-150 -315)">
      <!-- ombra a terra -->
      <ellipse cx="150" cy="315" rx="104" ry="8" fill="#000" opacity=".6" filter="url(#gblur2)"/>

      <!-- gambe corte -->
      <g id="gleg">
        <path d="M93,293 H114 C114,301 109,304 109,310 L112,315 H90 L93,310 C95,304 93,300 93,293 Z" fill="url(#gbody)" stroke="#050506" stroke-width="1"/>
        <path d="M95,295 C95,302 94,306 92,311" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.4" stroke-linecap="round"/>
        <ellipse cx="101" cy="315" rx="13" ry="2.6" fill="#000" opacity=".5"/>
      </g>
      <g transform="translate(300 0) scale(-1 1)"><use href="#gleg"/></g>

      <!-- corpo a cassa: ghisa opaca con grana e riflesso del fuoco -->
      <path d="${GBODY}" fill="url(#gbody)" stroke="#050506" stroke-width="1.4"/>
      <g clip-path="url(#gbclip)">
        <rect x="80" y="190" width="140" height="110" filter="url(#gnoise)" opacity=".13" style="mix-blend-mode: overlay"/>
        <path d="${GBODY}" fill="url(#gshade)"/>
        <path class="refl" d="${GBODY}" fill="url(#grefl)"/>
        <path d="M93,206 V286" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2.4" stroke-linecap="round" filter="url(#gblur1)"/>
        <path d="M207,206 V286" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="2" filter="url(#gblur1)"/>
      </g>
      <path d="M92,201 H208" stroke="#000" stroke-opacity=".6" stroke-width="1.4"/>
      <path d="M92,289 H208" stroke="#000" stroke-opacity=".5" stroke-width="1.2"/>
      ${gRivet(96, 208, 2)}${gRivet(204, 208, 2)}${gRivet(96, 277, 2)}${gRivet(204, 277, 2)}

      <!-- piano superiore -->
      <path d="M92,182 H208 L219,190 H81 Z" fill="url(#gtop)" stroke="#050506" stroke-width="1"/>
      <path d="M96,184.5 H204" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>
      <ellipse cx="150" cy="186.5" rx="14" ry="3" fill="#000" opacity=".5"/>
      <path d="M80,190 H220 V198 Q220,200 218,200 H82 Q80,200 80,198 Z" fill="url(#gbody)" stroke="#050506" stroke-width="1.1"/>
      <path d="M82,191.4 H218" stroke="#fff" stroke-opacity=".3" stroke-width="1"/>
      <path d="M81,199 H219" stroke="url(#ggold)" stroke-width="1.6"/>

      <!-- sportello ad arco con due vetri -->
      <path d="M98,284 V224 Q98,208 150,208 Q202,208 202,224 V284 Z" fill="url(#gbody)" stroke="#050506" stroke-width="1.2"/>
      <g clip-path="url(#gdclip)"><rect x="96" y="204" width="108" height="82" filter="url(#gnoise)" opacity=".12" style="mix-blend-mode: overlay"/></g>
      <path d="M98,284 V224 Q98,208 150,208 Q202,208 202,224 V284 Z" fill="none" stroke="url(#ggold)" stroke-width="2.4"/>
      <path d="M101,282 V225 Q101,211 150,211 Q199,211 199,225 V282" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1"/>
      <path d="M103,279 V228 A22.5,16 0 0 1 148,228 V279 Z M152,279 V228 A22.5,16 0 0 1 197,228 V279 Z" fill="#0a0605" stroke="#000" stroke-width="2.2"/>
      <g clip-path="url(#gwin)">
        <g>${gBricks()}</g>
        <rect class="chamber" x="100" y="206" width="100" height="76" fill="url(#gfg)"/>
        <rect class="alarmglow" x="100" y="206" width="100" height="76" fill="#ff1744"/>
        <rect x="100" y="270" width="100" height="10" fill="#150c07"/>
        <g>${(() => { const P = gPellets(); return P.cold; })()}</g>
        <g class="embers">${(() => { const P = gPellets(); return P.hot; })()}</g>
        <g class="fl">
          ${gTongue("t4", 116, 9, 26, false)}
          ${gTongue("t5", 184, 9, 28, false)}
          ${gTongue("t2", 132, 12, 40, false)}
          ${gTongue("t3", 168, 12, 44, false)}
          ${gTongue("t1", 150, 18, 56, true)}
        </g>
        <g class="sparks" fill="#ffd27a">
          <circle class="sp1" cx="140" cy="256" r="1.2"/><circle class="sp2" cx="160" cy="254" r="1.1"/><circle class="sp3" cx="150" cy="260" r="1.3"/>
        </g>
        <rect x="100" y="204" width="100" height="78" fill="url(#gsoot)"/>
        <rect x="100" y="204" width="100" height="78" fill="url(#gglass)"/>
        <path d="M108,214 L124,214 L110,276 L108,276 Z" fill="#fff" opacity=".1"/>
        <path d="M158,214 L172,214 L160,276 L158,276 Z" fill="#fff" opacity=".07"/>
      </g>
      <!-- montante centrale -->
      <rect x="147.6" y="212" width="4.8" height="70" fill="url(#gbody)" stroke="#050506" stroke-width=".8"/>
      <rect x="148.6" y="213" width="1.2" height="66" fill="#fff" opacity=".28"/>
      <!-- maniglia e cerniere -->
      <rect x="201" y="240" width="6" height="22" rx="3" fill="#000" opacity=".5" transform="translate(.8 1)"/>
      <rect x="201" y="240" width="6" height="22" rx="3" fill="url(#ggold)" stroke="#4a3208" stroke-width=".8"/>
      <rect x="202.4" y="242" width="1.4" height="17" rx=".7" fill="#fff" opacity=".6"/>
      <g fill="url(#ggold)" stroke="#4a3208" stroke-width=".6"><rect x="93" y="232" width="6" height="10" rx="2.2"/><rect x="93" y="258" width="6" height="10" rx="2.2"/></g>
      <!-- targa -->
      <rect x="132" y="285" width="36" height="8" rx="1.8" fill="url(#ggold)" stroke="#4a3208" stroke-width=".8"/>
      <text x="150" y="291.2" text-anchor="middle" font-size="6.4" font-weight="700" letter-spacing="2" fill="#3a2508" style="font-style: italic">WINET</text>
      </g>
    </svg>`;


  class WinetGhisaCard extends WinetVintageCard {
    getCardSize() {
      return 7;
    }

    _build() {
      super._build();
      const dial = this._root.querySelector(".dial");
      dial.className = "room";
      dial.innerHTML = `<div class="stove" id="stove">${GHISA_SVG}</div>`;
      const extra = document.createElement("style");
      extra.textContent = `
        .room { position: relative; margin: 10px auto 0; border-radius: 10px; overflow: hidden; border: 2px solid #1d1208; box-shadow: inset 0 0 22px rgba(0,0,0,.7), 0 0 0 2px #8c6a22;
                background:
                  radial-gradient(75% 55% at 50% 72%, rgba(255,150,40, calc(var(--glow, 0) * .85)), transparent 70%),
                  repeating-linear-gradient(90deg, rgba(212,175,90,.22) 0 2px, transparent 2px 5px) 0 0 / 100% 100%,
                  linear-gradient(180deg, #5b1f24, #3d1216);
                background-blend-mode: normal; }
        .room::after { content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 17%; background: repeating-linear-gradient(90deg, rgba(0,0,0,.5) 0 1px, transparent 1px 46px), linear-gradient(180deg, #4a2d14, #1c1008); border-top: 3px solid #8c6a22; box-shadow: inset 0 8px 12px rgba(0,0,0,.5); }
        .stove { position: relative; z-index: 1; --fs: 0; --glow: 0; --ember: 0; --spark: 0; --heat: 0; --spd: 1; width: 100%; filter: none; }
        .stove svg { width: 100%; display: block; overflow: visible; }
        .fglow { opacity: var(--glow); transition: opacity .8s; }
        .refl { opacity: calc(var(--glow) * .45); transition: opacity .8s; }
        .room::before { content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none; background: radial-gradient(120% 90% at 50% 45%, transparent 55%, rgba(0,0,0,.55)); }
        .chamber { opacity: var(--glow); transition: opacity .8s; transform-box: fill-box; transform-origin: 50% 100%; animation: breathe 2.4s ease-in-out infinite alternate; }
        .alarmglow { opacity: 0; }
        .stove.alarm .alarmglow { animation: alarmpulse 1s ease-in-out infinite alternate; }
        .embers { opacity: var(--ember); transition: opacity .8s; animation: embers 2.2s ease-in-out infinite alternate; }
        .fl { transform-origin: 150px 274px; transform: scale(var(--fs)); transition: transform .9s ease; }
        .tg { transform-box: fill-box; transform-origin: 50% 100%; transition: opacity .8s; }
        .t2, .t3 { opacity: var(--o23, 1); } .t4, .t5 { opacity: var(--o45, 1); }
        .t1 { animation: fa calc(1.5s * var(--spd)) ease-in-out infinite alternate; }
        .t2 { animation: fb calc(1.15s * var(--spd)) ease-in-out infinite alternate; }
        .t3 { animation: fc calc(1.3s * var(--spd)) ease-in-out infinite alternate .2s; }
        .t4 { animation: fb calc(.95s * var(--spd)) ease-in-out infinite alternate .35s; }
        .t5 { animation: fa calc(1.1s * var(--spd)) ease-in-out infinite alternate .1s; }
        .sparks { opacity: var(--spark); }
        .sparks circle { animation: gspark calc(2.2s * var(--spd)) ease-out infinite; opacity: 0; }
        .sp2 { animation-delay: .7s !important; } .sp3 { animation-delay: 1.4s !important; }
        .air { opacity: calc(var(--heat) * .85); transition: opacity .8s; }
        .air path { animation: gair calc(2.4s * var(--spd)) ease-in-out infinite; opacity: 0; }
        .air .w2 { animation-delay: .5s; } .air .w3 { animation-delay: 1s; }
        .smoke { opacity: var(--heat); transition: opacity .8s; }
        .smoke circle { animation: gsmoke calc(3.6s * var(--spd)) ease-out infinite; opacity: 0; transform-box: fill-box; transform-origin: 50% 50%; }
        .smoke .s2 { animation-delay: 1.2s; } .smoke .s3 { animation-delay: 2.4s; }
        .cap { filter: drop-shadow(0 1.5px 1.5px rgba(0,0,0,.55)); }
        .pipe { filter: drop-shadow(0 2px 2px rgba(0,0,0,.5)); }
        .gn { transform-box: fill-box; transform-origin: 50% 50%; transition: transform 1.2s cubic-bezier(.3,1.4,.5,1); }
        @keyframes fa { 0% { transform: scale(1, .93) skewX(-3deg); } 50% { transform: scale(.96, 1.05) skewX(2deg); } 100% { transform: scale(1.04, .97) skewX(4deg); } }
        @keyframes fb { 0% { transform: scale(1.03, .9) skewX(3deg); } 100% { transform: scale(.94, 1.08) skewX(-4deg); } }
        @keyframes fc { 0% { transform: scale(.97, 1.04) skewX(-2deg); } 100% { transform: scale(1.05, .92) skewX(3deg); } }
        @keyframes breathe { from { transform: scale(1); } to { transform: scale(1.07, 1.04); } }
        @keyframes embers { from { filter: brightness(.85); } to { filter: brightness(1.25); } }
        @keyframes alarmpulse { from { opacity: .05; } to { opacity: .6; } }
        @keyframes gspark { 0% { transform: translate(0, 0); opacity: 0; } 12% { opacity: 1; } 100% { transform: translate(5px, -34px); opacity: 0; } }
        @keyframes gair { 0% { transform: translateY(6px); opacity: 0; } 30% { opacity: 1; } 100% { transform: translateY(-16px); opacity: 0; } }
        @keyframes gsmoke { 0% { transform: translate(0, 0) scale(.6); opacity: 0; } 20% { opacity: .5; } 100% { transform: translate(14px, -26px) scale(2.2); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { .stove * { animation: none !important; } }`;
      extra.textContent += `
        .ctrl, .sec, .tele { display: none !important; }
        .panel { margin-top: 12px; } .panel svg { width: 100%; display: block; font-family: inherit; }
        #gpl .l { fill: #2a1d0e; stroke: #8c6a22; stroke-width: 1.4; transition: fill .3s; }
        #gpl .n { fill: #cdb98a; font-size: 8.6px; font-weight: 700; text-anchor: middle; pointer-events: none; }
        #gpl g { cursor: pointer; }
        #gpl g.on .l { fill: #ffb02e; filter: drop-shadow(0 0 4px rgba(255,176,46,.9)); }
        #gpl g.on .n { fill: #3a2508; }
        #gmm:active, #gpp:active { transform: translateY(1.5px); }
        .sl { fill: #2a1d0e; stroke: #8c6a22; stroke-width: 1.4; transition: fill .3s, filter .3s; }
        .sl.on.l1 { fill: #ff4a3d; filter: drop-shadow(0 0 4px rgba(255,74,61,.9)); }
        .sl.on.l2 { fill: #ffb02e; filter: drop-shadow(0 0 4px rgba(255,176,46,.9)); }
        .pwr { display: none !important; }
        .off { opacity: .4; pointer-events: none; }`;
      this._root.appendChild(extra);
      const panel = document.createElement("div");
      panel.className = "panel";
      panel.innerHTML = ghisaPanel();
      this._root.querySelector(".room").after(panel);
      const g = (id) => this._root.getElementById(id);
      this._el.pn = {
        svg: panel.querySelector("svg"), bg: g("gpbg"), s1: g("gps1"), s2: g("gps2"),
        setNeedle: g("gpn"), setVal: g("gpv"), powVal: g("gplv"), lamps: g("gpl"), pointer: g("gpk"),
        gpt: g("gpt"), gmm: g("gmm"), gpp: g("gpp"),
        sw: g("gsw"), swp: g("gswp"), swl1: g("gswl1"), swl2: g("gswl2"), swt1: g("gswt1"), swt2: g("gswt2"),
        gw: g("gwgrp"), wN: g("gwn"), wV: g("gwv"), ge: g("gegrp"), eN: g("gen"), eV: g("gev"),
      };
      this._el.pn.gpt.onclick = () => this._more("air_setpoint");
      this._el.pn.gmm.onclick = () => this._bump(-1);
      this._el.pn.gpp.onclick = () => this._bump(1);
      this._el.pn.sw.onclick = () => this._toggle();
      this._el.pn.gw.onclick = () => this._more("water_temp");
      this._el.pn.ge.onclick = () => this._more("extractor_rpm");
      this._lampN = 0;
      this._el.stove = this._root.getElementById("stove");
      this._el.read = document.createElement("div");
      this._el.gA = this._root.getElementById("gan");
      this._el.gF = this._root.getElementById("gfn");
      this._el.gAv = this._root.getElementById("gav");
      this._el.gFv = this._root.getElementById("gfv");
      this._el.gA.style.cursor = this._el.gAv.style.cursor = "pointer";
      this._el.gF.style.cursor = this._el.gFv.style.cursor = "pointer";
      this._el.gA.parentNode.onclick = () => this._more("air_temp");
      this._el.gF.parentNode.onclick = () => this._more("flue_temp");
      this._el.needle = document.createElement("div");
      this._el.set = document.createElement("div");
    }


    _updatePanel(power, maxP, hasPower) {
      const e = this._el.pn;
      if (!e) return;
      const clim = this._st("stove");
      const target = this._pending?.temp ?? clim?.attributes.temperature ?? this._num(this._st("air_setpoint"));
      const rot = (v, lo, hi) => (v == null ? -135 : -135 + (270 * Math.min(1, Math.max(0, (v - lo) / (hi - lo)))));
      e.setNeedle.style.transform = `rotate(${rot(target, 10, 30)}deg)`;
      e.setVal.textContent = target == null ? "--" : `${Number(target).toFixed(1)}°`;
      [e.gmm, e.gpp].forEach((b) => b.classList.toggle("off", !clim));

      // selettore potenza a lampade
      if (this._lampN !== maxP) {
        this._lampN = maxP;
        let h = "";
        for (let i = 1; i <= maxP; i++) {
          const a = maxP > 1 ? -120 + (240 * (i - 1)) / (maxP - 1) : 0;
          const [x, y] = polar(36, a - 90);
          h += `<g data-i="${i}" transform="translate(${(x - CX).toFixed(1)} ${(y - CX).toFixed(1)})"><circle class="l" r="7.4"/><text class="n" y="3.2">${i}</text></g>`;
        }
        e.lamps.innerHTML = h;
        [...e.lamps.children].forEach((g) => (g.onclick = () => this._setPower(Number(g.dataset.i))));
      }
      [...e.lamps.children].forEach((g) => g.classList.toggle("on", power != null && Number(g.dataset.i) <= power));
      e.pointer.style.transform = `rotate(${power == null ? -120 : maxP > 1 ? -120 + (240 * (power - 1)) / (maxP - 1) : 0}deg)`;
      e.powVal.textContent = power == null ? "--" : `${power} / ${maxP}`;
      e.lamps.parentNode.classList.toggle("off", !hasPower);

      // acqua ed estrattore
      const water = this._config.show_water === false ? null : this._num(this._st("water_temp"));
      const rpm = this._num(this._st("extractor_rpm"));
      e.wN.style.transform = `rotate(${rot(water, 0, 100)}deg)`;
      e.wV.textContent = water == null ? "--" : `${Math.round(water)}°`;
      e.eN.style.transform = `rotate(${rot(rpm, 0, 3000)}deg)`;
      e.eV.textContent = rpm == null ? "--" : `${Math.round(rpm)}`;
      e.gw.style.display = water == null ? "none" : "";
      e.ge.style.display = rpm == null ? "none" : "";
      const second = water != null || rpm != null;
      const swEnt = this._st("power_switch");
      const isOn = swEnt?.state === "on";
      e.sw.style.display = swEnt ? "" : "none";
      e.sw.setAttribute("transform", `translate(150 ${second ? 329 : 219})`);
      e.swp.style.transform = `rotate(${isOn ? 50 : -50}deg)`;
      e.swl1.classList.toggle("on", !!swEnt && !isOn);
      e.swl2.classList.toggle("on", isOn);
      e.swt1.setAttribute("fill", swEnt && !isOn ? "#f6e3a1" : "#8a7550");
      e.swt2.setAttribute("fill", isOn ? "#f6e3a1" : "#8a7550");
      const h = (second ? 290 : 180) + (swEnt ? 91 : 0);
      e.svg.setAttribute("viewBox", `0 0 300 ${h}`);
      e.bg.setAttribute("height", h - 4);
      e.s1.setAttribute("cy", h - 12);
      e.s2.setAttribute("cy", h - 12);
    }

    _update() {
      super._update();
      if (!this._el || !this._el.stove || this._el.main.hidden) return;
      const status = this._st("status");
      const code = status && STATUS[status.state] ? status.state : "unknown";
      const vis = VIS[code] || VIS.unknown;
      const pnum = this._st("power_level");
      const power = this._pending?.power ?? this._num(pnum) ?? this._num(this._st("power"));
      const maxP = Math.max(1, Math.round(pnum?.attributes.max ?? 4));
      const lv = power == null ? 0.6 : maxP > 1 ? (Math.min(Math.max(power, 1), maxP) - 1) / (maxP - 1) : 1;
      const fs = vis.fs !== undefined ? vis.fs : 0.4 + 0.75 * lv;
      const st = this._el.stove.style;
      st.setProperty("--fs", fs);
      st.setProperty("--spd", (1.5 - 0.7 * lv).toFixed(2));
      st.setProperty("--o23", lv > 0.15 || vis.fs !== undefined ? 1 : 0);
      st.setProperty("--o45", lv > 0.5 || vis.fs !== undefined ? 1 : 0);
      st.setProperty("--glow", vis.glow);
      st.setProperty("--ember", vis.ember);
      st.setProperty("--spark", vis.spark);
      st.setProperty("--heat", vis.heat);
      this._el.stove.parentNode.style.setProperty("--glow", vis.glow);
      const air = this._num(this._st("air_temp"));
      const flue = this._num(this._st("flue_temp"));
      const rot = (v, lo, hi) => (v == null ? -135 : -135 + (270 * Math.min(1, Math.max(0, (v - lo) / (hi - lo)))));
      this._el.gA.style.transform = `rotate(${rot(air, 10, 30)}deg)`;
      this._el.gF.style.transform = `rotate(${rot(flue, 0, 300)}deg)`;
      this._el.gAv.textContent = air == null ? "--" : `${air.toFixed(1)}°`;
      this._el.gFv.textContent = flue == null ? "--" : `${Math.round(flue)}°`;
      this._updatePanel(power, maxP, !!pnum);
      // i fumi hanno gia' il loro manometro: niente targhetta doppia
      [...this._el.tele.children].forEach((c) => { if (c.querySelector("span")?.textContent === this._t("flue")) c.remove(); });
      this._el.tele.hidden = !this._el.tele.children.length;

      this._el.stove.classList.toggle("alarm", !!vis.alarm);
    }
  }

  // =====================================================================
  //  Elemento principale: sceglie lo stile in base a `style:`
  // =====================================================================
  const VIEWS = { tecnico: "winet-card-tech", tech: "winet-card-tech", classico: "winet-card-classic", classic: "winet-card-classic", moderno: "winet-card-modern", modern: "winet-card-modern", vintage: "winet-card-vintage", retro: "winet-card-vintage", ghisa: "winet-card-ghisa", stufa: "winet-card-ghisa" };

  class WinetCard extends HTMLElement {
    static getConfigElement() {
      return document.createElement("winet-card-editor");
    }

    static getStubConfig(hass) {
      const ents = hass.entities || {};
      const id = Object.keys(ents).find((e) => e.startsWith("climate.") && ents[e].platform === "winet");
      return { entity: id || "", style: "classico" };
    }

    connectedCallback() {
      this.style.display = "block";
    }

    setConfig(config) {
      this._config = config || {};
      const tag = VIEWS[String(this._config.style || "tecnico").toLowerCase()] || VIEWS.tecnico;
      if (!this._inner || this._inner.localName !== tag) {
        if (this._inner) this._inner.remove();
        this._inner = document.createElement(tag);
        this.appendChild(this._inner);
      }
      this._inner.setConfig(this._config);
      if (this._hass) this._inner.hass = this._hass;
    }

    set hass(hass) {
      this._hass = hass;
      if (this._inner) this._inner.hass = hass;
    }

    getCardSize() {
      return this._inner?.getCardSize?.() ?? 7;
    }
  }

  // =====================================================================
  //  Editor visuale (si apre dal selettore delle card, senza YAML)
  // =====================================================================
  const EDITOR_TEXT = {
    it: { entity: "Stufa (entità climate)", style: "Stile", name: "Titolo (facoltativo)", show_water: "Mostra la temperatura acqua", confirm: "Chiedi conferma su accendi/spegni", show_image: "Miniatura stufa nell'intestazione (stile tecnico)", tecnico: "Tecnico (pannello scuro)", classico: "Classico (stufa disegnata, segue il tema)", moderno: "Moderno (anello della temperatura, segue il tema)", vintage: "Vintage (quadrante in ottone e legno)", ghisa: "Ghisa (stufa d'epoca con manometri)" },
    en: { entity: "Stove (climate entity)", style: "Style", name: "Title (optional)", show_water: "Show water temperature", confirm: "Ask confirmation before on/off", show_image: "Stove thumbnail in the header (tech style)", tecnico: "Tech (dark panel)", classico: "Classic (drawn stove, follows theme)", moderno: "Modern (temperature ring, follows theme)", vintage: "Vintage (brass dial on wood)", ghisa: "Cast iron (period stove with gauges)" },
  };

  class WinetCardEditor extends HTMLElement {
    setConfig(config) {
      this._config = config || {};
      this._render();
    }

    set hass(hass) {
      this._hass = hass;
      if (this._form) this._form.hass = hass;
    }

    _txt() {
      return EDITOR_TEXT[(this._hass?.language || "en").slice(0, 2)] || EDITOR_TEXT.en;
    }

    _render() {
      const t = this._txt();
      if (!this._form) {
        this._form = document.createElement("ha-form");
        this._form.addEventListener("value-changed", (ev) => {
          ev.stopPropagation();
          const value = { ...ev.detail.value };
          Object.keys(value).forEach((k) => (value[k] === "" || value[k] === undefined) && delete value[k]);
          this._config = value;
          this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: value }, bubbles: true, composed: true }));
        });
        this.appendChild(this._form);
      }
      const t2 = this._txt();
      this._form.hass = this._hass;
      this._form.computeLabel = (schema) => t2[schema.name] || schema.name;
      this._form.schema = [
        { name: "entity", selector: { entity: { domain: "climate", integration: "winet" } } },
        { name: "style", selector: { select: { mode: "dropdown", options: [{ value: "tecnico", label: t.tecnico }, { value: "classico", label: t.classico }, { value: "moderno", label: t.moderno }, { value: "vintage", label: t.vintage }, { value: "ghisa", label: t.ghisa }] } } },
        { name: "name", selector: { text: {} } },
        { name: "show_water", selector: { boolean: {} } },
        { name: "confirm", selector: { boolean: {} } },
        { name: "show_image", selector: { boolean: {} } },
      ];
      this._form.data = { style: "tecnico", show_water: true, confirm: true, show_image: false, ...this._config };
    }
  }

  if (!customElements.get("winet-card-tech")) customElements.define("winet-card-tech", WinetTechCard);
  if (!customElements.get("winet-card-classic")) customElements.define("winet-card-classic", WinetClassicCard);
  if (!customElements.get("winet-card-modern")) customElements.define("winet-card-modern", WinetModernCard);
  if (!customElements.get("winet-card-vintage")) customElements.define("winet-card-vintage", WinetVintageCard);
  if (!customElements.get("winet-card-ghisa")) customElements.define("winet-card-ghisa", WinetGhisaCard);
  if (!customElements.get("winet-card-editor")) customElements.define("winet-card-editor", WinetCardEditor);
  if (!customElements.get("winet-card")) customElements.define("winet-card", WinetCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "winet-card",
    name: "WINET",
    description: "Card per stufe WINET / Stufasmart: stile tecnico o classico con stufa animata, senza dipendenze",
    preview: true,
  });
})();
