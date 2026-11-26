#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>
#include <DHTesp.h>
#include <ESP32Servo.h>

// ESP32 prijima prikazy ako JSON (z PC, kde bezi LLM) a ovlada rele + servo.
// LLM tu NIE JE – ESP32 len overi prikaz a vykona ho. Pravidlo "nad X °C zapni
// ventilator" si zariadenie vyhodnocuje samo, bez dalsieho volania LLM.
//
// API:  GET  /stav    -> {"teplota":..,"vlhkost":..,"rele":..,"servo":..,"pravidlo":..}
//       POST /prikaz  <- {"akcia":"rele","stav":true}
//                        {"akcia":"servo","uhol":90}
//                        {"akcia":"pravidlo","senzor":"teplota","prah":25}
//                        {"akcia":"zrus_pravidlo"}
// Ten isty JSON mozno poslat aj cez Serial monitor (jeden riadok).

// ---------- konfiguracia ----------
const char *WIFI_SSID = "Wokwi-GUEST";  // na realnej doske prepis na svoju siet
const char *WIFI_HESLO = "";

const uint8_t PIN_DHT = 15;
const uint8_t PIN_RELE = 26;
const uint8_t PIN_LED_VENT = 27;  // LED zobrazuje stav ventilatora
const uint8_t PIN_SERVO = 18;

// ---------- limity (bezpecnost) ----------
const size_t MAX_DLZKA_PRIKAZU = 200;     // bajtov
const unsigned long MIN_ODSTUP_MS = 200;  // max 5 prikazov za sekundu
const float PRAH_TEPLOTA_MIN = 0, PRAH_TEPLOTA_MAX = 50;
const float PRAH_VLHKOST_MIN = 10, PRAH_VLHKOST_MAX = 95;
const float HYSTEREZA = 0.5;              // aby rele necvakalo okolo prahu
const unsigned long PERIODA_MERANIA_MS = 2000;

// ---------- stav ----------
DHTesp dht;
Servo servo;
WebServer server(80);

float teplota = NAN, vlhkost = NAN;
bool rele = false;
int uholServa = 0;
bool pravidloAktivne = false;
String pravidloSenzor = "";
float pravidloPrah = 0;
unsigned long poslednyPrikaz = 0, posledneMeranie = 0;

void nastavRele(bool zapni) {
  if (zapni == rele) return;
  rele = zapni;
  digitalWrite(PIN_RELE, rele ? HIGH : LOW);
  digitalWrite(PIN_LED_VENT, rele ? HIGH : LOW);
  Serial.printf("Ventilator: %s\n", rele ? "ZAP" : "VYP");
}

void stavDoJson(JsonObject doc) {
  if (isnan(teplota)) doc["teplota"] = nullptr; else doc["teplota"] = teplota;
  if (isnan(vlhkost)) doc["vlhkost"] = nullptr; else doc["vlhkost"] = vlhkost;
  doc["rele"] = rele;
  doc["servo"] = uholServa;
  if (pravidloAktivne) {
    doc["pravidlo"]["senzor"] = pravidloSenzor;
    doc["pravidlo"]["prah"] = pravidloPrah;
  } else {
    doc["pravidlo"] = nullptr;
  }
}

// Povolene kluce pre kazdu akciu – cokolvek ine je chyba.
bool lenPovoleneKluce(JsonObject obj, std::initializer_list<const char *> povolene) {
  for (JsonPair kv : obj) {
    bool ok = false;
    for (const char *k : povolene) ok = ok || strcmp(kv.key().c_str(), k) == 0;
    if (!ok) return false;
  }
  return true;
}

