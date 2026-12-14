// Broker aedes di Node-RED, port WebSocket 9001.
// Pakai hostname halaman ini supaya kalau dibuka dari HP lewat IP laptop tetap konek.
export const BROKER_URL = `ws://${window.location.hostname}:9001`;

export const TOPIC_DATA = "solight/data";
export const TOPIC_PERINTAH = "solight/perintah";
export const TOPIC_ENERGI = "solight/energi";
export const TOPIC_UJI = "solight/uji";
export const TOPIC_UJI_PERINTAH = "solight/uji/perintah";

export const BATAS_OFFLINE = 5000; // ms tanpa data, ESP32 dianggap offline
export const PANJANG_RIWAYAT = 300; // ESP32 kirim tiap 1 detik, jadi 300 = 5 menit

// samakan dengan PERSEN_KOSONG dan JEDA_TAHAN di kode ESP32
export const PERSEN_REDUP = 30;
export const JEDA_TAHAN_DETIK = 10;