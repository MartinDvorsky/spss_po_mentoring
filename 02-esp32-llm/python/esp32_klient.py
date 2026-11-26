"""Spojenie s ESP32: skutocne (HTTP) alebo simulovane (bez hardveru).

Obe triedy maju rovnake rozhranie:  stav() -> dict,  posli(prikaz) -> dict
"""
import requests

from validacia import ChybaPrikazu, over

HYSTEREZA = 0.5


class Esp32Http:
    """ESP32 v sieti (realna doska) alebo vo Wokwi cez port-forward localhost:8180."""

    def __init__(self, host: str = "http://localhost:8180", timeout: float = 5.0):
        self.host = host.rstrip("/")
        self.timeout = timeout

    def stav(self) -> dict:
        r = requests.get(f"{self.host}/stav", timeout=self.timeout)
        r.raise_for_status()
        return r.json()

    def posli(self, prikaz: dict) -> dict:
        over(prikaz)  # zly prikaz ani neodosleme
        r = requests.post(f"{self.host}/prikaz", json=prikaz, timeout=self.timeout)
        data = r.json()
        if not data.get("ok"):
            raise ChybaPrikazu(f"ESP32 odmietlo prikaz: {data.get('chyba')}")
        return data["stav"]


class Esp32Sim:
    """Softverova kopia firmveru – spravanie ako src/main.cpp, len bez dosky.

    Teplotu menis rucne (ako slider na DHT22 vo Wokwi):  sim.nastav_teplotu(27)
    """

    def __init__(self, teplota: float = 23.0, vlhkost: float = 45.0):
        self.teplota = teplota
        self.vlhkost = vlhkost
        self.rele = False
        self.servo = 0
        self.pravidlo = None  # {"senzor": "teplota", "prah": 25}
        self.log = []

    def _vypis(self, text: str):
        self.log.append(text)
        print(f"  [ESP32-SIM] {text}")

    def _nastav_rele(self, zapni: bool):
        if zapni != self.rele:
            self.rele = zapni
            self._vypis(f"Ventilator: {'ZAP' if zapni else 'VYP'}")

    def _vyhodnot_pravidlo(self):
        if not self.pravidlo:
            return
        hodnota = self.teplota if self.pravidlo["senzor"] == "teplota" else self.vlhkost
        if hodnota > self.pravidlo["prah"]:
            self._nastav_rele(True)
        elif hodnota < self.pravidlo["prah"] - HYSTEREZA:
            self._nastav_rele(False)

    def nastav_teplotu(self, teplota: float):
        self.teplota = teplota
        self._vypis(f"Teplota zmenena na {teplota} C")
        self._vyhodnot_pravidlo()

    def stav(self) -> dict:
        return {
            "teplota": self.teplota,
            "vlhkost": self.vlhkost,
            "rele": self.rele,
            "servo": self.servo,
            "pravidlo": dict(self.pravidlo) if self.pravidlo else None,
        }

    def posli(self, prikaz: dict) -> dict:
        over(prikaz)
        akcia = prikaz["akcia"]
        if akcia == "rele":
            if self.pravidlo:
                self.pravidlo = None
                self._vypis("Pravidlo zrusene (rucne ovladanie)")
            self._nastav_rele(prikaz["stav"])
        elif akcia == "servo":
            self.servo = prikaz["uhol"]
            self._vypis(f"Servo: {self.servo} st.")
        elif akcia == "pravidlo":
            self.pravidlo = {"senzor": prikaz["senzor"], "prah": prikaz["prah"]}
            self._vypis(f"Pravidlo: {prikaz['senzor']} nad {prikaz['prah']} -> ventilator ZAP")
            self._vyhodnot_pravidlo()
        elif akcia == "zrus_pravidlo":
            self.pravidlo = None
            self._vypis("Pravidlo zrusene")
        return self.stav()
