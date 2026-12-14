import { useState } from "react";
import { WifiSlashIcon } from "@phosphor-icons/react";
import useSolight from "./useSolight";
import { BROKER_URL } from "./config";
import Header from "./components/Header";
import Dock from "./components/Dock";
import Maket from "./components/Maket";
import StatusLampu from "./components/StatusLampu";
import Riwayat from "./components/Riwayat";
import Sensor from "./components/Sensor";
import Energi from "./components/Energi";
import Baterai from "./components/Baterai";
import UjiEnergi from "./components/UjiEnergi";

function Kartu({ children, className = "" }) {
  return (
    <section className={`rounded-2xl border border-slate-400/15 bg-kartu p-4 sm:p-5 ${className}`}>
      {children}
    </section>
  );
}

function labelMode(m) {
  if (m === "adaptif") return "IF/ELSE";
  if (m === "fuzzy") return "FUZZY";
  if (m === "paksa100") return "PAKSA 100%";
  return String(m || "-").toUpperCase();
}

function formatSisa(detik) {
  const s = Math.max(0, Math.round(Number(detik || 0)));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function PeringatanKoneksi({ broker, espOnline, terakhir, adaData }) {
  if (broker === "terhubung" && (!adaData || espOnline)) return null;

  let pesan = "";
  if (broker === "putus") {
    pesan = `Koneksi ke Node-RED (${BROKER_URL}) terputus. Mencoba menyambung ulang tiap 3 detik.`;
  } else if (broker === "menghubungkan" && adaData) {
    pesan = `Menyambung ulang ke broker Node-RED (${BROKER_URL})...`;
  } else if (adaData && !espOnline) {
    const jam = new Date(terakhir).toLocaleTimeString("id-ID");
    pesan = `ESP32 tidak mengirim data sejak ${jam} (> 5 detik). Cek Wi-Fi atau daya alat; angka di bawah adalah data terakhir.`;
  } else {
    return null;
  }

  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-400/35 bg-red-400/10 px-4 py-2.5 text-xs text-red-200 sm:text-sm"
    >
      <WifiSlashIcon size={18} className="mt-0.5 shrink-0 text-bahaya" />
      <span>{pesan}</span>
    </div>
  );
}

function Menunggu({ broker }) {
  if (broker === "terhubung") {
    return (
      <Kartu className="mt-2">
        <h2 className="font-semibold text-slate-100">Broker terhubung, menunggu data dari ESP32</h2>
        <p className="mt-2 text-sm text-slate-400">
          Cek Serial Monitor ESP32 (harus muncul &ldquo;Konek ke MQTT... berhasil&rdquo;) atau jalankan simulator{" "}
          <code className="rounded bg-kartu-2 px-1.5 py-0.5 font-mono text-xs text-slate-200">
            node tools/fake_esp32.js
          </code>
          .
        </p>
      </Kartu>
    );
  }

  return (
    <Kartu className="mt-2">
      <h2 className="font-semibold text-slate-100">Belum terhubung ke broker {BROKER_URL}</h2>
      <p className="mt-2 text-sm text-slate-400">
        Jalankan Node-RED dan pastikan flow SOLIGHT sudah di-Deploy. Web ini mencoba konek lagi tiap 3 detik.
      </p>
    </Kartu>
  );
}

export default function App() {
  const [tab, setTab] = useState("pantau");
  const {
    broker,
    data,
    energi,
    uji,
    riwayat,
    espOnline,
    terakhir,
    terakhirIr,
    sekarang,
    kirimPerintah,
    kirimPerintahUji,
  } = useSolight();

  const ujiJalan = uji?.status === "jalan";

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 pt-6 pb-28 sm:px-6">
      <Header broker={broker} espOnline={espOnline} data={data} />

      <PeringatanKoneksi
        broker={broker}
        espOnline={espOnline}
        terakhir={terakhir}
        adaData={Boolean(data)}
      />

      {ujiJalan && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-aksen/30 bg-aksen/10 px-4 py-2.5 text-xs text-sky-100">
          <span className="font-mono">
            UJI BERJALAN &middot; {labelMode(uji.mode)} &middot; SISA {formatSisa(uji.sisa_detik)} &middot;{" "}
            {Number(uji.wh || 0).toFixed(4)} Wh
            {uji.valid === false ? " · TIDAK VALID" : ""}
          </span>
          {tab !== "uji" && (
            <button
              type="button"
              onClick={() => setTab("uji")}
              className="cursor-pointer font-semibold text-aksen underline underline-offset-2 hover:text-sky-200"
            >
              Lihat Uji
            </button>
          )}
        </div>
      )}

      {!data && tab !== "uji" && <Menunggu broker={broker} />}

      {data && tab === "pantau" && (
        <main className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <Kartu className="flex items-center">
              <Maket data={data} />
            </Kartu>
            <Kartu>
              <StatusLampu
                data={data}
                kirimPerintah={kirimPerintah}
                uji={uji}
                terakhirIr={terakhirIr}
                sekarang={sekarang}
              />
            </Kartu>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <Kartu>
              <Riwayat riwayat={riwayat} />
            </Kartu>
            <Kartu>
              <Sensor data={data} riwayat={riwayat} sekarang={sekarang} />
            </Kartu>
          </div>
        </main>
      )}

      {data && tab === "daya" && (
        <main className="space-y-4">
          <Kartu>
            <Energi
              data={data}
              energi={energi}
              riwayat={riwayat}
              kirimPerintah={kirimPerintah}
            />
          </Kartu>
          <Kartu>
            <Baterai data={data} riwayat={riwayat} />
          </Kartu>
        </main>
      )}

      {tab === "uji" && (
        <main>
          <UjiEnergi
            uji={uji}
            broker={broker}
            espOnline={espOnline}
            kirimPerintahUji={kirimPerintahUji}
          />
        </main>
      )}

      <Dock tabAktif={tab} onPilih={setTab} ujiJalan={ujiJalan} />
    </div>
  );
}