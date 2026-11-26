"""Validacia prikazov pre ESP32 – rovnake pravidla ako v esp32/src/main.cpp.

Validujeme na OBOCH stranach:
- tu (PC), aby sme zly prikaz od LLM zachytili skor, ako odide do siete,
- na ESP32, lebo poslat HTTP request mu moze ktokolvek v sieti.
"""
import json

MAX_DLZKA_PRIKAZU = 200  # bajtov
PRAH_ROZSAH = {"teplota": (0, 50), "vlhkost": (10, 95)}
POVOLENE_KLUCE = {
    "rele": {"akcia", "stav"},
    "servo": {"akcia", "uhol"},
    "pravidlo": {"akcia", "senzor", "prah"},
    "zrus_pravidlo": {"akcia"},
}


class ChybaPrikazu(ValueError):
    """Prikaz nepresiel validaciou."""


def over(prikaz: dict) -> None:
    """Vyhodi ChybaPrikazu, ak prikaz nie je platny. Inak nic nevracia."""
    if not isinstance(prikaz, dict):
        raise ChybaPrikazu("ocakavam JSON objekt")
    if len(json.dumps(prikaz, separators=(",", ":"))) > MAX_DLZKA_PRIKAZU:
        raise ChybaPrikazu("prikaz je prilis dlhy")

    akcia = prikaz.get("akcia")
    if akcia not in POVOLENE_KLUCE:
        raise ChybaPrikazu(f"neznama akcia: {akcia!r}")
    navyse = set(prikaz) - POVOLENE_KLUCE[akcia]
    if navyse:
        raise ChybaPrikazu(f"nepovoleny kluc: {', '.join(sorted(navyse))}")

    if akcia == "rele":
        if not isinstance(prikaz.get("stav"), bool):
            raise ChybaPrikazu("'stav' musi byt true/false")

    elif akcia == "servo":
        uhol = prikaz.get("uhol")
        # bool je v Pythone podtrieda int – True by inak preslo ako 1
        if not isinstance(uhol, int) or isinstance(uhol, bool):
            raise ChybaPrikazu("'uhol' musi byt cele cislo")
        if not 0 <= uhol <= 180:
            raise ChybaPrikazu("'uhol' musi byt 0 az 180")

    elif akcia == "pravidlo":
        senzor = prikaz.get("senzor")
        if senzor not in PRAH_ROZSAH:
            raise ChybaPrikazu("'senzor' musi byt teplota alebo vlhkost")
        prah = prikaz.get("prah")
        if not isinstance(prah, (int, float)) or isinstance(prah, bool):
            raise ChybaPrikazu("'prah' musi byt cislo")
        lo, hi = PRAH_ROZSAH[senzor]
        if not lo <= prah <= hi:
            raise ChybaPrikazu(f"prah pre {senzor} musi byt {lo} az {hi}")
