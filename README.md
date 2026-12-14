# SOLIGHT IoT

Kode ESP32, flow Node-RED, simulator pengujian, dan dashboard web untuk maket lampu jalan pintar SOLIGHT, Kelompok 7 S1IT KJ 24 04.

```
esp32/solight_esp32/solight_esp32.ino   kode ESP32 (sensor, lampu, WiFi, MQTT)
node-red/solight_flow.json              flow Node-RED (broker MQTT, dashboard, F1-F4, log CSV)
web/                                    dashboard web React + Tailwind (3 tab Midnight Slate + dock bawah)
tools/fake_esp32.js                     ESP32 tiruan untuk uji F1-F4 tanpa hardware
```

Alur datanya:

```
ESP32  --solight/data (tiap 1 detik)-->  Node-RED (Broker + Logika F1-F4)  -->  log_solight_v2.csv & hasil_uji.csv
                                                                           -->  dashboard Node-RED (port 1880/ui)
                                         <--solight/energi & solight/uji-->     web React (WebSocket port 9001)
ESP32  <--solight/perintah-------------  tombol mode / reset / uji energi
```

## Pin

| Komponen | Pin ESP32 |
|---|---|
| LDR (AO) | GPIO 35 |
| IR LM393 (OUT) | GPIO 17 |
| MOSFET (SIG) | GPIO 16 |
| INA219 SDA / SCL | GPIO 21 / GPIO 22 |

LDR, IR, dan INA219 pakai 3V3 ESP32. Semua GND disatukan.

### INA219 di jalur charger

Satu INA219 (alamat bawaan 0x40) dipasang antara charger dan baterai:

```
Panel  --> IN CN3791
           BAT+ CN --> VIN+ [INA219] VIN- --> rail (+) : +baterai, +boost
           BAT- CN -------------------------> rail (-) : -baterai, -boost, GND ESP32, GND INA219
```

- Tegangan di VIN- = tegangan baterai, dipakai untuk persen baterai.
- Arus lewat shunt = arus cas dari panel, dipakai untuk status `mengisi` / `penuh` / `tidak`.
- BAT+ CN dan VIN+ harus di baris breadboard sendiri, tidak boleh nyambung ke rail +. VIN- jangan pernah ke rail −.

Daya lampu (V, mA, W, Wh) masih dihitung perkiraan dan ditandai `simulasi`. Kalau nanti ditambah INA219 kedua di jalur 5 V LED, solder jumper A0 di modul itu supaya alamatnya 0x41, dan kode otomatis memakainya.

Status cas berubah ke `mengisi` saat arus di atas 10 mA dan kembali saat di bawah 5 mA (`ARUS_MULAI_CAS`, `ARUS_BERHENTI_CAS`). Kalau pengisian berhenti dengan tegangan minimal 4.15 V, statusnya `penuh`. Cahaya senter atau lampu ruangan biasanya terlalu lemah untuk melewati 10 mA, jadi tes pengisian di bawah matahari.

Persen baterai dihitung dari tegangan memakai tabel perkiraan Li-ion di kode (`TABEL_VOLT` dan `TABEL_PERSEN`), lalu diinterpolasi:

| Tegangan | 4.20 | 4.11 | 4.02 | 3.95 | 3.87 | 3.84 | 3.80 | 3.77 | 3.73 | 3.69 | 3.61 | 3.27 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Persen | 100 | 90 | 80 | 70 | 60 | 50 | 40 | 30 | 20 | 10 | 5 | 0 |

Ini perkiraan, bukan pengukuran kapasitas. Saat sedang dicas, tegangan baterai terbaca lebih tinggi dari isinya, jadi persennya ikut naik. Saat tes lewat USB tanpa baterai, persen akan terbaca 0%.

Tes yang sudah dilakukan: dengan resistor 220 Ω dari baris BAT+ CN/VIN+ ke rail −, INA219 membaca −18,6 mA (sesuai 4,09 V / 220 Ω). Arah kabelnya sudah benar, jadi arus cas nanti terbaca plus. Kode tes tanpa WiFi ada di `esp32/tes_lengkap/tes_lengkap.ino`.

## 1. Siapkan Node-RED

1. Pastikan penyimpanan context ke file sudah aktif di `~/.node-red/settings.js` agar nilai Wh (F1) dan hasil uji energi (F4) tidak hilang saat Node-RED restart:
   ```js
   contextStorage: {
       default: {
           module: "localfilesystem"
       },
   },
   ```
   Pastikan juga `functionExternalModules: true` tetap aktif agar node function `Format CSV` dan `Uji energi` bisa memakai modul `fs`.
