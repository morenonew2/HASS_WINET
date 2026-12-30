# WINET per Home Assistant

🇬🇧 [English](README.md) · 🇮🇹 **Italiano**

[![Marketplace](https://img.shields.io/badge/Marketplace-HACS-41BDF5.svg?style=flat-square)](https://hacs.xyz)
[![Release](https://img.shields.io/github/v/release/morenonew2/HASS_WINET?style=flat-square)](https://github.com/morenonew2/HASS_WINET/releases)
[![Validate](https://img.shields.io/github/actions/workflow/status/morenonew2/HASS_WINET/validate.yml?style=flat-square&label=validate)](https://github.com/morenonew2/HASS_WINET/actions)

Integrazione per **stufe a pellet WINET** ([Stufasmart](http://stufasmart.it/)): controlla accensione, temperatura e potenza da Home Assistant, **in locale** (indirizzo IP della scheda) oppure tramite il **cloud WINET** (chiave API).

Include una **card dedicata** con cinque stili (tecnico, classico, moderno, vintage, ghisa), che l'integrazione registra da sola: **nessuna dipendenza**, niente risorse da aggiungere a mano.

<p align="center">
  <img src="https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-locale.png" alt="Card WINET, collegamento locale" width="300">
  &nbsp;&nbsp;
  <img src="https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-cloud.png" alt="Card WINET, collegamento cloud" width="300">
</p>
<p align="center"><sub>Anteprime con dati di esempio: a sinistra collegamento locale, a destra cloud.</sub></p>

## Caratteristiche

- **Due modalità di collegamento**: locale (API HTTP della scheda) o cloud (`ws.cloudwinet.it`).
- **Termostato** (`climate`) con temperatura ambiente e temperatura impostata (10–40 °C).
- **Interruttore** di accensione e spegnimento.
- **Potenza** regolabile, con il livello massimo scelto dalle opzioni (1–9).
- **Sensori**: stato, potenza, temperatura aria e, in locale, acqua, fumi e giri dell'estrattore.
- **Card `custom:winet-card`** inclusa, con colori diversi per ogni stato, quadrante a tacche, potenza a segmenti e telemetria.
- Configurazione da interfaccia grafica, interfaccia in **italiano** e **inglese**.

## Installazione

L'integrazione è nel **Marketplace** di Home Assistant (si chiamava **HACS** prima di Home Assistant 2026.11): non devi aggiungere nessun repository personalizzato.

- **Home Assistant 2026.11 o successivo:** il Marketplace è già integrato. Apri **Impostazioni → Marketplace**, cerca **WINET (Stufasmart)** e installa.
- **Versioni precedenti:** serve [HACS](https://hacs.xyz) installato. Cerca **WINET (Stufasmart)** in HACS e premi **Scarica**.

Oppure usa il pulsante:

[![Apri il repository nel Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=morenonew2&repository=HASS_WINET&category=integration)

Poi **riavvia Home Assistant** se richiesto, vai in **Impostazioni → Dispositivi e servizi → Aggiungi integrazione** e cerca **WINET**.

## Configurazione

All'aggiunta scegli come è collegata la stufa.

| Modalità | Cosa ti serve | Note |
|---|---|---|
| **Locale** | L'indirizzo IP della scheda WINET | La stufa deve rispondere da Home Assistant. Conviene riservare l'IP nel router, così non cambia. |
| **Cloud** | La chiave API della tua stufa nel cloud WINET ([dove trovarla](#dove-trovare-la-chiave-api-cloud)) | Funziona anche fuori dalla rete di casa. |

Nelle opzioni dell'integrazione (**Configura**) puoi impostare la **potenza massima selezionabile** (1–9). Dipende dal modello: molte stufe arrivano a 4, altre a 9.

### Dove trovare la chiave API cloud

La chiave API la mette a disposizione il servizio cloud WINET, nell'applicazione web collegata al tuo account.

1. Accedi su [www.cloudwinet.it](https://www.cloudwinet.it) con lo stesso account (gratuito) che usi per la stufa nell'app **WiNET+**. Se non ce l'hai, crealo e aggiungi il modulo con il suo numero seriale o MAC, scritti sull'etichetta del modulo.
2. Nella pagina con l'**elenco dei dispositivi**, clicca sul **nome della tua stufa**.
3. Nella pagina che si apre trovi la **chiave API** (una stringa lunga di lettere e numeri). Copiala.
4. In Home Assistant: **Impostazioni → Dispositivi e servizi → Aggiungi integrazione → WINET → Cloud** e incolla la chiave. Il campo è nascosto, come una password.

La chiave dà accesso ai comandi della stufa: non condividerla né pubblicarla. Dove si trova è indicato nella [documentazione Stufasmart sui servizi API](https://stufasmart.it/documentazione-tecnica/servizi-api/).

## Entità

| Entità | Locale | Cloud | Descrizione |
|---|:---:|:---:|---|
| `climate` (nome del dispositivo) | ✅ | ✅ | Temperatura ambiente e impostata, accensione e spegnimento |
| `switch` Accensione | ✅ | ✅ | Acceso per *acceso*, *attesa fiamma* e *stand-by* |
| `number` Potenza | ✅ | ✅ | Livello di potenza, da 1 al massimo scelto |
| `number` Temperatura acqua | ✅ | – | Temperatura acqua impostata (40–80 °C) |
| `sensor` Stato | ✅ | ✅ | Stato della stufa (vedi sotto) |
| `sensor` Potenza impostata | ✅ | ✅ | Livello di potenza attuale |
| `sensor` Temperatura aria / impostata | ✅ | ✅ | Ambiente e obiettivo |
| `sensor` Temperatura acqua / impostata | ✅ | – | Solo stufe con circuito acqua |
| `sensor` Temperatura fumi | ✅ | – | |
| `sensor` Giri estrattore fumi | ✅ | – | |
| `sensor` Descrizione stato | ✅ | – | Testo diagnostico della scheda |

Gli id delle entità dipendono dal nome del dispositivo (per esempio `sensor.winet_cloud_stato`). Li trovi in **Impostazioni → Dispositivi e servizi → WINET**.

## Stati

![Stati della stufa](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/stati.png)

Il sensore **Stato** usa gli stessi valori nelle due modalità:

| Stato | Colore | Locale | Cloud |
|---|---|:---:|:---:|
| Spento | grigio | 0 | 0 |
| Attesa fiamma | giallo | – | 1, 2 |
| Acceso | arancio | 1 | 3, 4 |
| Stand-by | azzurro | – | 5 |
| Pulizia finale | verde acqua | 2 | 6 |
| Pulizia braciere | verde acqua | – | 7 |
| Allarme | rosso | 3 | 8, 9 |
| Non gestito | grigio | 4 | – |
| Sconosciuto | grigio | altri | altri |

I numeri sono i codici restituiti dalla scheda o dal cloud.

## Card

La card è inclusa e si registra da sola. Aggiungila dalla dashboard con **Aggiungi scheda → WINET**: si apre l'editor visuale, dove scegli stufa, **stile** e opzioni senza scrivere YAML.

### Cinque stili

Si sceglie dall'editor visuale, o con `style:` da YAML.

| `style: classico` | `style: tecnico` (default) |
|---|---|
| ![Stile classico](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-classico.png) | ![Stile tecnico](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-locale.png) |
| Segue il tema chiaro/scuro di Home Assistant. Stufa a pellet disegnata, con fiamma animata che cambia con stato e potenza | Pannello scuro in stile HUD |

| `style: moderno` | `style: vintage` | `style: ghisa` |
|---|---|---|
| ![Stile moderno](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-moderno.png) | ![Stile vintage](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-vintage.png) | ![Stile ghisa](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/card-ghisa.png) |
| Anello della temperatura, minimale. Segue il tema chiaro/scuro | Quadrante analogico in ottone su legno, lampadine per la potenza | Stufa d'epoca in ghisa con fiamma animata, tubi dell'aria calda e manometri per aria, fumi, acqua ed estrattore, con termostato, selettore di potenza e interruttore d'epoca |

Nelle stufe disegnate (classico e ghisa) la fiamma si spegne a stufa ferma, è piccola in attesa fiamma e stand-by, cresce con la potenza e diventa un bagliore rosso in caso di allarme.

![Stati dello stile classico](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/stati-classico.png)

![Stati dello stile ghisa](https://raw.githubusercontent.com/morenonew2/HASS_WINET/main/docs/images/stati-ghisa.png)

Da YAML:

```yaml
type: custom:winet-card
style: classico
```

Se hai più di una stufa, indica quale:

```yaml
type: custom:winet-card
style: classico
entity: climate.winet_cloud
name: Stufa sala
```

| Opzione | Descrizione |
|---|---|
| `entity` | Entità `climate` della stufa. Facoltativa: senza, usa la prima stufa WINET trovata |
| `style` | `tecnico` (default), `classico`, `moderno`, `vintage` o `ghisa` |
| `name` | Titolo della card |
| `show_image` | `true` mostra la miniatura della stufa nell'intestazione (solo stile tecnico) |
| `show_water` | `false` nasconde la temperatura acqua |
| `confirm` | `false` toglie la conferma su accendi/spegni |

**Come si usa**
- **− / +** cambiano la temperatura impostata. Più click di fila partono come un'unica chiamata alla stufa.
- Toccando un **segmento di potenza** imposti subito quel livello.
- Toccando la temperatura, lo stato o un riquadro di telemetria si apre la finestra di Home Assistant con il **grafico storico**.
- **ACCENDI / SPEGNI** chiede conferma.

Dopo l'installazione, o dopo un aggiornamento, fai **CTRL-F5** nel browser per ricaricare la card.

## Esempio: avviso in caso di allarme

Crea un'automazione (sostituisci l'entità e il servizio di notifica con i tuoi):

```yaml
alias: Stufa in allarme
triggers:
  - trigger: state
    entity_id: sensor.winet_cloud_stato
    to: alarm
actions:
  - action: notify.mobile_app_telefono
    data:
      title: Stufa WINET
      message: La stufa è in allarme
```

## Risoluzione dei problemi

**"Impossibile comunicare con la stufa"**
In locale: apri `http://<IP-della-scheda>/api/global` dal browser di un PC nella stessa rete. Se non risponde, la scheda è spenta, scollegata dal Wi-Fi o ha cambiato indirizzo. Controlla l'IP nel router.

**"Chiave API non valida"** (cloud)
Controlla la chiave e riprova: deve essere quella associata alla tua stufa nel cloud WINET.

**La card non compare o dice "Custom element not found"**
1. Controlla nel Marketplace (o in HACS) che WINET sia installato e che Home Assistant sia stato riavviato.
2. Controlla che l'integrazione sia aggiunta in **Dispositivi e servizi**: la card si registra solo quando l'integrazione è attiva.
3. Apri `https://<tuo-home-assistant>/winet_static/winet-card.js`: deve mostrare codice JavaScript. Se dà *404*, l'integrazione non è partita.
4. Fai **CTRL-F5** sulla dashboard.

**Dopo un aggiornamento la card è vecchia**
Fai CTRL-F5. Se serve, svuota la cache del browser.

**Registri dettagliati**
Per cercare un errore, in **Impostazioni → Sistema → Registri** filtra per `winet`. Per più dettagli aggiungi a `configuration.yaml`:

```yaml
logger:
  logs:
    custom_components.winet: debug
```

### Si attiva il programmatore orario quando cambio la potenza

Su alcune schede (per esempio Micronova I023) la potenza viene letta come 128 + livello (129–133 per 1–5) quando il programmatore orario è spento, e l'integrazione la mostra da 1 a 5. Cambiando la potenza dall'API locale (`/api/power/N`, l'unico comando documentato da Stufasmart, valori 1–5) la scheda può però attivare il programmatore orario (`UT04 = on`): succede anche con l'app ufficiale se si scrive il valore semplice. La stufa varia comunque la potenza. Per spegnere il programmatore usa il pannello della stufa (`UT04 = off`). Il problema è nel comportamento della scheda e va segnalato a Stufasmart.

## Dal vecchio package YAML

Prima della versione 1.0.3 il repository conteneva un *package* YAML con una vista Lovelace da copiare a mano. Non è più mantenuto: con l'integrazione non servono più `rest`, `rest_command`, `input_*` né le automazioni del package. Se lo usi ancora, rimuovilo prima di aggiungere l'integrazione. Resta consultabile nella cronologia dei commit di questo repository.

## Note

Progetto non ufficiale, non affiliato a Stufasmart né a WINET. I nomi e i marchi appartengono ai rispettivi proprietari. Il collegamento cloud usa le API del servizio cloud WINET, che possono cambiare senza preavviso.

## Supporta il mio lavoro

[![paypal](https://www.paypalobjects.com/it_IT/i/btn/btn_donate_SM.gif)](https://paypal.me/mletardi)
