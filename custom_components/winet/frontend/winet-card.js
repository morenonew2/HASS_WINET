/* WINET card - due stili ("tecnico" e "classico"), nessuna dipendenza esterna.
 * Servita e registrata automaticamente dall'integrazione WINET.
 *
 *   type: custom:winet-card
 *   entity: climate.winet          # opzionale: senza, usa la prima stufa WINET
 *   style: tecnico                 # tecnico (default) | classico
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
  //  Elemento principale: sceglie lo stile in base a `style:`
  // =====================================================================
  const VIEWS = { tecnico: "winet-card-tech", tech: "winet-card-tech", classico: "winet-card-classic", classic: "winet-card-classic" };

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
    it: { entity: "Stufa (entità climate)", style: "Stile", name: "Titolo (facoltativo)", show_water: "Mostra la temperatura acqua", confirm: "Chiedi conferma su accendi/spegni", show_image: "Miniatura stufa nell'intestazione (stile tecnico)", tecnico: "Tecnico (pannello scuro)", classico: "Classico (stufa disegnata, segue il tema)" },
    en: { entity: "Stove (climate entity)", style: "Style", name: "Title (optional)", show_water: "Show water temperature", confirm: "Ask confirmation before on/off", show_image: "Stove thumbnail in the header (tech style)", tecnico: "Tech (dark panel)", classico: "Classic (drawn stove, follows theme)" },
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
        { name: "style", selector: { select: { mode: "dropdown", options: [{ value: "tecnico", label: t.tecnico }, { value: "classico", label: t.classico }] } } },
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
