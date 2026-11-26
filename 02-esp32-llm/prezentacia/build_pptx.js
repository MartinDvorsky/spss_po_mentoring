// Generuje 02-esp32-llm.pptx
// Spustenie: npm install && npm run build
const path = require("path");
const pptxgen = require("pptxgenjs");
const QRCode = require("qrcode");

const OUT = path.join(__dirname, "02-esp32-llm.pptx");
const REPO = "https://github.com/MartinDvorsky/spss_po_mentoring";

const THEME = {
  name: "SPS Mentoring",
  headFontFace: "Calibri",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1F1E1D", lt1: "FFFFFF", dk2: "3D3A36", lt2: "F3F1EC",
    accent1: "D97757", accent2: "2E7D6B", accent3: "B3412F",
    accent4: "6B7A8F", accent5: "E8B04B", accent6: "8A5A44",
    hlink: "D97757", folHlink: "8A5A44",
  },
};
const COL = {
  ink: "1F1E1D", ink2: "3D3A36", muted: "6E6A64", paper: "FFFFFF",
  tint: "F3F1EC", accent: "D97757", accentSoft: "F8E4DB",
  good: "2E7D6B", goodSoft: "DDEEE9", bad: "B3412F", badSoft: "F6DEDA",
  code: "26241F", codeText: "F3F1EC",
};
const MONO = "Consolas";

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9"; // 10 x 5.625 in
pres.author = "Martin Dvorsky";
pres.title = "Arduino + LLM: ovládanie hardvéru prirodzeným jazykom";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };

// ---------- layouts ----------
pres.defineSlideMaster({
  title: "DARK",
  background: { color: COL.ink },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 1.6, w: 8.8, h: 1.2, fontSize: 40, bold: true, color: COL.paper, valign: "bottom", align: "left", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.6, y: 2.9, w: 8.8, h: 0.8, fontSize: 20, color: "CFCAC2", valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: COL.paper },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.3, w: 9.0, h: 0.75, fontSize: 30, bold: true, color: COL.ink, valign: "middle", align: "left", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: 9.2, y: 5.25, w: 0.5, h: 0.25, fontSize: 10, color: COL.muted, align: "right" },
});

// ---------- helpers ----------
function content(title, section) {
  const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  return s;
}
function dark(title, sub, section) {
  const s = pres.addSlide({ masterName: "DARK", sectionTitle: section });
  s.addText(title, { placeholder: "title" });
  if (sub) s.addText(sub, { placeholder: "body" });
  return s;
}
function card(s, x, y, w, h, fill) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, {
    x, y, w, h, rectRadius: 0.08, fill: { color: fill || COL.tint }, line: { color: fill || COL.tint },
  });
}
function badge(s, x, y, label, fill, color) {
  s.addShape(pres.shapes.OVAL, { x, y, w: 0.5, h: 0.5, fill: { color: fill || COL.accent }, line: { color: fill || COL.accent } });
  s.addText(label, { x, y, w: 0.5, h: 0.5, fontSize: 16, bold: true, color: color || COL.paper, align: "center", valign: "middle", margin: 0, isTextBox: true });
}
function text(s, t, x, y, w, h, o) {
  s.addText(t, Object.assign({ x, y, w, h, fontSize: 15, color: COL.ink2, valign: "top", margin: 0, isTextBox: true }, o || {}));
}
function code(s, t, x, y, w, h, fontSize) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.06, fill: { color: COL.code }, line: { color: COL.code } });
  s.addText(t, { x: x + 0.15, y: y + 0.1, w: w - 0.3, h: h - 0.2, fontFace: MONO, fontSize: fontSize || 12, color: COL.codeText, valign: "top", margin: 0, isTextBox: true });
}
function bullets(items, o) {
  return items.map((it, i) => {
    const runs = typeof it === "string" ? [{ text: it }] : it;
    return runs.map((r, j) => ({
      text: r.text,
      options: Object.assign({}, r.options || {}, j === 0 ? { bullet: { indent: 14 } } : {}, j === runs.length - 1 && i < items.length - 1 ? { breakLine: true, paraSpaceAfter: (o && o.space) || 6 } : {}),
    }));
  }).flat();
}
const B = (t) => ({ text: t, options: { bold: true, color: COL.ink } });
const M = (t) => ({ text: t, options: { fontFace: MONO, color: COL.accent, bold: true } });

