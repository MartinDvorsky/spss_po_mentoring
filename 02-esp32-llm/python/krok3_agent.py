"""Krok 3: function calling – LLM si sam vyberie, ktore nastroje zavola.

Spustenie:
  python krok3_agent.py --sim                          (bez hardveru)
  python krok3_agent.py --host http://localhost:8180   (Wokwi vo VS Code / IP realnej dosky)
  python krok3_agent.py --sim --mock                   (bez hardveru aj bez API kluca)
  python krok3_agent.py --sim --potvrdzuj              (kazdu akciu musis potvrdit)

V --sim rezime:  /teplota 27  = zmen teplotu (ako slider na DHT22 vo Wokwi)
"""
import argparse
import json

import requests

from esp32_klient import Esp32Http, Esp32Sim
from llm import MODEL, NASTROJE, SYSTEM, vykonaj_nastroj, vytvor_klienta
from validacia import ChybaPrikazu

MAX_KOL = 8  # limit: agent nesmie volat nastroje donekonecna


def odpovedz(klient, esp, historia: list, text: str, potvrdzuj: bool = False) -> str:
    historia.append({"role": "user", "content": text})
    for _ in range(MAX_KOL):
        odpoved = klient.messages.create(
            model=MODEL,
            max_tokens=16000,
            system=SYSTEM,
            tools=NASTROJE,
            output_config={"effort": "low"},
            messages=historia,
        )
        # do historie ide CELY obsah odpovede (aj tool_use bloky), nie len text
        historia.append({"role": "assistant", "content": odpoved.content})

        if odpoved.stop_reason != "tool_use":
            if odpoved.stop_reason == "refusal":
                return "(model odmietol poziadavku)"
            return "".join(b.text for b in odpoved.content if b.type == "text")

        vysledky = []
        for blok in odpoved.content:
            if blok.type != "tool_use":
                continue
            print(f"  -> {blok.name}({json.dumps(blok.input, ensure_ascii=False)})")
            if potvrdzuj and blok.name != "citaj_senzory" and input("     Vykonat? [a/n] ").strip().lower() != "a":
                vysledky.append({"type": "tool_result", "tool_use_id": blok.id,
                                 "content": "pouzivatel akciu zamietol", "is_error": True})
                continue
            try:
                vysledok = vykonaj_nastroj(esp, blok.name, blok.input)
                vysledky.append({"type": "tool_result", "tool_use_id": blok.id, "content": vysledok})
            except ChybaPrikazu as e:
                print(f"     ZAMIETNUTE: {e}")
                vysledky.append({"type": "tool_result", "tool_use_id": blok.id, "content": str(e), "is_error": True})
            except requests.RequestException as e:
                print(f"     ESP32 NEDOSTUPNE: {e}")
                vysledky.append({"type": "tool_result", "tool_use_id": blok.id,
                                 "content": "ESP32 neodpoveda", "is_error": True})
        # vsetky vysledky naraz v jednej sprave
        historia.append({"role": "user", "content": vysledky})
    return "(prekroceny limit volani nastrojov)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sim", action="store_true", help="simulovane ESP32 (bez hardveru)")
    ap.add_argument("--host", default="http://localhost:8180", help="adresa ESP32 (Wokwi: localhost:8180)")
    ap.add_argument("--mock", action="store_true", help="falosny LLM, netreba API kluc")
    ap.add_argument("--potvrdzuj", action="store_true", help="pred kazdou akciou sa opytaj")
    args = ap.parse_args()

    klient = vytvor_klienta(args.mock)
    esp = Esp32Sim() if args.sim else Esp32Http(args.host)
    historia = []
    print("Pis po slovensky (koniec = Ctrl+C). Napr.: Zapni ventilator, ked teplota prekroci 25 stupnov.")
    if args.sim:
        print("Simulacia: /teplota 27 = zmen teplotu senzora")
    while True:
        try:
            text = input("\nTy: ").strip()
        except (KeyboardInterrupt, EOFError):
            break
        if not text:
            continue
        if args.sim and text.startswith("/teplota"):
            esp.nastav_teplotu(float(text.split()[1]))
            continue
        print(f"AI: {odpovedz(klient, esp, historia, text, args.potvrdzuj)}")


if __name__ == "__main__":
    main()
