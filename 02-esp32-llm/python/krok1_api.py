"""Krok 1: ako vyzera volanie LLM API – jeden request, jedna response.

Spustenie:  python krok1_api.py "Co je rele?"
Potrebuje:  ANTHROPIC_API_KEY (kluc z console.anthropic.com)
"""
import os
import sys

import anthropic

from llm import MODEL

if not os.environ.get("ANTHROPIC_API_KEY"):
    sys.exit("Nastav ANTHROPIC_API_KEY (PowerShell: $env:ANTHROPIC_API_KEY=\"sk-ant-...\"). "
             "Kluc NIKDY nedavaj do kodu ani na GitHub.")

otazka = sys.argv[1] if len(sys.argv) > 1 else "Vysvetli jednou vetou, co je rele."

klient = anthropic.Anthropic()  # kluc si vezme z ANTHROPIC_API_KEY
odpoved = klient.messages.create(
    model=MODEL,
    max_tokens=2000,
    output_config={"effort": "low"},  # jednoducha otazka -> malo premyslania, lacnejsie
    messages=[{"role": "user", "content": otazka}],
)

print("=== REQUEST ===")
print(f"model={MODEL}\nmessages=[{{role: user, content: {otazka!r}}}]\n")
print("=== RESPONSE (cely JSON) ===")
print(odpoved.model_dump_json(indent=2, exclude_none=True))
print("\n=== TEXT ===")
print("".join(b.text for b in odpoved.content if b.type == "text"))
print(f"\nTokeny: vstup {odpoved.usage.input_tokens}, vystup {odpoved.usage.output_tokens}")