// Overi a vykona prikaz. Vrati prazdny String ak OK, inak popis chyby.
String vykonajPrikaz(const String &telo) {
  if (telo.length() > MAX_DLZKA_PRIKAZU) return "prikaz je prilis dlhy";
  if (millis() - poslednyPrikaz < MIN_ODSTUP_MS) return "prilis vela prikazov, pockaj";
  poslednyPrikaz = millis();

  JsonDocument doc;
  if (deserializeJson(doc, telo)) return "neplatny JSON";
  if (!doc.is<JsonObject>()) return "ocakavam JSON objekt";
  JsonObject p = doc.as<JsonObject>();
  if (!p["akcia"].is<const char *>()) return "chyba 'akcia'";
  String akcia = p["akcia"].as<const char *>();

  if (akcia == "rele") {
    if (!lenPovoleneKluce(p, {"akcia", "stav"})) return "nepovoleny kluc";
    if (!p["stav"].is<bool>()) return "'stav' musi byt true/false";
    if (pravidloAktivne) {
      pravidloAktivne = false;
      Serial.println("Pravidlo zrusene (rucne ovladanie)");
    }
    nastavRele(p["stav"].as<bool>());
    return "";
  }

  if (akcia == "servo") {
    if (!lenPovoleneKluce(p, {"akcia", "uhol"})) return "nepovoleny kluc";
    if (!p["uhol"].is<int>()) return "'uhol' musi byt cele cislo";
    int uhol = p["uhol"].as<int>();
    if (uhol < 0 || uhol > 180) return "'uhol' musi byt 0 az 180";
    uholServa = uhol;
    servo.write(uholServa);
    Serial.printf("Servo: %d st.\n", uholServa);
    return "";
  }

  if (akcia == "pravidlo") {
    if (!lenPovoleneKluce(p, {"akcia", "senzor", "prah"})) return "nepovoleny kluc";
    if (!p["senzor"].is<const char *>()) return "chyba 'senzor'";
    String senzor = p["senzor"].as<const char *>();
    if (!p["prah"].is<float>()) return "'prah' musi byt cislo";
    float prah = p["prah"].as<float>();
    if (senzor == "teplota") {
      if (prah < PRAH_TEPLOTA_MIN || prah > PRAH_TEPLOTA_MAX) return "prah teploty mimo 0 az 50";
    } else if (senzor == "vlhkost") {
      if (prah < PRAH_VLHKOST_MIN || prah > PRAH_VLHKOST_MAX) return "prah vlhkosti mimo 10 az 95";
    } else {
      return "'senzor' musi byt teplota alebo vlhkost";
    }
    pravidloAktivne = true;
    pravidloSenzor = senzor;
    pravidloPrah = prah;
    Serial.printf("Pravidlo: %s nad %.1f -> ventilator ZAP\n", senzor.c_str(), prah);
    return "";
  }

  if (akcia == "zrus_pravidlo") {
    if (!lenPovoleneKluce(p, {"akcia"})) return "nepovoleny kluc";
    pravidloAktivne = false;
    Serial.println("Pravidlo zrusene");
    return "";
  }

  return "neznama akcia";
}

void odpovedzStav(int kod, const String &chyba) {
  JsonDocument doc;
  doc["ok"] = chyba.isEmpty();
  if (!chyba.isEmpty()) doc["chyba"] = chyba;
  stavDoJson(doc["stav"].to<JsonObject>());
  String out;
  serializeJson(doc, out);
  server.send(kod, "application/json", out);
}

void handleStav() {
  JsonDocument doc;
  stavDoJson(doc.to<JsonObject>());
  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

void handlePrikaz() {
  String chyba = vykonajPrikaz(server.arg("plain"));
  if (!chyba.isEmpty()) Serial.printf("Odmietnuty prikaz: %s\n", chyba.c_str());
  odpovedzStav(chyba.isEmpty() ? 200 : 400, chyba);
}

void zmeraj() {
  TempAndHumidity m = dht.getTempAndHumidity();
  if (dht.getStatus() != DHTesp::ERROR_NONE) return;  // nechame posledne platne hodnoty
  teplota = m.temperature;
  vlhkost = m.humidity;
}

void vyhodnotPravidlo() {
  if (!pravidloAktivne) return;
  float hodnota = pravidloSenzor == "teplota" ? teplota : vlhkost;
  if (isnan(hodnota)) return;
  if (hodnota > pravidloPrah) nastavRele(true);
  else if (hodnota < pravidloPrah - HYSTEREZA) nastavRele(false);
}

void citajSerial() {
  static String riadok;
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (riadok.length() > 0) {
        String chyba = vykonajPrikaz(riadok);
        Serial.println(chyba.isEmpty() ? "OK" : "CHYBA: " + chyba);
        riadok = "";
      }
    } else if (riadok.length() <= MAX_DLZKA_PRIKAZU) {
      riadok += c;
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RELE, OUTPUT);
  pinMode(PIN_LED_VENT, OUTPUT);
  digitalWrite(PIN_RELE, LOW);
  digitalWrite(PIN_LED_VENT, LOW);
  dht.setup(PIN_DHT, DHTesp::DHT22);
  servo.attach(PIN_SERVO);
  servo.write(uholServa);

  Serial.printf("Pripajam sa na Wi-Fi %s", WIFI_SSID);
  if (strcmp(WIFI_SSID, "Wokwi-GUEST") == 0) WiFi.begin(WIFI_SSID, WIFI_HESLO, 6);  // kanal 6 = rychlejsie vo Wokwi
  else WiFi.begin(WIFI_SSID, WIFI_HESLO);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(250);
    Serial.print(".");
  }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("\nIP adresa: %s\n", WiFi.localIP().toString().c_str());
  } else {
    Serial.println("\nWi-Fi nedostupna – prikazy len cez Serial");
  }

  server.on("/stav", HTTP_GET, handleStav);
  server.on("/prikaz", HTTP_POST, handlePrikaz);
  server.begin();
  Serial.println("Pripravene. Priklad: {\"akcia\":\"servo\",\"uhol\":90}");
}

void loop() {
  server.handleClient();
  citajSerial();
  if (millis() - posledneMeranie >= PERIODA_MERANIA_MS) {
    posledneMeranie = millis();
    zmeraj();
    vyhodnotPravidlo();
  }
}
