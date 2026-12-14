// Tes SOLIGHT tanpa WiFi: LDR, IR, MOSFET lampu, INA219 baterai + deteksi pengisian dari panel surya.
// Hasil dicetak ke Serial Monitor 115200 tiap 1 detik.

#include <Wire.h>
#include <Adafruit_INA219.h>

const int PIN_LDR = 35;
const int PIN_IR = 17;
const int PIN_LAMPU = 16; // mosfet

// hasil tes LDR kita: terang sekitar 800, gelap sekitar 3000
const int LDR_TERANG = 800;
const int LDR_GELAP = 3000;
const int AMBANG_LDR = (LDR_TERANG + LDR_GELAP) / 2;
const int SELISIH = 200; // biar lampu ga kedip kalau nilai LDR pas di sekitar ambang

const int PERSEN_ADA_MOBIL = 100;
const int PERSEN_KOSONG = 30;
const unsigned long JEDA_TAHAN = 10000; // 10 detik
const int LANGKAH_FADE = 8;             // ms per langkah

// perkiraan persen Li-ion 18650 dari tegangan
const int JUMLAH_TITIK = 12;
const float TABEL_VOLT[JUMLAH_TITIK] = {4.20, 4.11, 4.02, 3.95, 3.87, 3.84, 3.80, 3.77, 3.73, 3.69, 3.61, 3.27};
const int TABEL_PERSEN[JUMLAH_TITIK] = {100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 5, 0};

// arus dari charger ke baterai, pakai dua batas biar status tidak bolak-balik
const float ARUS_MULAI_CAS = 10.0;  // mA
const float ARUS_BERHENTI_CAS = 5.0; // mA
const float TEGANGAN_PENUH = 4.15;  // V, ditambah arus sudah kecil = baterai penuh

// INA219 dipasang antara charger dan baterai: BAT+ charger -> VIN+, VIN- -> + baterai
Adafruit_INA219 inaBaterai(0x40);
Adafruit_INA219 inaLed(0x41); // jalur 5 V LED, belum dipasang (jumper A0 harus disolder)

bool inaBateraiAda = false;
bool inaLedAda = false;
bool gelap = false;
bool pernahDeteksi = false;

int duty = 0;
unsigned long waktuDeteksi = 0;
unsigned long waktuFade = 0;
unsigned long waktuCetak = 0;

float teganganBaterai = 0;
float arusCas = 0;        // mA, positif = arus masuk ke baterai
bool sedangMengisi = false;
bool sudahPenuh = false;
double mAhMasuk = 0;      // total muatan dari panel sejak ESP32 nyala
double whMasuk = 0;       // total energi dari panel sejak ESP32 nyala
float teganganAwalCas = 0;

double energiWh = 0;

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
    teganganAwalCas = teganganBaterai;
    Serial.println(">> Panel surya mulai mengisi baterai");
  } else if (sedangMengisi && arusCas < ARUS_BERHENTI_CAS) {
    sedangMengisi = false;
    Serial.print(">> Pengisian berhenti. Tegangan ");
    Serial.print(teganganAwalCas, 2);
    Serial.print(" V -> ");
    Serial.print(teganganBaterai, 2);
    Serial.print(" V, total masuk ");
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

void setup() {
  Serial.begin(115200);
  pinMode(PIN_IR, INPUT);
  pinMode(PIN_LAMPU, OUTPUT);
  analogWrite(PIN_LAMPU, 0);

  Wire.begin(21, 22);
  inaBateraiAda = inaBaterai.begin();
  inaLedAda = inaLed.begin();

  Serial.println(inaBateraiAda ? "INA219 baterai (0x40) OK" : "INA219 baterai (0x40) tidak terdeteksi");
  Serial.println(inaLedAda ? "INA219 LED (0x41) OK" : "INA219 LED (0x41) belum dipasang");

  waktuCetak = millis();
}

void loop() {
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
  if (!gelap) {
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

  if (now - waktuCetak >= 1000) {
    float jam = (now - waktuCetak) / 3600000.0;
    waktuCetak = now;

    int persenBaterai = 0;
    if (inaBateraiAda) {
      // VIN- tersambung ke + baterai, jadi tegangan bus = tegangan baterai
      float v = inaBaterai.getBusVoltage_V();
      arusCas = inaBaterai.getCurrent_mA();

      // dihaluskan supaya persen tidak naik turun tiap detik
      if (teganganBaterai == 0) teganganBaterai = v;
      else teganganBaterai = teganganBaterai * 0.9 + v * 0.1;

      persenBaterai = hitungPersenBaterai(teganganBaterai);
      cekPengisian(jam);
    }

    float vLed = 0, maLed = 0, wLed = 0;
    if (inaLedAda) {
      vLed = inaLed.getBusVoltage_V();
      maLed = inaLed.getCurrent_mA();
      if (maLed < 0) maLed = 0;
      wLed = vLed * maLed / 1000.0;
      energiWh += wLed * jam;
    }

    Serial.print("LDR: ");
    Serial.print(ldr);
    Serial.print(gelap ? " (gelap)" : " (terang)");
    Serial.print(" | IR: ");
    Serial.print(adaMobil ? "ADA" : "-");
    Serial.print(" | Lampu: ");
    Serial.print((duty * 100 + 127) / 255);
    Serial.print("%");

    if (inaBateraiAda) {
      Serial.print(" | Baterai: ");
      Serial.print(teganganBaterai, 2);
      Serial.print(" V ");
      Serial.print(persenBaterai);
      Serial.print("%");

      Serial.print(" | Cas: ");
      if (sedangMengisi) {
        Serial.print("MENGISI ");
        Serial.print(arusCas, 0);
        Serial.print(" mA");
      } else if (sudahPenuh) {
        Serial.print("PENUH");
      } else {
        Serial.print("tidak");
      }
      Serial.print(", masuk ");
      Serial.print(mAhMasuk, 1);
      Serial.print(" mAh / ");
      Serial.print(whMasuk, 3);
      Serial.print(" Wh");
    }

    if (inaLedAda) {
      Serial.print(" | LED: ");
      Serial.print(vLed, 2);
      Serial.print(" V ");
      Serial.print(maLed, 1);
      Serial.print(" mA ");
      Serial.print(wLed, 3);
      Serial.print(" W ");
      Serial.print(energiWh, 4);
      Serial.print(" Wh");
    }

    Serial.println();
  }
}
