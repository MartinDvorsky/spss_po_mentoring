"""Spolocne veci pre LLM: model, nastroje (function calling) a MOCK klient.

MOCK = falosny "LLM", ktory rozumie par vetam cez regex. Vracia odpovede
v ROVNAKOM tvare ako skutocne Claude API (content bloky, stop_reason),
takze zvysok kodu (validacia, ESP32) bezi uplne rovnako. Pouzije sa,
ked nie je nastaveny ANTHROPIC_API_KEY alebo pri prepinaci --mock.
"""
import json
import os
import re
import unicodedata
from types import SimpleNamespace

MODEL = os.environ.get("CLAUDE_MODEL", "claude-opus-5-5")

SYSTEM = (
    "Ovladas sklenik so senzorom DHT22 (teplota, vlhkost), ventilatorom na rele "
    "a servom, ktore otvara okno (0 = zatvorene, 90 = otvorene). "
    "Na vsetko pouzi nastroje, nic si nevymyslaj – hodnoty senzorov zisti cez citaj_senzory. "
    "Ak pouzivatel chce reakciu na podmienku (napr. 'nad 25 stupnov zapni ventilator'), "
    "pouzi nastav_pravidlo – ESP32 ho potom vyhodnocuje samo. "
    "Ak nastroj vrati chybu, povedz to pouzivatelovi. Odpovedaj strucne po slovensky."
)

# Kazdy nastroj = jedna funkcia, ktoru moze model "zavolat".
# strict + additionalProperties: false => model musi dodrzat schemu.
NASTROJE = [
    {
        "name": "citaj_senzory",
        "description": "Vrati aktualnu teplotu (C), vlhkost (%), stav ventilatora, uhol serva a aktivne pravidlo.",
        "strict": True,
        "input_schema": {"type": "object", "properties": {}, "required": [], "additionalProperties": False},
    },
    {
        "name": "nastav_rele",
        "description": "Rucne zapne alebo vypne ventilator (rele). Zrusi aktivne pravidlo.",
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {"stav": {"type": "boolean", "description": "true = zapnut, false = vypnut"}},
            "required": ["stav"],
            "additionalProperties": False,
        },
    },
    {
        "name": "nastav_servo",
        "description": "Natoci servo okna na uhol 0 az 180 stupnov (0 = zatvorene, 90 = otvorene).",
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {"uhol": {"type": "integer", "description": "uhol v stupnoch, 0 az 180"}},
            "required": ["uhol"],
            "additionalProperties": False,
        },
    },
    {
        "name": "nastav_pravidlo",
        "description": "Nastavi pravidlo na ESP32: ked senzor prekroci prah, ventilator sa zapne, pod prahom sa vypne.",
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {
                "senzor": {"type": "string", "enum": ["teplota", "vlhkost"]},
                "prah": {"type": "number", "description": "teplota 0 az 50 C, vlhkost 10 az 95 %"},
            },
            "required": ["senzor", "prah"],
            "additionalProperties": False,
        },
    },
    {
        "name": "zrus_pravidlo",
        "description": "Zrusi aktivne pravidlo (ventilator ostane v aktualnom stave).",
        "strict": True,
        "input_schema": {"type": "object", "properties": {}, "required": [], "additionalProperties": False},
    },
]


def nastroj_na_prikaz(meno: str, vstup: dict) -> dict:
    """Prelozi volanie nastroja na JSON prikaz pre ESP32 (protokol z main.cpp)."""
    if meno == "nastav_rele":
        return {"akcia": "rele", "stav": vstup.get("stav")}
    if meno == "nastav_servo":
        return {"akcia": "servo", "uhol": vstup.get("uhol")}
    if meno == "nastav_pravidlo":
        return {"akcia": "pravidlo", "senzor": vstup.get("senzor"), "prah": vstup.get("prah")}
    if meno == "zrus_pravidlo":
        return {"akcia": "zrus_pravidlo"}
    raise ValueError(f"neznamy nastroj: {meno}")


def vykonaj_nastroj(esp, meno: str, vstup: dict) -> str:
    """Spusti nastroj na ESP32 a vrati vysledok ako text (JSON) pre model."""
    if meno == "citaj_senzory":
        return json.dumps(esp.stav(), ensure_ascii=False)
    return json.dumps(esp.posli(nastroj_na_prikaz(meno, vstup)), ensure_ascii=False)


