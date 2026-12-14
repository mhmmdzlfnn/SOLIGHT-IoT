#!/usr/bin/env node
/**
 * ESP32 tiruan untuk menguji fitur Prioritas 1 (F1-F4) SOLIGHT tanpa alat fisik.
 *
 * Cara pakai:
 *   node tools/fake_esp32.js
 *   node tools/fake_esp32.js --bat mengisi | penuh | tidak | lemah | putus
 *   node tools/fake_esp32.js --mode adaptif | fuzzy | paksa100 --car-every 30
 *   node tools/fake_esp32.js --broker mqtt://localhost:1883 --ldr 3540 --sumber simulasi
 */

const path = require("path");

let mqtt;
try {
  mqtt = require(path.join(__dirname, "..", "web", "node_modules", "mqtt"));
} catch {
  mqtt = require("mqtt");
}

function getArg(name, fallback) {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1] !== undefined) {
    return process.argv[idx + 1];
  }
  return fallback;
}

const BROKER = getArg("broker", "mqtt://localhost:1883");
const BAT_PRESET = getArg("bat", "mengisi");
const CAR_EVERY = Number(getArg("car-every", "30"));
const LDR_BASE = Number(getArg("ldr", "3540"));
const SUMBER = getArg("sumber", "simulasi");
const JUMLAH_LAMPU = 2;
const JEDA_TAHAN_MS = 10000;
const PERSEN_REDUP = 30;

let mode = getArg("mode", "adaptif");
let whEsp = 0;
let casMah = 12.0;
let casWh = 0.047;
let lastDeteksiMs = 0;
let tick = 0;

