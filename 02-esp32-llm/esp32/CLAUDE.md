# ESP32 demo – príkazy cez HTTP/JSON (SPŠ mentoring)
- PlatformIO, env `esp32dev`, kód v `src/main.cpp` · Build: `pio run` · Simulácia: Wokwi (`diagram.json`)
- Zapojenie: DHT22 pin 15, relé pin 26, LED „ventilátor“ pin 27, servo pin 18
- API: `GET /stav`, `POST /prikaz` (JSON). Protokol musí sedieť s `../python/validacia.py`
- Každý príkaz validuj na zariadení (whitelist akcií, rozsahy) – nikdy never vstupu zo siete
- Komentáre a výpisy po slovensky bez diakritiky
