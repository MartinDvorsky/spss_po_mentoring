# Python most PC ↔ LLM ↔ ESP32 (SPŠ mentoring)
- Python 3.10+, `pip install -r requirements.txt` · Testy: `python -m pytest -q`
- `krok1_api.py` request/response · `krok2_json.py` štruktúrovaný výstup · `krok3_agent.py` function calling
- `--sim` = ESP32 v pamäti, `esp32_server_sim.py` = falošné ESP32 na localhost:8180, `--mock` = bez API kľúča
- Protokol príkazov a limity sú vo `validacia.py` – musia sedieť s `../esp32/src/main.cpp`
- Výpisy po slovensky bez diakritiky; po každej zmene spusti testy
