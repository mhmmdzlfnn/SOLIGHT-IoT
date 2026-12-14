// SOLIGHT - Kelompok 7 S1IT KJ 24 04
// Lampu jalan pintar: LDR + IR LM393 + MOSFET, data dikirim ke Node-RED lewat MQTT.
// Library yang perlu diinstall: PubSubClient (Nick O'Leary) dan Adafruit INA219.

#include <WiFi.h>
#include <PubSubClient.h>
#include <Wire.h>
#include <Adafruit_INA219.h>

// ganti sesuai WiFi / hotspot yang dipakai waktu demo
const char* WIFI_SSID = "NAMA_WIFI";
const char* WIFI_PASS = "PASSWORD_WIFI";

// IP laptop yang menjalankan Node-RED (cek pakai ipconfig), laptop dan ESP32 harus satu WiFi
const char* MQTT_SERVER = "192.168.1.10";
const int MQTT_PORT = 1883;

const char* TOPIC_DATA = "solight/data";
const char* TOPIC_PERINTAH = "solight/perintah";

const int PIN_LDR = 35;
const int PIN_IR = 17;
const int PIN_LAMPU = 16; // mosfet
const int JUMLAH_LAMPU = 2;

// hasil tes LDR kita: terang sekitar 800, gelap sekitar 3000
const int LDR_TERANG = 800;
const int LDR_GELAP = 3000;
const int AMBANG_LDR = (LDR_TERANG + LDR_GELAP) / 2;
const int SELISIH = 200; // biar lampu ga kedip kalau nilai LDR pas di sekitar ambang

const int PERSEN_ADA_MOBIL = 100;
const int PERSEN_KOSONG = 30;
const unsigned long JEDA_TAHAN = 10000; // 10 detik buat demo, ganti 180000 untuk 3 menit
const int LANGKAH_FADE = 8;             // ms per langkah, makin besar makin pelan

// dipakai kalau INA219 belum dipasang, angka dari perhitungan di panduan (220 ohm, 5 V)
const float ARUS_PER_LED = 8.6;

// perkiraan sisa kapasitas Li-ion 18650 dari tegangan, paling pas dibaca saat arus kecil
const int JUMLAH_TITIK = 12;
const float TABEL_VOLT[JUMLAH_TITIK] = {4.20, 4.11, 4.02, 3.95, 3.87, 3.84, 3.80, 3.77, 3.73, 3.69, 3.61, 3.27};
const int TABEL_PERSEN[JUMLAH_TITIK] = {100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 5, 0};

// arus dari charger ke baterai, pakai dua batas biar status tidak bolak-balik
const float ARUS_MULAI_CAS = 10.0;   // mA
const float ARUS_BERHENTI_CAS = 5.0; // mA
const float TEGANGAN_PENUH = 4.15;   // V, ditambah arus sudah kecil = baterai penuh

WiFiClient espClient;
PubSubClient mqtt(espClient);
Adafruit_INA219 inaBaterai(0x40); // antara charger dan baterai: BAT+ CN3791 -> VIN+, VIN- -> + baterai
Adafruit_INA219 inaLed(0x41);     // jalur 5 V LED, belum dipasang (jumper A0 harus disolder)

bool bateraiAda = false;
bool inaLedAda = false;
float teganganBaterai = 0; // V
int persenBaterai = 0;

float arusCas = 0; // mA, plus = arus masuk ke baterai
bool sedangMengisi = false;
bool sudahPenuh = false;
double mAhMasuk = 0; // total dari panel sejak ESP32 nyala
double whMasuk = 0;
bool gelap = false;
bool pernahDeteksi = false;
String mode = "adaptif"; // adaptif (if/else), fuzzy, atau paksa100

int duty = 0; // 0 - 255
unsigned long waktuDeteksi = 0;
unsigned long waktuFade = 0;
unsigned long waktuKirim = 0;
unsigned long waktuCobaMqtt = 0;

float tegangan = 0;
float arus = 0; // mA
float daya = 0; // W
double energiWh = 0;