def vytvor_klienta(mock: bool = False):
    if mock or not os.environ.get("ANTHROPIC_API_KEY"):
        if not mock:
            print("[MOCK] ANTHROPIC_API_KEY nie je nastaveny – pouzivam falosny LLM (len par viet).")
        return MockKlient()
    import anthropic

    return anthropic.Anthropic()


# ---------------------------------------------------------------- MOCK ----

def _bez_diakritiky(text: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", text.lower()) if unicodedata.category(c) != "Mn")


def rozparsuj(text: str) -> list:
    """Velmi hlupe 'pochopenie' vety -> zoznam (nastroj, vstup). Len na ukazku!"""
    t = _bez_diakritiky(text)
    cislo = re.search(r"-?\d+(?:[.,]\d+)?", t)
    n = float(cislo.group().replace(",", ".")) if cislo else None
    volania = []

    if "zrus" in t and "pravidl" in t:
        volania.append(("zrus_pravidlo", {}))
    elif re.search(r"\bnad\b|\bviac ako\b|\bprekroci", t) and n is not None:
        senzor = "vlhkost" if "vlhk" in t else "teplota"
        volania.append(("nastav_pravidlo", {"senzor": senzor, "prah": n}))
    elif re.search(r"ventil|rele", t) and re.search(r"zapn|zapni|spust", t):
        volania.append(("nastav_rele", {"stav": True}))
    elif re.search(r"ventil|rele", t) and re.search(r"vypn|vypni|zastav", t):
        volania.append(("nastav_rele", {"stav": False}))

    if re.search(r"serv|okn|natoc|otoc", t):
        if n is not None and not volania:
            volania.append(("nastav_servo", {"uhol": int(n)}))
        elif re.search(r"zatvor|zavri", t):
            volania.append(("nastav_servo", {"uhol": 0}))
        elif "otvor" in t:
            volania.append(("nastav_servo", {"uhol": 90}))

    if re.search(r"teplot|vlhk|stav|kolko|aka je|ake je", t) and not volania:
        volania.append(("citaj_senzory", {}))
    return volania


def _blok_text(text):
    return SimpleNamespace(type="text", text=text)


class _MockMessages:
    def __init__(self):
        self._id = 0

    def create(self, *, messages, output_config=None, **_):
        posledna = messages[-1]["content"]

        # krok 2: strukturovany vystup -> vratime JSON text v tvare schemy
        if output_config and "format" in output_config:
            volania = rozparsuj(posledna)
            prikaz = {"akcia": "nerozumiem", "stav": None, "uhol": None, "senzor": None, "prah": None}
            if volania and volania[0][0] != "citaj_senzory":
                prikaz.update(nastroj_na_prikaz(*volania[0]))
            return SimpleNamespace(content=[_blok_text(json.dumps(prikaz))], stop_reason="end_turn")

        # krok 3: po vysledkoch nastrojov napiseme zhrnutie
        if isinstance(posledna, list):
            casti = []
            for r in posledna:
                stav = "CHYBA: " if r.get("is_error") else ""
                casti.append(stav + r["content"])
            return SimpleNamespace(content=[_blok_text("[MOCK] Hotovo. " + " | ".join(casti))], stop_reason="end_turn")

        volania = rozparsuj(posledna)
        if not volania:
            return SimpleNamespace(
                content=[_blok_text("[MOCK] Nerozumiem. Skus napr. 'nad 25 stupnov zapni ventilator', "
                                    "'otvor okno', 'aka je teplota?' (alebo nastav ANTHROPIC_API_KEY).")],
                stop_reason="end_turn",
            )
        bloky = [_blok_text("[MOCK] Volam nastroje.")]
        for meno, vstup in volania:
            self._id += 1
            bloky.append(SimpleNamespace(type="tool_use", id=f"mock_{self._id}", name=meno, input=vstup))
        return SimpleNamespace(content=bloky, stop_reason="tool_use")


class MockKlient:
    def __init__(self):
        self.messages = _MockMessages()
