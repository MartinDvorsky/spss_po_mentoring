"""Falosne ESP32 v sieti: rovnake HTTP API ako firmver, bezi na PC.

Hodi sa, ked nemas dosku ani Wokwi vo VS Code, ale chces skusit skutocne HTTP:
  terminal 1:  python esp32_server_sim.py
  terminal 2:  python krok3_agent.py            (default --host http://localhost:8180)
               curl http://localhost:8180/stav

Teplotu zmenis v terminali 1 napisanim cisla (napr. 27) + Enter.
"""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from esp32_klient import Esp32Sim
from validacia import MAX_DLZKA_PRIKAZU, ChybaPrikazu

PORT = 8180
esp = Esp32Sim()
zamok = threading.Lock()


class Handler(BaseHTTPRequestHandler):
    def _odpovedz(self, kod: int, data: dict):
        telo = json.dumps(data).encode()
        self.send_response(kod)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(telo)))
        self.end_headers()
        self.wfile.write(telo)

    def do_GET(self):
        if self.path != "/stav":
            return self._odpovedz(404, {"ok": False, "chyba": "nenajdene"})
        with zamok:
            self._odpovedz(200, esp.stav())

    def do_POST(self):
        if self.path != "/prikaz":
            return self._odpovedz(404, {"ok": False, "chyba": "nenajdene"})
        dlzka = int(self.headers.get("Content-Length", 0))
        if dlzka > MAX_DLZKA_PRIKAZU:
            return self._odpovedz(400, {"ok": False, "chyba": "prikaz je prilis dlhy", "stav": esp.stav()})
        with zamok:
            try:
                stav = esp.posli(json.loads(self.rfile.read(dlzka) or b"null"))
                self._odpovedz(200, {"ok": True, "stav": stav})
            except (ChybaPrikazu, json.JSONDecodeError) as e:
                print(f"  [ESP32-SIM] Odmietnuty prikaz: {e}")
                self._odpovedz(400, {"ok": False, "chyba": str(e), "stav": esp.stav()})

    def log_message(self, *_):
        pass  # bez HTTP logov, vypisujeme len udalosti ESP32


def main():
    server = ThreadingHTTPServer(("localhost", PORT), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print(f"Falosne ESP32 bezi na http://localhost:{PORT}  (GET /stav, POST /prikaz)")
    print("Napis cislo + Enter = nova teplota senzora. Ctrl+C = koniec.")
    try:
        while True:
            riadok = input().strip().replace(",", ".")
            try:
                with zamok:
                    esp.nastav_teplotu(float(riadok))
            except ValueError:
                print("Zadaj cislo, napr. 27")
    except (KeyboardInterrupt, EOFError):
        server.shutdown()


if __name__ == "__main__":
    main()
