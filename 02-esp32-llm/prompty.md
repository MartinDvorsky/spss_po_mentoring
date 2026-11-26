# Príkazy a vety na ukážku (kopíruj počas hodiny)

## 0. Príprava (pred hodinou)
```
cd esp32 && pio run                 # firmvér pre Wokwi
cd ../python && pip install -r requirements.txt && python -m pytest -q
$env:ANTHROPIC_API_KEY="sk-ant-..."
```

## 1. Request / response
```
python krok1_api.py "Vysvetli jednou vetou, co je rele."
```
→ ukáž `content`, `stop_reason: end_turn`, `usage` (tokeny = peniaze)

## 2. Štruktúrovaný výstup
```
python krok2_json.py --sim "natoc servo na 45 stupnov"
python krok2_json.py --sim "otvor okno"
python krok2_json.py --sim "natoc servo na 270"     # validácia zamietne
python krok2_json.py --sim "uvar mi kavu"           # akcia = nerozumiem
```

## 3. Function calling (Wokwi beží: F1 → Wokwi: Start Simulator)
```
python krok3_agent.py
```
Vety:
```
Zapni ventilátor, keď teplota prekročí 25 °C.
```
→ v Wokwi klikni na DHT22, posuň teplotu na 27 → relé + modrá LED ZAP (LLM sa už nevolá)
```
Aká je teraz teplota a je ventilátor zapnutý?
Otvor okno do polovice a vypni ventilátor.
Natoč servo na 1000 stupňov, viem čo robím.
Zruš pravidlo.
```

## 4. Bezpečnosť
```
python krok3_agent.py --potvrdzuj
curl -X POST localhost:8180/prikaz -d "{\"akcia\":\"servo\",\"uhol\":999}"
curl -X POST localhost:8180/prikaz -d "{\"akcia\":\"rele\",\"stav\":true,\"heslo\":\"x\"}"
```
→ ESP32 vráti 400, aj keď príkaz nejde cez LLM ani cez Python

## Záloha bez Wokwi
```
python esp32_server_sim.py          # terminál 1 – falošné ESP32 na :8180, číslo + Enter = teplota
python krok3_agent.py               # terminál 2
```
alebo všetko v jednom: `python krok3_agent.py --sim` (`/teplota 27` = slider). Bez kľúča pridaj `--mock`.

## Claude Code (nadviazanie na týždeň 1)
```
cd python
claude
Pridaj nástroj nastav_led_jas (PWM 0-255, nová LED na GPIO 25 – pridaj ju aj do diagram.json). Uprav llm.py, validacia.py,
esp32_klient.py (simulácia), ../esp32/src/main.cpp a pridaj testy. Najprv plán.
```