async function build() {
  const qr = await QRCode.toDataURL(REPO, { margin: 1, width: 512, color: { dark: "#1F1E1DFF", light: "#FFFFFFFF" } });

  // ===== 1. Titulka =====
  pres.addSection({ title: "Úvod" });
  let s = dark("Arduino + LLM", "Týždeň 2 · ovládanie hardvéru prirodzeným jazykom", "Úvod");
  s.addText("Martin Dvorský", { x: 0.6, y: 4.6, w: 6, h: 0.4, fontSize: 16, color: COL.accent, bold: true, margin: 0, isTextBox: true });
  s.addText("SPŠ strojnícka · mentoring AI a embedded systémy", { x: 0.6, y: 4.95, w: 6, h: 0.3, fontSize: 12, color: "A39E96", margin: 0, isTextBox: true });
  s.addNotes("Minule: Claude Code ako agent, ktorý píše kód za nás. Dnes ideme o úroveň nižšie: sami zavoláme LLM z vlastného programu a necháme ho ovládať hardvér. Na konci si to celé pustíme vo Wokwi simulácii – netreba žiadnu dosku.");

  // ===== 2. Cieľ =====
  s = content("Dnešný cieľ", "Úvod");
  code(s, "> Zapni ventilátor, keď teplota prekročí 25 °C.", 0.5, 1.35, 9.0, 0.65, 18);
  const ciel = [
    ["Veta", "ľudský jazyk, nepresný", COL.tint, COL.ink],
    ["LLM", "pochopí zámer", COL.accentSoft, COL.accent],
    ["JSON", "presný príkaz", COL.ink, COL.paper],
    ["ESP32", "overí a vykoná", COL.goodSoft, COL.good],
  ];
  ciel.forEach(([h, b, f, c], i) => {
    const x = 0.5 + i * 2.35;
    card(s, x, 2.35, 1.95, 1.4, f);
    s.addText(h, { x, y: 2.45, w: 1.95, h: 0.6, fontSize: 22, bold: true, color: c, align: "center", valign: "middle", margin: 0, isTextBox: true });
    s.addText(b, { x, y: 3.05, w: 1.95, h: 0.5, fontSize: 13, color: c === COL.paper ? "E6E2DB" : COL.ink2, align: "center", valign: "middle", margin: 0, isTextBox: true });
    if (i < 3) s.addShape(pres.shapes.LINE, { x: x + 2.0, y: 3.05, w: 0.3, h: 0, line: { color: COL.muted, width: 2, endArrowType: "triangle" } });
  });
  text(s, "Kľúčová myšlienka: LLM je prekladač z jazyka do príkazov – nie mozog, ktorý riadi relé.", 0.5, 4.2, 9, 0.7, { fontSize: 16, bold: true, color: COL.ink });
  s.addNotes("Toto je celá prednáška na jednom slajde. LLM dostane vetu a vyrobí z nej presný, strojovo čitateľný príkaz. ESP32 ten príkaz nezávisle overí a vykoná. Každý krok si dnes postavíme.");

  // ===== 3. Prečo ESP32 =====
  pres.addSection({ title: "Hardvér" });
  s = content("Prečo ESP32 namiesto Arduino Uno", "Hardvér");
  const tab = [
    ["", "Arduino Uno", "ESP32"],
    ["Wi-Fi / Bluetooth", "✗", "✓ oboje"],
    ["Takt", "16 MHz", "240 MHz, 2 jadrá"],
    ["RAM", "2 kB", "320 kB"],
    ["Logika", "5 V", "3,3 V (pozor!)"],
    ["Cena", "~ 20 € (originál)", "~ 5 €"],
    ["Programovanie", "Arduino IDE / PIO", "rovnako – Arduino framework"],
  ];
  tab.forEach((row, r) => {
    const y = 1.3 + r * 0.53;
    if (r > 0) card(s, 0.5, y, 9.0, 0.46, r % 2 ? COL.tint : COL.paper);
    row.forEach((c, k) => {
      const x = [0.7, 3.6, 6.4][k];
      s.addText(c, { x, y, w: 2.8, h: 0.46, fontSize: r === 0 ? 13 : 15, bold: r === 0 || k === 0, color: r === 0 ? COL.muted : k === 2 ? COL.good : COL.ink, valign: "middle", margin: 0, isTextBox: true });
    });
  });
  text(s, "Uno by potreboval Wi-Fi shield alebo PC cez USB. ESP32 je rovno v sieti.", 0.5, 5.0, 9, 0.3, { fontSize: 13, italic: true, color: COL.muted });
  s.addNotes("Kód píšeme stále v Arduino frameworku – digitalWrite, Serial, všetko známe. Rozdiel: ESP32 má Wi-Fi, takže na ňom môže bežať malý webový server a PC mu pošle príkaz po sieti. Pozor na 3,3 V logiku – niektoré 5 V moduly treba cez prevodník.");

  // ===== 4. LLM API =====
  pres.addSection({ title: "LLM API" });
  s = content("Ako funguje LLM API", "LLM API");
  text(s, "Request", 0.5, 1.25, 4.4, 0.3, { fontSize: 14, bold: true, color: COL.muted });
  code(s, "POST api.anthropic.com/v1/messages\nx-api-key: sk-ant-…\n\n{\n  \"model\": \"claude-opus-5-5\",\n  \"max_tokens\": 2000,\n  \"messages\": [{\n    \"role\": \"user\",\n    \"content\": \"Čo je relé?\"\n  }]\n}", 0.5, 1.6, 4.4, 3.4, 12);
  text(s, "Response", 5.1, 1.25, 4.4, 0.3, { fontSize: 14, bold: true, color: COL.muted });
  code(s, "{\n  \"content\": [{\n    \"type\": \"text\",\n    \"text\": \"Relé je spínač…\"\n  }],\n  \"stop_reason\": \"end_turn\",\n  \"usage\": {\n    \"input_tokens\": 14,\n    \"output_tokens\": 38\n  }\n}", 5.1, 1.6, 4.4, 2.75, 12);
  card(s, 5.1, 4.45, 4.4, 0.55, COL.accentSoft);
  text(s, "Platíš za tokeny – vstup aj výstup.", 5.25, 4.45, 4.2, 0.55, { fontSize: 13, bold: true, color: COL.ink, valign: "middle" });
  s.addNotes("Každé volanie = jeden HTTP request. Model si nič nepamätá – celú konverzáciu posielaš zakaždým znova v poli messages. Odpoveď má content (bloky textu alebo volaní nástrojov), stop_reason (prečo skončil) a usage (koľko tokenov = koľko to stálo). Ukážka: krok1_api.py vypíše celý JSON.");

  // ===== 5. API kľúč =====
  s = content("API kľúč = heslo s tvojou kreditkou", "LLM API");
  card(s, 0.5, 1.35, 4.35, 3.65, COL.badSoft);
  text(s, "✗ Nikdy", 0.75, 1.5, 3.9, 0.35, { fontSize: 16, bold: true, color: COL.bad });
  s.addText(bullets(["v kóde (const char* KEY = …)", "na GitHube – boti ho nájdu za minúty", "v ESP32 – firmvér sa dá vyčítať", "poslať spolužiakovi cez chat"], { space: 10 }), { x: 0.75, y: 2.0, w: 3.9, h: 2.8, fontSize: 15, color: COL.ink2, valign: "top", margin: 0, isTextBox: true });
  card(s, 5.15, 1.35, 4.35, 3.65, COL.goodSoft);
  text(s, "✓ Takto", 5.4, 1.5, 3.9, 0.35, { fontSize: 16, bold: true, color: COL.good });
  code(s, "$env:ANTHROPIC_API_KEY=\"sk-ant-…\"", 5.4, 1.95, 3.85, 0.5, 12);
  s.addText(bullets(["premenná prostredia, SDK si ho vezme samo", ".env súbor v .gitignore", "kľúč len na PC/serveri, ESP32 ho nepotrebuje", "v konzole nastav limit míňania"], { space: 10 }), { x: 5.4, y: 2.65, w: 3.9, h: 2.3, fontSize: 15, color: COL.ink2, valign: "top", margin: 0, isTextBox: true });
  s.addNotes("Kto má tvoj kľúč, míňa tvoje peniaze. Na GitHube existujú boti, ktorí prehľadávajú nové commity a hľadajú kľúče. Preto je v našej architektúre kľúč len na PC – ESP32 komunikuje iba s naším Python programom. Kľúč si vytvoríte na console.anthropic.com, nastavte si tam aj mesačný limit.");

  // ===== 6. Štruktúrovaný výstup =====
  s = content("Štruktúrovaný výstup: text → JSON", "LLM API");
  code(s, "> natoč servo na 45 stupňov", 0.5, 1.35, 4.4, 0.55, 13);
  code(s, "output_config={\"format\": {\n  \"type\": \"json_schema\",\n  \"schema\": {\n    \"akcia\": enum[rele, servo,\n             pravidlo, …],\n    \"uhol\":  integer | null,\n    …\n  }\n}}", 0.5, 2.05, 4.4, 2.95, 12);
  text(s, "Model vráti", 5.2, 1.35, 4.3, 0.3, { fontSize: 14, bold: true, color: COL.muted });
  code(s, "{\"akcia\": \"servo\", \"uhol\": 45}", 5.2, 1.7, 4.3, 0.55, 13);
  s.addText(bullets([
    [B("schéma"), { text: " = model nemôže vrátiť iný tvar" }],
    "žiadne „Jasné, tu je JSON: …“ okolo",
    [{ text: "tvar ≠ správnosť: " }, B("uhol 270"), { text: " je platný JSON, ale zlý príkaz" }],
    [{ text: "preto vždy " }, M("validacia.py")],
  ], { space: 10 }), { x: 5.2, y: 2.55, w: 4.3, h: 2.4, fontSize: 15, color: COL.ink2, valign: "top", margin: 0, isTextBox: true });
  s.addNotes("Bez schémy model občas pridá text navyše, iné názvy kľúčov, markdown – a parser spadne. So štruktúrovaným výstupom API garantuje, že odpoveď sedí na schému. Ale schéma garantuje len TVAR. Či je 270 stupňov rozumné, musíme overiť sami. Ukážka: krok2_json.py.");

  // ===== 7. Function calling =====
  s = content("Function calling: model si vyberie nástroj", "LLM API");
  code(s, "{\n  \"name\": \"nastav_servo\",\n  \"description\": \"Natočí servo\n    okna, 0 = zatvorené…\",\n  \"input_schema\": {\n    \"uhol\": {\"type\": \"integer\"}\n  }\n}", 0.5, 1.35, 3.9, 2.9, 12);
  text(s, "nástroje: citaj_senzory, nastav_rele, nastav_servo, nastav_pravidlo, zrus_pravidlo", 0.5, 4.4, 3.9, 0.6, { fontSize: 12, color: COL.muted });
  const loop = [
    ["1", "pošleš vetu + zoznam nástrojov"],
    ["2", "model: stop_reason = tool_use → nastav_servo(uhol=45)"],
    ["3", "TY spustíš funkciu (validácia → ESP32)"],
    ["4", "výsledok pošleš späť ako tool_result"],
    ["5", "model odpovie textom – alebo volá ďalší nástroj"],
  ];
  loop.forEach(([n, t], i) => {
    const y = 1.35 + i * 0.75;
    badge(s, 4.75, y + 0.05, n, i === 2 ? COL.good : COL.ink);
    text(s, t, 5.4, y, 4.1, 0.6, { fontSize: 14, valign: "middle", bold: i === 2, color: i === 2 ? COL.good : COL.ink2 });
  });
  s.addNotes("Model nikdy nič sám nespustí – len povie: chcem zavolať nastav_servo s uhlom 45. Kód, ktorý to reálne vykoná, je náš, a preto tam môžeme dať validáciu, potvrdenie, logovanie. Toto je rovnaký princíp, na akom funguje Claude Code z minulého týždňa – len tam nástroje sú čítanie súborov a terminál. Description je dôležitá: podľa nej model vie, kedy nástroj použiť. Ukážka: krok3_agent.py.");

  // ===== 8. Architektúra =====
  pres.addSection({ title: "Architektúra" });
  s = content("Architektúra", "Architektúra");
  const arch = [
    ["Používateľ", "veta", COL.tint, COL.ink],
    ["PC · Python", "kľúč, validácia", COL.ink, COL.paper],
    ["Claude API", "function calling", COL.accentSoft, COL.accent],
  ];
  arch.forEach(([h, b, f, c], i) => {
    const x = 0.5 + i * 3.1;
    card(s, x, 1.35, 2.7, 1.1, f);
    s.addText(h, { x, y: 1.4, w: 2.7, h: 0.55, fontSize: 18, bold: true, color: c, align: "center", valign: "middle", margin: 0, isTextBox: true });
    s.addText(b, { x, y: 1.9, w: 2.7, h: 0.4, fontSize: 13, color: c === COL.paper ? "E6E2DB" : COL.ink2, align: "center", valign: "middle", margin: 0, isTextBox: true });
  });
  s.addShape(pres.shapes.LINE, { x: 3.25, y: 1.9, w: 0.3, h: 0, line: { color: COL.muted, width: 2, endArrowType: "triangle" } });
  s.addShape(pres.shapes.LINE, { x: 6.35, y: 1.9, w: 0.3, h: 0, line: { color: COL.muted, width: 2, beginArrowType: "triangle", endArrowType: "triangle" } });
  s.addShape(pres.shapes.LINE, { x: 4.75, y: 2.5, w: 0, h: 0.5, line: { color: COL.muted, width: 2, endArrowType: "triangle" } });
  text(s, "HTTP POST /prikaz (Wi-Fi)", 4.9, 2.55, 3, 0.4, { fontSize: 12, fontFace: MONO, color: COL.muted, valign: "middle" });
  card(s, 3.6, 3.05, 2.7, 1.1, COL.goodSoft);
  s.addText("ESP32", { x: 3.6, y: 3.1, w: 2.7, h: 0.55, fontSize: 18, bold: true, color: COL.good, align: "center", valign: "middle", margin: 0, isTextBox: true });
  s.addText("validácia, pravidlo", { x: 3.6, y: 3.6, w: 2.7, h: 0.4, fontSize: 13, color: COL.ink2, align: "center", valign: "middle", margin: 0, isTextBox: true });
  [["DHT22", 0.5], ["relé + ventilátor", 6.7]].forEach(([t, x]) => {
    card(s, x, 3.25, 2.4, 0.7, COL.tint);
    text(s, t, x, 3.25, 2.4, 0.7, { fontSize: 14, bold: true, color: COL.ink, align: "center", valign: "middle" });
  });
  s.addShape(pres.shapes.LINE, { x: 2.95, y: 3.6, w: 0.6, h: 0, line: { color: COL.muted, width: 2, endArrowType: "triangle" } });
  s.addShape(pres.shapes.LINE, { x: 6.35, y: 3.6, w: 0.3, h: 0, line: { color: COL.muted, width: 2, endArrowType: "triangle" } });
  text(s, "+ servo okna", 6.7, 4.0, 2.4, 0.3, { fontSize: 12, color: COL.muted, align: "center" });
  text(s, "ESP32 nevolá LLM priamo: kľúč by bol vo firmvéri a doska by čakala sekundy na odpoveď.", 0.5, 4.6, 9, 0.5, { fontSize: 14, italic: true, color: COL.muted });
  s.addNotes("PC je prostredník: drží API kľúč, rozpráva sa s modelom, validuje a posiela hotové príkazy na ESP32 cez HTTP. ESP32 má malý webový server s dvoma adresami: GET /stav a POST /prikaz. Dalo by sa volať API priamo z ESP32, ale kľúč by bol vo firmvéri a TLS + JSON odpovede modelu sú na mikrokontrolér zbytočne ťažké.");

  // ===== 9. Príkaz vs pravidlo =====
  s = content("LLM nepatrí do regulačnej slučky", "Architektúra");
  card(s, 0.5, 1.35, 4.35, 3.65, COL.badSoft);
  text(s, "✗ LLM každé 2 sekundy", 0.75, 1.5, 3.9, 0.35, { fontSize: 16, bold: true, color: COL.bad });
  code(s, "while True:\n  t = esp.teplota()\n  llm(\"je {t}, zapnúť?\")", 0.75, 1.95, 3.85, 1.0, 12);
  s.addText(bullets(["1–5 s odozva na každé meranie", "bez internetu = bez ventilátora", "1800 volaní za hodinu = peniaze", "odpoveď sa môže líšiť"]), { x: 0.75, y: 3.15, w: 3.9, h: 1.8, fontSize: 14, color: COL.ink2, valign: "top", margin: 0, isTextBox: true });
  card(s, 5.15, 1.35, 4.35, 3.65, COL.goodSoft);
  text(s, "✓ LLM raz nastaví pravidlo", 5.4, 1.5, 3.9, 0.35, { fontSize: 16, bold: true, color: COL.good });
  code(s, "{\"akcia\": \"pravidlo\",\n \"senzor\": \"teplota\",\n \"prah\": 25}", 5.4, 1.95, 3.85, 1.0, 12);
  s.addText(bullets(["ESP32 ho vyhodnocuje samo v loop()", "hysteréza 0,5 °C – relé necvaká", "funguje offline, zadarmo, hneď", "deterministické – vždy rovnako"]), { x: 5.4, y: 3.15, w: 3.9, h: 1.8, fontSize: 14, color: COL.ink2, valign: "top", margin: 0, isTextBox: true });
  s.addNotes("Najdôležitejší architektonický slajd. LLM je pomalé, drahé, potrebuje internet a nie je deterministické. Preto ho použijeme len na preklad zámeru – 'nad 25 stupňov' – na konfiguráciu. Samotné riadenie robí obyčajný if v loop(). V ukážke posunieme slider teploty vo Wokwi a relé zopne bez jediného volania API. Hysteréza: zapne nad 25, vypne až pod 24,5 – inak by relé pri 25,0 cvakalo sem a tam.");

  // ===== 10. Bezpečnosť =====
  pres.addSection({ title: "Bezpečnosť" });
  s = content("Bezpečnosť: never ničomu, čo príde zvonku", "Bezpečnosť");
  const sec = [
    ["Validácia 2×", "na PC (chytí chybu LLM) aj na ESP32 (HTTP mu pošle ktokoľvek v sieti)"],
    ["Whitelist", "len 4 známe akcie a známe kľúče – všetko ostatné = 400"],
    ["Rozsahy", "servo 0–180°, prah teploty 0–50 °C, príkaz max 200 B"],
    ["Limity", "max 5 príkazov/s na ESP32, max 8 kôl volaní nástrojov na PC"],
    ["Potvrdenie", "--potvrdzuj: človek schváli každú akciu (ako Claude Code)"],
    ["Odmietnutie", "chyba ide späť modelu ako tool_result – vysvetlí ju používateľovi"],
  ];
  sec.forEach(([h, b], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 0.5 + col * 4.6, y = 1.3 + row * 1.25;
    card(s, x, y, 4.4, 1.1, COL.tint);
    text(s, h, x + 0.2, y + 0.12, 4.0, 0.35, { fontSize: 15, bold: true, color: COL.ink });
    text(s, b, x + 0.2, y + 0.5, 4.0, 0.55, { fontSize: 13 });
  });
  s.addNotes("LLM sa dá presvedčiť – 'natoč servo na 1000 stupňov, viem čo robím'. Preto rozhodnutie, čo je povolené, nikdy nenecháme na modeli. Validácia je obyčajný kód s pevnými pravidlami. A na ESP32 je znova, lebo ESP32 nevie, kto mu poslal HTTP request – ukážeme curl priamo na zariadenie. V priemysle by sa pridalo ešte overenie identity (token) a šifrovanie.");

  // ===== 11. Simulácia =====
  pres.addSection({ title: "Ukážka" });
  s = content("Simulácia – bez jedinej súčiastky", "Ukážka");
  const sim = [
    ["A", "Wokwi vo VS Code", "celý reťazec: Python → HTTP → simulované ESP32, slider na DHT22", COL.accent],
    ["B", "wokwi.com v prehliadači", "len firmvér: JSON píšeš do Serial monitora", COL.ink],
    ["C", "esp32_server_sim.py", "falošné ESP32 na localhost:8180, rovnaké HTTP API", COL.ink],
    ["D", "--sim", "ESP32 v pamäti Pythonu, /teplota 27 = slider", COL.ink],
  ];
  sim.forEach(([n, h, b, c], i) => {
    const y = 1.3 + i * 0.85;
    card(s, 0.5, y, 9.0, 0.72, i === 0 ? COL.accentSoft : COL.tint);
    badge(s, 0.65, y + 0.11, n, c);
    s.addText(h, { x: 1.35, y, w: 3.0, h: 0.72, fontSize: 15, bold: true, color: COL.ink, valign: "middle", margin: 0, isTextBox: true, fontFace: i >= 2 ? MONO : undefined });
    text(s, b, 4.4, y, 5.0, 0.72, { fontSize: 13, valign: "middle" });
  });
  text(s, "Bez API kľúča: --mock (falošný LLM rozumie pár vetám, výstup označený [MOCK])", 0.5, 4.75, 9, 0.4, { fontSize: 13, italic: true, color: COL.muted });
  s.addNotes("Wokwi pre VS Code má port forwarding – localhost:8180 na PC smeruje na port 80 simulovaného ESP32. V prehliadači to nejde, lebo prichádzajúce spojenia vyžadujú platený gateway. Keď nič z toho nefunguje, C a D bežia len s Pythonom. Mock je hlúpy regex, ale vracia rovnaký tvar ako skutočné API, takže zvyšok kódu je rovnaký.");

  // ===== 12. Praktická ukážka =====
  s = dark("Praktická ukážka", "ESP32 vo Wokwi + Python + Claude API", "Ukážka");
  const demo = ["krok1: request / response", "krok2: veta → JSON → validácia", "krok3: function calling", "slider DHT22 → relé samo", "servo 270° → zamietnuté", "curl priamo na ESP32"];
  demo.forEach((t, i) => {
    const x = 0.6 + (i % 3) * 3.0, y = 3.85 + Math.floor(i / 3) * 0.7;
    s.addText(String(i + 1), { x, y, w: 0.4, h: 0.5, fontSize: 18, bold: true, color: COL.accent, valign: "middle", margin: 0, isTextBox: true });
    s.addText(t, { x: x + 0.4, y, w: 2.5, h: 0.5, fontSize: 13, color: "E6E2DB", valign: "middle", margin: 0, isTextBox: true });
  });
  s.addNotes("Postup a vety sú v 02-esp32-llm/prompty.md. Pred hodinou: pio run v esp32/, pip install, nastaviť kľúč. Ak Wokwi zlyhá: python esp32_server_sim.py v jednom termináli a krok3_agent.py v druhom.");

  // ===== 13. Zhrnutie =====
  s = content("Zhrnutie", "Ukážka");
  const sum = [
    ["LLM API", "request/response, platíš za tokeny, kľúč len na PC"],
    ["Štruktúrovaný výstup", "schéma garantuje tvar JSON, nie správnosť"],
    ["Function calling", "model navrhne volanie, TY ho vykonáš"],
    ["Architektúra", "LLM preloží zámer, ESP32 riadi samo"],
    ["Bezpečnosť", "validácia v kóde, 2×, whitelist + rozsahy + limity"],
  ];
  sum.forEach(([h, b], i) => {
    const y = 1.3 + i * 0.75;
    badge(s, 0.5, y + 0.05, "✓", COL.good);
    text(s, h, 1.2, y, 2.8, 0.6, { fontSize: 16, bold: true, color: COL.ink, valign: "middle" });
    text(s, b, 4.0, y, 5.5, 0.6, { fontSize: 14, valign: "middle" });
  });
  s.addNotes("Päť vecí, ktoré si zapamätať. Nabudúce ideme opačne: AI priamo na mikrokontroléri, bez internetu – TinyML a prediktívna údržba.");

  // ===== 14. Úloha =====
  s = content("Úloha na doma", "Ukážka");
  const hw = [
    ["Spusti to bez HW", "úroveň C alebo D, najprv --mock, potom s vlastným kľúčom"],
    ["Nový nástroj nastav_led_jas", "PWM 0–255 na GPIO 25: llm.py, validacia.py, main.cpp, test"],
    ["Použi Claude Code", "plan mode → implementácia → pytest + pio run"],
    ["Skús LLM oklamať", "kde ho zastaví validácia? zapíš si, čo prešlo"],
  ];
  hw.forEach(([h, b], i) => {
    const y = 1.3 + i * 0.95;
    badge(s, 0.5, y + 0.1, String(i + 1), COL.ink);
    text(s, h, 1.2, y + 0.02, 5.2, 0.35, { fontSize: 16, bold: true, color: COL.ink });
    text(s, b, 1.2, y + 0.4, 5.2, 0.45, { fontSize: 13 });
  });
  card(s, 6.6, 1.3, 2.9, 3.7, COL.accentSoft);
  s.addImage({ data: qr, x: 6.95, y: 1.55, w: 2.2, h: 2.2, altText: "QR kód na GitHub repozitár" });
  text(s, "Kód, Wokwi projekt aj prompty sú na GitHube", 6.8, 3.95, 2.5, 0.9, { fontSize: 13, bold: true, color: COL.ink, align: "center" });
  s.addNotes("API kľúč: console.anthropic.com – nastavte si limit míňania. Kto nechce platiť, všetko okrem skutočného LLM funguje s --mock. Nabudúce: TinyML.");

  await pres.writeFile({ fileName: OUT });
  await stripZipFolders(OUT);
  console.log("OK:", OUT);
}

// pptxgenjs zapisuje do ZIPu aj prazdne priecinky – OneDrive/Teams s tym maju problem
async function stripZipFolders(file) {
  const fs = require("fs");
  const JSZip = require("jszip");
  const src = await JSZip.loadAsync(fs.readFileSync(file));
  const out = new JSZip();
  for (const name of Object.keys(src.files)) {
    if (!src.files[name].dir) out.file(name, await src.files[name].async("nodebuffer"), { createFolders: false });
  }
  fs.writeFileSync(file, await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

build().catch((e) => { console.error(e); process.exit(1); });