2. Jalankan `node-red`, buka `http://localhost:1880`.
3. Menu kanan atas > Manage palette > Install, pasang:
   - `node-red-dashboard`
   - `node-red-contrib-aedes` (broker MQTT, jadi tidak perlu install Mosquitto)
4. Menu > Import > pilih `node-red/solight_flow.json` > Import, lalu klik Deploy.
5. Kalau muncul pop-up Windows Firewall untuk Node.js, klik Allow. Tanpa ini ESP32 tidak bisa konek ke laptop.
6. Cek IP laptop: buka CMD, ketik `ipconfig`, catat IPv4 di bagian Wi-Fi.

Kalau di laptop sudah ada Mosquitto yang jalan di port 1883, node broker di flow akan gagal. Matikan salah satunya.

## 2. Upload ke ESP32

1. Install library lewat Library Manager: `PubSubClient` (Nick O'Leary) dan `Adafruit INA219`.
2. Buka `solight_esp32.ino`, ganti bagian ini:
   ```cpp
   const char* WIFI_SSID = "NAMA_WIFI";
   const char* WIFI_PASS = "PASSWORD_WIFI";
   const char* MQTT_SERVER = "192.168.1.10"; // IP laptop dari ipconfig
   ```
3. ESP32 cuma bisa WiFi 2.4 GHz. Kalau pakai hotspot HP, set ke 2.4 GHz.
4. Upload, buka Serial Monitor 115200. Kalau benar akan muncul `WiFi tersambung` lalu `Konek ke MQTT... berhasil`.

## 3. Buka dashboard

- Dashboard Node-RED: `http://localhost:1880/ui` (dari HP: `http://IP-LAPTOP:1880/ui`)
- Isi dashboard Node-RED: group **Sensor**, **Lampu**, **Energi** (Wh tahan restart dari F1), **Baterai** (F3: gauge %, tegangan, status cas, masuk dari panel), dan **Uji** (F4: status uji dan hasil terakhir).

## 4. Dashboard web (React)

Versi tampilan utama yang lega dengan **3 tab dalam 1 halaman** (navigasi **dock bawah**, tema gelap **Midnight Slate**, font lokal `Space Grotesk` + `JetBrains Mono`). Data diambil langsung dari broker di Node-RED lewat WebSocket port 9001, jadi Node-RED tetap harus jalan.

```
cd web
npm install
npm run dev
```

Buka `http://localhost:5173`. Dari HP yang satu WiFi, buka `http://IP-LAPTOP:5173`. Kalau Windows Firewall bertanya untuk port 9001 atau 5173, klik Allow.

Struktur 3 tab:
- **Pantau**: maket 3 tiang dengan animasi mobil otomatis saat IR aktif, kecerahan lampu + indikator hitung mundur jeda tahan 10 detik, pilihan mode adaptif (`If/Else` & `Fuzzy`, terkunci saat uji energi berjalan), riwayat kecerahan 60 detik, dan pembacaan sensor LDR/IR.
- **Daya & Baterai**: grafik daya jalur LED 5 menit + total Wh tahan restart dari Node-RED (F1), serta grafik arus cas panel surya 5 menit + kartu baterai 18650 (F3).
- **Uji Energi**: pilih mode (`If/Else`, `Fuzzy`, `Paksa 100%`) dan durasi (`5`, `10`, `30` menit), progres live dari Node-RED, serta tabel hasil uji tersimpan lengkap dengan `% hemat` terhadap `Paksa 100%` (F4).
- **Header & Strip Koneksi**: ikon baterai adaptif, ikon sinyal 3 batang untuk status ESP32, strip peringatan otomatis saat Node-RED atau ESP32 putus, dan pita progres jika uji energi sedang berjalan.

| File | Isi |
|---|---|
| `src/config.js` | alamat broker, semua topic MQTT, batas offline, persen redup, jeda tahan |
| `src/useSolight.js` | koneksi MQTT (`solight/data`, `solight/energi`, `solight/uji`), riwayat 5 menit (`w`, `cas_ma`, `bat_pct`), perintah mode & uji |
| `src/components/` | `Header`, `Dock`, `Maket`, `StatusLampu`, `Riwayat`, `Sensor`, `Energi`, `Baterai`, `UjiEnergi` |

Kalau `PERSEN_KOSONG` atau `JEDA_TAHAN` di ESP32 diubah, samakan juga `PERSEN_REDUP` dan `JEDA_TAHAN_DETIK` di `src/config.js`.

## 5. Pengujian tanpa ESP32 (`tools/fake_esp32.js`)

Untuk mengetes F1 sampai F4 sebelum menghubungkan alat asli, jalankan Node-RED (flow sudah di-Deploy), lalu jalankan simulator:

```
node tools/fake_esp32.js
```

Opsi tambahan untuk menguji semua kondisi baterai (F3) dan mode:

```
node tools/fake_esp32.js --bat mengisi   # sedang mengisi dari panel surya (bawaan)
node tools/fake_esp32.js --bat penuh     # baterai penuh, charger berhenti
node tools/fake_esp32.js --bat tidak     # malam / tidak mengisi
node tools/fake_esp32.js --bat lemah     # baterai < 20% (angka persen merah)
node tools/fake_esp32.js --bat putus     # INA219 baterai (0x40) tidak terbaca
```

## Topic MQTT

| Topic | Arah | Keterangan |
|---|---|---|
| `solight/data` | ESP32 -> Node-RED / Web | JSON 17 field tiap 1 detik |
| `solight/perintah` | Web / Node-RED -> ESP32 & Node-RED | `adaptif`, `fuzzy`, `paksa100`, `reset` (reset mengosongkan Wh di ESP32 sekaligus Node-RED) |
| `solight/energi` *(retained)* | Node-RED -> Web | Total Wh tahan restart dari F1, contoh `{"wh":0.0123,"sejak":"2026-12-15 08:00:00"}` |
| `solight/uji/perintah` | Web / Node-RED -> Node-RED | `{"aksi":"mulai","mode":"adaptif","durasi_menit":10}`, `{"aksi":"batal"}`, `{"aksi":"hapus"}` |
| `solight/uji` *(retained)* | Node-RED -> Web | Status uji berjalan (`status`, `mode`, `sisa_detik`, `wh`, `mobil`, `valid`) dan daftar `hasil` |

Contoh payload `solight/data`:

```json
{"ldr":3540,"gelap":true,"ir":false,"lampu":30,"mode":"adaptif","v":5.00,"ma":5.2,"w":0.026,"wh":0.0012,"sumber":"simulasi","bat_ok":true,"bat_v":3.91,"bat_pct":65,"cas":"mengisi","cas_ma":96.4,"cas_mah":12.3,"cas_wh":0.0481}
```

| Field | Arti |
|---|---|
| ldr | nilai mentah LDR (0-4095), makin gelap makin besar |
| gelap | hasil cek LDR |
| ir | true kalau IR mendeteksi mobil |
| lampu | kecerahan lampu dalam persen |
| mode | `adaptif` (if/else), `fuzzy`, atau `paksa100` |
| v, ma, w | tegangan, arus, daya di jalur LED |
| wh | total energi sejak ESP32 nyala atau sejak tombol reset |
| sumber | `ina219` kalau INA219 LED (0x41) terpasang, `simulasi` kalau belum (angka perkiraan) |
| bat_ok | true kalau INA219 baterai (0x40) terbaca |
| bat_v | tegangan baterai, sudah dihaluskan |
| bat_pct | perkiraan persen baterai dari tabel tegangan |
| cas | `mengisi`, `penuh`, `tidak`, atau `tidak_ada` (INA219 baterai tidak terbaca) |
| cas_ma | arus dari charger ke baterai, plus = sedang mengisi |
| cas_mah, cas_wh | total muatan dan energi dari panel sejak ESP32 nyala |

## Mode Fuzzy

Mode if/else hanya punya tiga nilai (0%, 30%, 100%). Mode fuzzy (Sugeno) membuat kecerahan berubah bertahap, dan bisa dipilih dari tombol di dashboard tanpa upload ulang. Fungsinya `hitungFuzzy()` di kode ESP32.

Input:

| Input | Cara hitung | Himpunan (trapesium) |
|---|---|---|
| Tingkat terang | dari LDR, 0 = gelap (LDR 3000), 100 = terang (LDR 800) | Gelap (-1, 0, 22, 48), Redup (22, 42, 52, 72), Terang (55, 72, 100, 101) |
| Waktu sejak mobil | lama tanpa mobil dibagi `JEDA_TAHAN`, maksimal 1.2 | Baru (-0.1, 0, 0.55, 0.95), Transisi (0.55, 0.85, 0.92, 1.05), Sepi (0.88, 1.0, 1.2, 1.3) |

Aturan (bobot = nilai minimum dua input, hasil = rata-rata berbobot):

| Kondisi | Kecerahan |
|---|---|
| Terang | 0% |
| Redup dan Sepi | 18% |
| Redup dan Transisi | 42% |
| Redup dan Baru | 68% |
| Gelap dan Sepi | 30% |
| Gelap dan Transisi | 65% |
| Gelap dan Baru | 100% |

Hasil hitungan rumus untuk beberapa nilai (bukan hasil pengukuran, `JEDA_TAHAN` 10 detik):

| LDR \ detik sejak mobil | 0 | 6 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|
| 3500 (gelap) | 100 | 94 | 76 | 64 | 40 | 30 |
| 2300 | 86 | 78 | 67 | 53 | 36 | 25 |
| 1900 (sore) | 68 | 64 | 50 | 41 | 25 | 18 |
| 800 (terang) | 0 | 0 | 0 | 0 | 0 | 0 |

Bedanya dengan if/else: lampu turun pelan dari 100% ke 30% di akhir jeda tahan, bukan langsung, dan saat sore (LDR di tengah) lampu sudah menyala sebagian.

## Pengaturan di kode ESP32

| Konstanta | Isi sekarang | Keterangan |
|---|---|---|
| `LDR_TERANG`, `LDR_GELAP` | 800, 3000 | dari hasil tes LDR, kalibrasi ulang di ruang demo |
| `PERSEN_ADA_MOBIL` | 100 | kecerahan saat IR mendeteksi mobil |
| `PERSEN_KOSONG` | 30 | kecerahan saat gelap tanpa mobil |
| `JEDA_TAHAN` | 10000 | 10 detik untuk demo, 180000 untuk 3 menit |
| `JUMLAH_LAMPU` | 2 | dipakai untuk hitung arus simulasi, ganti 6 kalau sudah 6 LED |

Logikanya ikut dokumen rancangan: terang 0%, gelap tanpa mobil 30%, mobil terdeteksi 100% dan bertahan selama `JEDA_TAHAN` sejak deteksi terakhir.

## Log CSV & Cara Uji Energi untuk Laporan

1. **Log detik-per-detik (`log_solight_v2.csv`)** — ditulis otomatis di folder proyek dengan baris judul (18 kolom) dan format waktu nol di depan (`2026-12-15 08:05:03`):
   ```
   waktu,ldr,gelap,ir,lampu,mode,v,ma,w,wh_esp,wh_nr,sumber,bat_ok,bat_v,bat_pct,cas,cas_ma,cas_mah
   ```
   Pemisah desimal tetap titik. Di Excel berbahasa Indonesia, buka lewat **Data > From Text/CSV** lalu pilih pemisah desimal titik.

2. **Hasil Mode Uji Energi (`hasil_uji.csv`)** — ditulis otomatis setiap kali uji di tab **Uji Energi** selesai:
   ```
   waktu,mode,durasi_menit,wh,mobil,rata_lampu,sumber,valid
   ```
   **Cara ambil data adil untuk laporan**:
   - Tutup sensor LDR agar terbaca gelap, gunakan pola lewat mobil yang sama (misalnya tiap 30 detik).
   - Buka tab **Uji Energi**, pilih durasi (5, 10, atau 30 menit).
   - Jalankan **Paksa 100%** lebih dulu sebagai pembanding, lalu jalankan **If/Else** dan **Fuzzy** dengan durasi yang sama.
   - Uji tetap berjalan di Node-RED meski browser ditutup. Jika ESP32 putus > 5 detik atau `sumber` berubah di tengah uji, hasil ditandai `Tidak valid` dan tidak dipakai sebagai pembanding.

## Kalau ada masalah

| Gejala | Cek |
|---|---|
| Serial: `Konek ke MQTT... gagal, kode: -2` | IP laptop salah, firewall memblokir, atau flow belum di-Deploy |
| Serial: `WiFi gagal` | SSID/password salah atau WiFi 5 GHz |
| Dashboard ESP32 `Offline` | ESP32 tidak kirim data lebih dari 5 detik, lihat Serial Monitor |
| Mode tertulis `(simulasi)` | normal selama belum ada INA219 kedua (0x41) di jalur LED |
| Serial: `INA219 baterai (0x40) tidak ada` | cek SDA 21, SCL 22, VCC 3V3, dan GND modul |
| `cas_ma` minus saat panel kena matahari | kabel VIN+ dan VIN- tertukar |
| `cas_ma` sekitar 0 padahal lampu merah CN3791 menyala | cahaya terlalu lemah (senter, lampu ruangan), coba di bawah matahari langsung |
| Web: "Belum terhubung ke broker" | Node-RED belum jalan, flow belum di-Deploy, atau port 9001 diblokir firewall |
| Wh kembali ke 0 setelah Node-RED restart | cek `contextStorage: localfilesystem` di `~/.node-red/settings.js`, lalu restart Node-RED |