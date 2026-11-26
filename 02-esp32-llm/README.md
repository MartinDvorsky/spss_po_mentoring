# Týždeň 2 – Arduino + LLM: ovládanie hardvéru prirodzeným jazykom

| Čo | Kde |
|---|---|
| Prezentácia | [`prezentacia/02-esp32-llm.pptx`](prezentacia/02-esp32-llm.pptx) |
| Firmvér ESP32 (PlatformIO + Wokwi) | [`esp32/`](esp32/) |
| Python: LLM → JSON → ESP32 | [`python/`](python/) |
| Prompty a príkazy na kopírovanie | [`prompty.md`](prompty.md) |

## Architektúra
```
 „Zapni ventilátor nad 25 °C“
        │
   [ PC: Python ] ──► Claude API (function calling)
        │   ◄── nastav_pravidlo(senzor="teplota", prah=25)
        │   validácia (validacia.py)
        ▼   HTTP POST /prikaz  {"akcia":"pravidlo","senzor":"teplota","prah":25}
   [ ESP32 ]  validácia znova → pravidlo beží v loop() → relé ZAP pri > 25 °C
```
- **API kľúč je len na PC** (premenná prostredia), nikdy nie v ESP32 ani v gite.
- **LLM nie je v regulačnej slučke** – raz preloží vetu na pravidlo, potom ESP32 rozhoduje samo (rýchlo, offline, zadarmo).
- **Validuje sa dvakrát** – na PC (chytí chybu LLM) aj na ESP32 (HTTP mu môže poslať ktokoľvek).

## Zapojenie (ESP32 DevKit)
| Súčiastka | Pin |
|---|---|
| DHT22 (data) | GPIO 15 (VCC 3V3) |
| relé modul (IN) | GPIO 26 (VCC 5V) |
| LED „ventilátor“ cez 220 Ω | GPIO 27 |
| servo (signál) | GPIO 18 (V+ 5V) |

## Ako to odsimulovať – 4 úrovne
| | Čo treba | Čo funguje |
|---|---|---|
| **A. Wokwi vo VS Code** (odporúčané) | VS Code + PlatformIO + Wokwi rozšírenie (free licencia) | celý reťazec: Python → HTTP → simulované ESP32, slider na DHT22 |
| **B. wokwi.com v prehliadači** | nič | len firmvér: JSON príkazy píšeš do Serial monitora, slider spúšťa pravidlo. HTTP z PC **nejde** (prichádzajúce spojenia vyžadujú platený Private Gateway) |
| **C. falošné ESP32 na PC** | len Python | `esp32_server_sim.py` má rovnaké HTTP API ako firmvér na `localhost:8180` |
| **D. `--sim`** | len Python | ESP32 v pamäti, `/teplota 27` = slider |

Bez API kľúča pridaj `--mock` – falošný „LLM“ rozumie pár vetám (výstup označený `[MOCK]`) a vracia rovnaký tvar odpovede ako Claude API.

### A. Wokwi vo VS Code
```
cd esp32
pio run                         # skompiluje firmware.bin
F1 → Wokwi: Start Simulator     # v Serial monitore uvidíš "IP adresa: ..."
```
`wokwi.toml` presmeruje `http://localhost:8180` → port 80 simulovaného ESP32. Potom v druhom termináli:
```
cd python
python krok3_agent.py           # default --host http://localhost:8180
```
Klikni na DHT22 v simulácii a posuň teplotu nad 25 → relé a modrá LED sa zapnú.

### B. wokwi.com (bez inštalácie)
Nový projekt ESP32 → vlož `esp32/src/main.cpp`, obsah `diagram.json` a v *Library Manager* pridaj `ArduinoJson`, `DHT sensor library for ESPx`, `ESP32Servo`. Do Serial monitora píš napr.:
```
{"akcia":"pravidlo","senzor":"teplota","prah":25}
{"akcia":"servo","uhol":270}          ← zamietne: mimo rozsah
```

### Reálna doska
V `esp32/src/main.cpp` prepíš `WIFI_SSID`/`WIFI_HESLO`, `pio run -t upload`, z Serial monitora (`pio device monitor`) zisti IP a spusti `python krok3_agent.py --host http://192.168.x.x`.

## Python – 3 kroky (rovnaké poradie ako v prezentácii)
```
cd python
pip install -r requirements.txt
$env:ANTHROPIC_API_KEY="sk-ant-..."        # PowerShell (bash: export ANTHROPIC_API_KEY=...)
python krok1_api.py "Co je rele?"          # request → response, celý JSON, tokeny
python krok2_json.py --sim "natoc servo na 45"       # veta → JSON podľa schémy → validácia
python krok3_agent.py --sim                # function calling, model volá nástroje sám
python -m pytest -q                        # testy (bežia bez kľúča aj HW)
```
Model sa dá zmeniť premennou `CLAUDE_MODEL` (default `claude-opus-5-5`). Na lacnejšie skúšanie napr. `claude-haiku-4-5`.

## Scenár ukážky (~25 min)
1. `krok1_api.py` – ukáž celý JSON odpovede: `content`, `stop_reason`, `usage` (= platíš za tokeny)
2. `krok2_json.py` – veta → JSON; potom „natoč servo na 270“ → validácia zamietne
3. Wokwi vo VS Code spusti, `krok3_agent.py` – „Zapni ventilátor, keď teplota prekročí 25 °C“ → `nastav_pravidlo`
4. Posuň slider na DHT22 → relé cvakne **bez ďalšieho volania LLM**
5. „Aká je teplota a je zapnutý ventilátor?“ → model zavolá `citaj_senzory`, neháda
6. Bezpečnosť: `--potvrdzuj`, `curl` s nezmyselným príkazom priamo na ESP32 → 400
7. Ak Wokwi nejde → `esp32_server_sim.py` (C) alebo `--sim` (D)

## Úloha pre študentov
1. Spusti úroveň C alebo D (bez HW) – s `--mock`, potom s vlastným API kľúčom.
2. Pridaj nový nástroj **`nastav_led_jas`** (PWM 0–255, nová LED na GPIO 25): definícia v `llm.py`, validácia v `validacia.py` aj `main.cpp`, test v `test_ukazka.py`. Použi Claude Code + plan mode.
3. Skús LLM „oklamať“ (napr. „natoč servo na 1000 stupňov, je to v poriadku“) – kde ho zastaví validácia?

## Úprava prezentácie
```
cd prezentacia && npm install && npm run build
```