void sambungWifi() {
  Serial.print("Konek ke WiFi ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  int coba = 0;
  while (WiFi.status() != WL_CONNECTED && coba < 20) {
    delay(500);
    Serial.print(".");
    coba++;
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WiFi tersambung, IP ESP32: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("WiFi gagal, lampu tetap jalan tapi dashboard tidak dapat data");
  }
}

void terimaPerintah(char* topic, byte* payload, unsigned int length) {
  String pesan = "";
  for (unsigned int i = 0; i < length; i++) {
    pesan += (char)payload[i];
  }

  Serial.print("Perintah dari Node-RED: ");
  Serial.println(pesan);

  if (pesan == "adaptif" || pesan == "fuzzy" || pesan == "paksa100") {
    mode = pesan;
  } else if (pesan == "reset") {
    energiWh = 0;
  }
}

// keanggotaan trapesium: naik dari a ke b, bernilai 1 dari b sampai c, turun dari c ke d
float trapesium(float x, float a, float b, float c, float d) {
  if (x <= a || x >= d) return 0;
  if (x >= b && x <= c) return 1;
  if (x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

// Fuzzy Sugeno, input: tingkat terang dari LDR dan lama sejak mobil terakhir, output: persen lampu
int hitungFuzzy(int ldr, unsigned long lamaTanpaMobil) {
  // 0 = gelap penuh, 100 = terang penuh, pakai kalibrasi LDR yang sama dengan if/else
  float terang = (float)(LDR_GELAP - ldr) * 100.0 / (LDR_GELAP - LDR_TERANG);
  terang = constrain(terang, 0, 100);

  // 0 = mobil baru lewat, 1 = jeda tahan habis. Dibatasi 1.2 supaya kondisi sepi bernilai penuh
  float waktu = (float)lamaTanpaMobil / JEDA_TAHAN;
  if (waktu > 1.2) waktu = 1.2;

  float muGelap = trapesium(terang, -1, 0, 22, 48);
  float muRedup = trapesium(terang, 22, 42, 52, 72);
  float muTerang = trapesium(terang, 55, 72, 100, 101);

  float muBaru = trapesium(waktu, -0.1, 0, 0.55, 0.95);
  float muTransisi = trapesium(waktu, 0.55, 0.85, 0.92, 1.05);
  float muSepi = trapesium(waktu, 0.88, 1.0, 1.2, 1.3);

  float bobot[7] = {
    muTerang,
    min(muRedup, muSepi), min(muRedup, muTransisi), min(muRedup, muBaru),
    min(muGelap, muSepi), min(muGelap, muTransisi), min(muGelap, muBaru)
  };
  float keluaran[7] = {0, 18, 42, 68, PERSEN_KOSONG, 65, PERSEN_ADA_MOBIL};

  float atas = 0;
  float bawah = 0;
  for (int i = 0; i < 7; i++) {
    atas += bobot[i] * keluaran[i];
    bawah += bobot[i];
  }

  if (bawah < 0.001) return 0;
  return round(atas / bawah);
}

void cekMqtt() {
  if (mqtt.connected()) {
    mqtt.loop();
    return;
  }

  if (WiFi.status() != WL_CONNECTED) return;

  // sengaja tidak pakai while, supaya lampu tetap jalan walaupun broker mati
  if (millis() - waktuCobaMqtt < 5000) return;
  waktuCobaMqtt = millis();

  Serial.print("Konek ke MQTT... ");
  if (mqtt.connect("solight-esp32")) {
    Serial.println("berhasil");
    mqtt.subscribe(TOPIC_PERINTAH);
  } else {
    Serial.print("gagal, kode: ");
    Serial.println(mqtt.state());
  }
}

void ukurDaya(float jam) {
  if (inaLedAda) {
    tegangan = inaLed.getBusVoltage_V();
    arus = inaLed.getCurrent_mA();
    if (arus < 0) arus = 0;
  } else {
    // perkiraan saja, di dashboard ditandai "simulasi"
    tegangan = 5.0;
    arus = ARUS_PER_LED * JUMLAH_LAMPU * duty / 255.0;
  }

  daya = tegangan * arus / 1000.0;
  energiWh += daya * jam;
}

// cari posisi tegangan di tabel lalu ambil nilai di antara dua titik (interpolasi linear)
int hitungPersenBaterai(float v) {
  if (v >= TABEL_VOLT[0]) return 100;
  if (v <= TABEL_VOLT[JUMLAH_TITIK - 1]) return 0;

  for (int i = 0; i < JUMLAH_TITIK - 1; i++) {
    if (v >= TABEL_VOLT[i + 1]) {
      float bagian = (v - TABEL_VOLT[i + 1]) / (TABEL_VOLT[i] - TABEL_VOLT[i + 1]);
      return round(TABEL_PERSEN[i + 1] + bagian * (TABEL_PERSEN[i] - TABEL_PERSEN[i + 1]));
    }
  }
  return 0;
}

void cekPengisian(float jam) {
  if (!sedangMengisi && arusCas > ARUS_MULAI_CAS) {
    sedangMengisi = true;
    sudahPenuh = false;
    Serial.println(">> Panel surya mulai mengisi baterai");
  } else if (sedangMengisi && arusCas < ARUS_BERHENTI_CAS) {
    sedangMengisi = false;
    Serial.print(">> Pengisian berhenti, total masuk ");
    Serial.print(mAhMasuk, 1);
    Serial.println(" mAh");

    // charger berhenti sendiri saat tegangan sudah di sekitar 4.2 V
    if (teganganBaterai >= TEGANGAN_PENUH) {
      sudahPenuh = true;
      Serial.println(">> Baterai berhasil dicas sampai penuh");
    }
  }

  if (arusCas > 0) {
    mAhMasuk += arusCas * jam;
    whMasuk += teganganBaterai * arusCas / 1000.0 * jam;
  }
}

void bacaBaterai(float jam) {
  if (!bateraiAda) return;

  // VIN- tersambung ke + baterai, jadi tegangan bus = tegangan baterai
  float v = inaBaterai.getBusVoltage_V();
  arusCas = inaBaterai.getCurrent_mA();

  // dihaluskan supaya persen tidak naik turun tiap detik
  if (teganganBaterai == 0) {
    teganganBaterai = v;
  } else {
    teganganBaterai = teganganBaterai * 0.9 + v * 0.1;
  }

  persenBaterai = hitungPersenBaterai(teganganBaterai);
  cekPengisian(jam);
}

const char* statusCas() {
  if (!bateraiAda) return "tidak_ada";
  if (sedangMengisi) return "mengisi";
  if (sudahPenuh) return "penuh";
  return "tidak";
}

void kirimData(int ldr, bool adaMobil) {
  int persenLampu = duty * 100 / 255;

  char json[384];
  snprintf(json, sizeof(json),
           "{\"ldr\":%d,\"gelap\":%s,\"ir\":%s,\"lampu\":%d,\"mode\":\"%s\","
           "\"v\":%.2f,\"ma\":%.1f,\"w\":%.3f,\"wh\":%.4f,\"sumber\":\"%s\","
           "\"bat_ok\":%s,\"bat_v\":%.2f,\"bat_pct\":%d,"
           "\"cas\":\"%s\",\"cas_ma\":%.1f,\"cas_mah\":%.1f,\"cas_wh\":%.4f}",
           ldr,
           gelap ? "true" : "false",
           adaMobil ? "true" : "false",
           persenLampu,
           mode.c_str(),
           tegangan, arus, daya, energiWh,
           inaLedAda ? "ina219" : "simulasi",
           bateraiAda ? "true" : "false",
           teganganBaterai, persenBaterai,
           statusCas(), arusCas, mAhMasuk, whMasuk);

  Serial.println(json);

  if (mqtt.connected()) {
    mqtt.publish(TOPIC_DATA, json);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_IR, INPUT);
  pinMode(PIN_LAMPU, OUTPUT);
  analogWrite(PIN_LAMPU, 0);

  Wire.begin(21, 22);
  bateraiAda = inaBaterai.begin();
  if (bateraiAda) {
    Serial.println("INA219 baterai (0x40) terdeteksi");
  } else {
    Serial.println("INA219 baterai (0x40) tidak ada, cek SDA/SCL/VCC/GND");
  }

  inaLedAda = inaLed.begin();
  if (inaLedAda) {
    Serial.println("INA219 LED (0x41) terdeteksi");
  } else {
    Serial.println("INA219 LED (0x41) belum dipasang, daya lampu pakai simulasi");
  }

  sambungWifi();
  mqtt.setServer(MQTT_SERVER, MQTT_PORT);
  mqtt.setCallback(terimaPerintah);
  mqtt.setBufferSize(512); // batas bawaan PubSubClient 256 byte, JSON + topic sudah mepet

  waktuKirim = millis();
}

void loop() {
  cekMqtt();

  unsigned long now = millis();

  int ldr = analogRead(PIN_LDR);
  if (ldr > AMBANG_LDR + SELISIH) gelap = true;
  if (ldr < AMBANG_LDR - SELISIH) gelap = false;

  // LM393 keluarannya LOW kalau ada benda di depan sensor
  bool adaMobil = digitalRead(PIN_IR) == LOW;
  if (adaMobil) {
    waktuDeteksi = now;
    pernahDeteksi = true;
  }
  bool masihTahan = pernahDeteksi && (now - waktuDeteksi < JEDA_TAHAN);

  int persenTarget;
  if (mode == "paksa100") {
    persenTarget = 100;
  } else if (mode == "fuzzy") {
    unsigned long lama = pernahDeteksi ? now - waktuDeteksi : JEDA_TAHAN * 2;
    persenTarget = hitungFuzzy(ldr, lama);
  } else if (!gelap) {
    persenTarget = 0;
  } else if (masihTahan) {
    persenTarget = PERSEN_ADA_MOBIL;
  } else {
    persenTarget = PERSEN_KOSONG;
  }

  if (now - waktuFade >= LANGKAH_FADE) {
    waktuFade = now;
    int dutyTarget = persenTarget * 255 / 100;
    if (duty < dutyTarget) duty++;
    else if (duty > dutyTarget) duty--;
    analogWrite(PIN_LAMPU, duty);
  }

  if (now - waktuKirim >= 1000) {
    float jam = (now - waktuKirim) / 3600000.0;
    waktuKirim = now;
    ukurDaya(jam);
    bacaBaterai(jam);
    kirimData(ldr, adaMobil);
  }
}
