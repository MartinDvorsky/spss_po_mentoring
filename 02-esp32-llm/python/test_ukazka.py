"""Testy: validacia prikazov + cely retazec mock LLM -> nastroje -> simulovane ESP32."""
import pytest

from esp32_klient import Esp32Sim
from krok2_json import veta_na_prikaz
from krok3_agent import odpovedz
from llm import MockKlient
from validacia import ChybaPrikazu, over


@pytest.mark.parametrize("prikaz", [
    {"akcia": "rele", "stav": True},
    {"akcia": "servo", "uhol": 0},
    {"akcia": "servo", "uhol": 180},
    {"akcia": "pravidlo", "senzor": "teplota", "prah": 25},
    {"akcia": "pravidlo", "senzor": "vlhkost", "prah": 70.5},
    {"akcia": "zrus_pravidlo"},
])
def test_platne_prikazy(prikaz):
    over(prikaz)


@pytest.mark.parametrize("prikaz", [
    {"akcia": "format_flash"},                          # neznama akcia
    {"akcia": "rele", "stav": "ano"},                   # zly typ
    {"akcia": "servo", "uhol": 270},                    # mimo rozsah
    {"akcia": "servo", "uhol": True},                   # bool nie je cislo
    {"akcia": "servo", "uhol": 90, "rychlost": 5},      # kluc navyse
    {"akcia": "pravidlo", "senzor": "tlak", "prah": 3}, # neznamy senzor
    {"akcia": "pravidlo", "senzor": "teplota", "prah": 500},
    {"akcia": "rele", "stav": True, "x": "A" * 300},    # prilis dlhy
    "zapni rele",                                       # nie je objekt
])
def test_neplatne_prikazy(prikaz):
    with pytest.raises(ChybaPrikazu):
        over(prikaz)


def test_pravidlo_s_hysterezou():
    esp = Esp32Sim(teplota=23)
    esp.posli({"akcia": "pravidlo", "senzor": "teplota", "prah": 25})
    assert esp.rele is False
    esp.nastav_teplotu(25.5)
    assert esp.rele is True
    esp.nastav_teplotu(24.8)   # pod prahom, ale v hystereze -> ostava ZAP
    assert esp.rele is True
    esp.nastav_teplotu(24.0)
    assert esp.rele is False


def test_rucne_rele_zrusi_pravidlo():
    esp = Esp32Sim()
    esp.posli({"akcia": "pravidlo", "senzor": "teplota", "prah": 25})
    esp.posli({"akcia": "rele", "stav": True})
    assert esp.pravidlo is None and esp.rele is True


def test_agent_nastavi_pravidlo_a_esp_reaguje():
    esp = Esp32Sim(teplota=23)
    odpoved = odpovedz(MockKlient(), esp, [], "Zapni ventilátor, keď teplota prekročí 25 °C")
    assert "[MOCK]" in odpoved
    assert esp.pravidlo == {"senzor": "teplota", "prah": 25.0}
    esp.nastav_teplotu(26)       # "slider" na DHT22 – bez dalsieho volania LLM
    assert esp.rele is True


def test_agent_dostane_chybu_validacie():
    esp = Esp32Sim()
    odpoved = odpovedz(MockKlient(), esp, [], "natoč servo na 270")
    assert "CHYBA" in odpoved
    assert esp.servo == 0


def test_agent_viac_nastrojov_naraz():
    esp = Esp32Sim()
    odpovedz(MockKlient(), esp, [], "otvor okno a zapni ventilator")
    assert esp.servo == 90 and esp.rele is True


def test_krok2_json():
    assert veta_na_prikaz(MockKlient(), "natoc servo na 45") == {"akcia": "servo", "uhol": 45}
    assert veta_na_prikaz(MockKlient(), "uvar kavu") == {"akcia": "nerozumiem"}