function trap(x, a, b, c, d) {
  if (x <= a || x >= d) return 0;
  if (x >= b && x <= c) return 1;
  if (x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

function hitungFuzzy(ldr, lamaMs) {
  const terang = Math.max(0, Math.min(100, ((3000 - ldr) / (3000 - 800)) * 100));
  const rasio = Math.min(1.2, lamaMs / JEDA_TAHAN_MS);

  const mGelap = trap(terang, -1, 0, 22, 48);
  const mRedup = trap(terang, 22, 42, 52, 72);
  const mTerang = trap(terang, 55, 72, 100, 101);

  const mBaru = trap(rasio, -0.1, 0, 0.55, 0.95);
  const mTrans = trap(rasio, 0.55, 0.85, 0.92, 1.05);
  const mSepi = trap(rasio, 0.88, 1.0, 1.2, 1.3);

  const aturan = [
    [mTerang, 0],
    [Math.min(mRedup, mSepi), 18],
    [Math.min(mRedup, mTrans), 42],
    [Math.min(mRedup, mBaru), 68],
    [Math.min(mGelap, mSepi), 30],
    [Math.min(mGelap, mTrans), 65],
    [Math.min(mGelap, mBaru), 100],
  ];

  let pembilang = 0;
  let penyebut = 0;
  for (const [w, out] of aturan) {
    pembilang += w * out;
    penyebut += w;
  }
  return penyebut > 0 ? Math.round(pembilang / penyebut) : PERSEN_REDUP;
}

function dataBaterai(detikKe) {
  if (BAT_PRESET === "putus") {
    return { bat_ok: false, bat_v: 0, bat_pct: 0, cas: "tidak_ada", cas_ma: 0, cas_mah: 0, cas_wh: 0 };
  }
  if (BAT_PRESET === "lemah") {
    return { bat_ok: true, bat_v: 3.71, bat_pct: 14, cas: "tidak", cas_ma: 0.4, cas_mah: Number(casMah.toFixed(1)), cas_wh: Number(casWh.toFixed(4)) };
  }
  if (BAT_PRESET === "penuh") {
    return { bat_ok: true, bat_v: 4.19, bat_pct: 99, cas: "penuh", cas_ma: 2.1, cas_mah: Number(casMah.toFixed(1)), cas_wh: Number(casWh.toFixed(4)) };
  }
  if (BAT_PRESET === "tidak") {
    return { bat_ok: true, bat_v: 3.86, bat_pct: 58, cas: "tidak", cas_ma: 1.2, cas_mah: Number(casMah.toFixed(1)), cas_wh: Number(casWh.toFixed(4)) };
  }
  // default: mengisi dari panel surya dengan variasi arus ringan
  const arus = 92 + Math.sin(detikKe / 10) * 14;
  casMah += arus / 3600;
  casWh += (3.91 * arus) / 1000 / 3600;
  return {
    bat_ok: true,
    bat_v: 3.91,
    bat_pct: 65,
    cas: "mengisi",
    cas_ma: Number(arus.toFixed(1)),
    cas_mah: Number(casMah.toFixed(1)),
    cas_wh: Number(casWh.toFixed(4)),
  };
}

console.log(`SOLIGHT Fake ESP32 -> ${BROKER}`);
console.log(`Mode awal: ${mode} | Baterai: ${BAT_PRESET} | LDR: ${LDR_BASE} | Mobil tiap: ${CAR_EVERY}s | Sumber: ${SUMBER}`);

const client = mqtt.connect(BROKER, { reconnectPeriod: 2000 });

client.on("connect", () => {
  console.log("Terhubung ke broker MQTT. Subscribe solight/perintah...");
  client.subscribe("solight/perintah");
});

client.on("error", (err) => {
  console.error("MQTT error:", err.message);
});

client.on("message", (topic, msg) => {
  if (topic !== "solight/perintah") return;
  const cmd = msg.toString().trim();
  if (["adaptif", "fuzzy", "paksa100"].includes(cmd)) {
    mode = cmd;
    console.log(`>> Perintah mode diterima: ${mode}`);
  } else if (cmd === "reset") {
    whEsp = 0;
    console.log(">> Perintah reset diterima: wh ESP32 di-reset ke 0");
  }
});

setInterval(() => {
  tick += 1;
  const now = Date.now();
  const ldr = Math.max(0, Math.min(4095, Math.round(LDR_BASE + (Math.random() - 0.5) * 20)));
  const gelap = ldr >= 2000;

  // Mobil lewat selama 2 detik tiap CAR_EVERY detik
  const ir = CAR_EVERY > 0 && tick % CAR_EVERY >= 1 && tick % CAR_EVERY <= 2;
  if (ir) {
    lastDeteksiMs = now;
  }

  const pernah = lastDeteksiMs > 0;
  const lamaMs = pernah ? now - lastDeteksiMs : JEDA_TAHAN_MS * 2;
  const masihTahan = pernah && lamaMs < JEDA_TAHAN_MS;

  let lampu = PERSEN_REDUP;
  if (mode === "paksa100") {
    lampu = 100;
  } else if (mode === "fuzzy") {
    lampu = hitungFuzzy(ldr, lamaMs);
  } else if (!gelap) {
    lampu = 0;
  } else if (masihTahan) {
    lampu = 100;
  } else {
    lampu = PERSEN_REDUP;
  }

  // Simulasi listrik 2 LED 5 V (sekitar 8.6 mA per LED saat 100% -> 17.2 mA / 0.086 W)
  const v = 5.0;
  const ma = Number(((JUMLAH_LAMPU * 8.6 * lampu) / 100).toFixed(1));
  const w = Number(((v * ma) / 1000).toFixed(3));
  whEsp += w / 3600;

  const bat = dataBaterai(tick);

  const payload = {
    ldr,
    gelap,
    ir,
    lampu,
    mode,
    v,
    ma,
    w,
    wh: Number(whEsp.toFixed(4)),
    sumber: SUMBER,
    ...bat,
  };

  if (client.connected) {
    client.publish("solight/data", JSON.stringify(payload));
  }
  console.log(
    `[${new Date().toTimeString().slice(0, 8)}] mode=${mode} lampu=${lampu}% ir=${ir ? 1 : 0} w=${w.toFixed(3)}W wh_esp=${payload.wh.toFixed(4)} bat=${bat.bat_ok ? bat.bat_pct + "%" : "PUTUS"}(${bat.cas})`
  );
}, 1000);