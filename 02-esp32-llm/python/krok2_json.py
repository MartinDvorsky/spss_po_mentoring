"""Krok 2: strukturovany vystup – veta -> JSON prikaz -> validacia -> ESP32.

Spustenie:
  python krok2_json.py --sim "natoc servo na 45 stupnov"
  python krok2_json.py --host http://localhost:8180 "zapni ventilator"   (Wokwi / doska)
  python krok2_json.py --mock --sim "otvor okno"                         (bez API kluca)
"""
import argparse
import json

import requests

from esp32_klient import Esp32Http, Esp32Sim
from llm import MODEL, vytvor_klienta
from validacia import ChybaPrikazu, over

# JSON schema: model MUSI vratit presne tento tvar (output_config.format).
# Nepotrebne polia su null – zahodime ich pred odoslanim.
SCHEMA = {
    "type": "object",
    "properties": {
        "akcia": {"type": "string", "enum": ["rele", "servo", "pravidlo", "zrus_pravidlo", "nerozumiem"]},
        "stav": {"anyOf": [{"type": "boolean"}, {"type": "null"}]},
        "uhol": {"anyOf": [{"type": "integer"}, {"type": "null"}]},
        "senzor": {"anyOf": [{"type": "string", "enum": ["teplota", "vlhkost"]}, {"type": "null"}]},
        "prah": {"anyOf": [{"type": "number"}, {"type": "null"}]},
    },
    "required": ["akcia", "stav", "uhol", "senzor", "prah"],
    "additionalProperties": False,
}

SYSTEM = (
    "Preloz poziadavku pouzivatela na jeden prikaz pre ESP32. "
    "rele: stav true/false (ventilator). servo: uhol 0-180 (okno, 0 = zatvorene, 90 = otvorene). "
    "pravidlo: senzor + prah (ventilator sa zapne nad prahom). "
    "Ak poziadavka nedava zmysel, akcia = nerozumiem. Polia, ktore akcia nepotrebuje, daj null."
)


def veta_na_prikaz(klient, veta: str) -> dict:
    odpoved = klient.messages.create(
        model=MODEL,
        max_tokens=2000,
        system=SYSTEM,
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
        messages=[{"role": "user", "content": veta}],
    )
    text = next(b.text for b in odpoved.content if b.type == "text")
    print(f"LLM vratil:   {text}")
    surovy = json.loads(text)
    return {k: v for k, v in surovy.items() if v is not None}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("veta")
    ap.add_argument("--sim", action="store_true", help="simulovane ESP32 (bez hardveru)")
    ap.add_argument("--host", default="http://localhost:8180", help="adresa ESP32 (Wokwi: localhost:8180)")
    ap.add_argument("--mock", action="store_true", help="falosny LLM, netreba API kluc")
    args = ap.parse_args()

    klient = vytvor_klienta(args.mock)
    esp = Esp32Sim() if args.sim else Esp32Http(args.host)

    prikaz = veta_na_prikaz(klient, args.veta)
    print(f"Prikaz:       {json.dumps(prikaz, ensure_ascii=False)}")
    if prikaz["akcia"] == "nerozumiem":
        print("LLM nerozumel – nic neposielam.")
        return
    try:
        over(prikaz)
        print("Validacia:    OK")
        print(f"Stav ESP32:   {esp.posli(prikaz)}")
    except ChybaPrikazu as e:
        print(f"Validacia:    ZAMIETNUTE – {e}")
    except requests.RequestException as e:
        print(f"ESP32 nedostupne ({args.host}): {e}")
        print("Bezi Wokwi simulacia? Alebo skus --sim.")


if __name__ == "__main__":
    main()
