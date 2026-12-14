import { useState } from "react";
import { PlayIcon, StopIcon, TrashIcon, WarningIcon } from "@phosphor-icons/react";

const MODE_OPSI = [
  { id: "adaptif", label: "If/Else" },
  { id: "fuzzy", label: "Fuzzy" },
  { id: "paksa100", label: "Paksa 100%" },
];

const DURASI_OPSI = [5, 10, 30];

function labelMode(m) {
  if (m === "adaptif") return "If/Else";
  if (m === "fuzzy") return "Fuzzy";
  if (m === "paksa100") return "Paksa 100%";
  return m || "-";
}

function formatSisa(detik) {
  const s = Math.max(0, Math.round(Number(detik || 0)));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function cariPembanding(row, daftar) {
  for (let i = daftar.length - 1; i >= 0; i--) {
    const b = daftar[i];
    if (
      b.valid &&
      b.mode === "paksa100" &&
      b.durasi_menit === row.durasi_menit &&
      b.sumber === row.sumber &&
      Number(b.wh) > 0
    ) {
      return b;
    }
  }
  return null;
}

export default function UjiEnergi({ uji, broker, espOnline, kirimPerintahUji }) {
  const [modePilih, setModePilih] = useState("paksa100");
  const [durasiPilih, setDurasiPilih] = useState(10);

  const ujiJalan = uji?.status === "jalan";
  const hasil = Array.isArray(uji?.hasil) ? uji.hasil : [];
  const bisaMulai = !ujiJalan && broker === "terhubung" && espOnline;

  function mulai() {
    kirimPerintahUji({ aksi: "mulai", mode: modePilih, durasi_menit: durasiPilih });
  }

  function batal() {
    if (window.confirm("Batalkan uji energi yang sedang berjalan? Data uji ini tidak akan disimpan.")) {
      kirimPerintahUji({ aksi: "batal" });
    }
  }

  function hapusSemua() {
    if (window.confirm("Hapus daftar hasil uji dari tampilan dashboard?")) {
      kirimPerintahUji({ aksi: "hapus" });
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-400/15 bg-kartu p-4 sm:p-5">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
              Mode Uji Energi
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {MODE_OPSI.map((opt) => {
                const aktif = modePilih === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={ujiJalan}
                    onClick={() => setModePilih(opt.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      ujiJalan ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                    } ${
                      aktif
                        ? "border-aksen bg-kartu-2 text-slate-100"
                        : "border-slate-400/15 bg-white/[0.02] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <p className="mt-4 text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
              Durasi
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DURASI_OPSI.map((menit) => {
                const aktif = durasiPilih === menit;
                return (
                  <button
                    key={menit}
                    type="button"
                    disabled={ujiJalan}
                    onClick={() => setDurasiPilih(menit)}
                    className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                      ujiJalan ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                    } ${
                      aktif
                        ? "border-aksen bg-kartu-2 text-slate-100"
                        : "border-slate-400/15 bg-white/[0.02] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {menit} mnt
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!bisaMulai}
                onClick={mulai}
                className={`inline-flex items-center gap-1.5 rounded-lg bg-aksen px-4 py-2 text-xs font-bold text-slate-950 transition-opacity ${
                  bisaMulai ? "cursor-pointer hover:opacity-90" : "cursor-not-allowed opacity-40"
                }`}
              >
                <PlayIcon size={14} weight="fill" />
                Mulai Uji
              </button>

              {ujiJalan && (
                <button
                  type="button"
                  onClick={batal}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-400/10 px-4 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-400/20"
                >
                  <StopIcon size={14} weight="fill" />
                  Batalkan
                </button>
              )}
            </div>

            {!espOnline && !ujiJalan && (
              <p className="mt-2.5 text-xs text-slate-400">
                Pastikan broker Node-RED dan ESP32 terhubung sebelum memulai uji.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
                Progres Node-RED
              </p>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                  ujiJalan
                    ? "border-emerald-400/35 bg-emerald-400/10 text-ok"
                    : "border-slate-400/20 bg-kartu-2 text-slate-300"
                }`}
              >
                {ujiJalan ? `BERJALAN · ${labelMode(uji.mode)}` : "SIAP"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-slate-400/15 bg-kartu-2 p-3">
                <span className="text-[11px] text-slate-400">Sisa Waktu</span>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-100">
                  {ujiJalan ? formatSisa(uji.sisa_detik) : "--:--"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-400/15 bg-kartu-2 p-3">
                <span className="text-[11px] text-slate-400">Wh Uji</span>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-100">
                  {ujiJalan ? Number(uji.wh || 0).toFixed(4) : "0.0000"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-400/15 bg-kartu-2 p-3">
                <span className="text-[11px] text-slate-400">Mobil</span>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-100">
                  {ujiJalan ? uji.mobil || 0 : 0}
                </p>
              </div>
            </div>

            {ujiJalan && uji.valid === false && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-400/35 bg-red-400/10 px-3 py-2 text-xs text-red-200">
                <WarningIcon size={16} className="mt-0.5 shrink-0 text-bahaya" />
                <span>Uji ditandai tidak valid karena ESP32 sempat putus &gt; 5 detik atau sumber berubah.</span>
              </div>
            )}

            <p className="mt-3 text-xs text-slate-400">
              Logika uji berjalan di Node-RED, jadi uji tetap selesai dan tersimpan meski browser ditutup.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-400/15 bg-kartu p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
              Hasil Uji Tersimpan (hasil_uji.csv)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Pembanding otomatis memakai hasil Paksa 100% terakhir yang valid dengan durasi dan sumber sama.
            </p>
          </div>
          {hasil.length > 0 && (
            <button
              type="button"
              onClick={hapusSemua}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-400/25 bg-kartu-2 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-red-400/40 hover:text-red-200"
            >
              <TrashIcon size={14} />
              Hapus
            </button>
          )}
        </div>

        {hasil.length === 0 ? (
          <p className="mt-4 rounded-xl border border-slate-400/10 bg-kartu-2/50 px-4 py-6 text-center text-sm text-slate-400">
            Belum ada hasil uji. Jalankan <strong>Paksa 100%</strong> dulu sebagai pembanding, lalu bandingkan dengan{" "}
            <strong>If/Else</strong> dan <strong>Fuzzy</strong> pada durasi yang sama.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-400/15 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  <th className="px-2 py-2.5">Waktu</th>
                  <th className="px-2 py-2.5">Mode</th>
                  <th className="px-2 py-2.5">Durasi</th>
                  <th className="px-2 py-2.5">Wh</th>
                  <th className="px-2 py-2.5">Mobil</th>
                  <th className="px-2 py-2.5">Rata Lampu</th>
                  <th className="px-2 py-2.5">Sumber</th>
                  <th className="px-2 py-2.5">Hemat vs Paksa 100%</th>
                </tr>
              </thead>
              <tbody className="font-mono text-xs text-slate-200">
                {hasil.map((row, idx) => {
                  const pembanding = row.valid && row.mode !== "paksa100" ? cariPembanding(row, hasil) : null;
                  const hemat =
                    pembanding && pembanding.wh > 0
                      ? ((pembanding.wh - Number(row.wh)) / pembanding.wh) * 100
                      : null;

                  return (
                    <tr
                      key={`${row.waktu}-${idx}`}
                      className={`border-b border-slate-400/10 last:border-b-0 ${!row.valid ? "opacity-65" : ""}`}
                    >
                      <td className="px-2 py-2.5 whitespace-nowrap text-slate-300">{row.waktu}</td>
                      <td className="px-2 py-2.5 whitespace-nowrap font-sans font-semibold text-slate-100">
                        {labelMode(row.mode)}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">{row.durasi_menit} mnt</td>
                      <td className="px-2 py-2.5 whitespace-nowrap tabular-nums">{Number(row.wh).toFixed(4)}</td>
                      <td className="px-2 py-2.5 whitespace-nowrap tabular-nums">{row.mobil}</td>
                      <td className="px-2 py-2.5 whitespace-nowrap tabular-nums">{row.rata_lampu}%</td>
                      <td className="px-2 py-2.5 whitespace-nowrap">
                        <span className="rounded border border-slate-400/20 bg-kartu-2 px-1.5 py-0.5 text-[10.5px] uppercase text-slate-300">
                          {row.sumber}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 font-sans">
                        {!row.valid ? (
                          <span className="rounded border border-red-400/35 bg-red-400/10 px-2 py-0.5 font-mono text-[11px] text-bahaya">
                            Tidak valid
                          </span>
                        ) : row.mode === "paksa100" ? (
                          <span className="text-xs text-slate-400">Pembanding</span>
                        ) : hemat !== null ? (
                          <span className={`font-mono font-bold ${hemat >= 0 ? "text-ok" : "text-bahaya"}`}>
                            {hemat.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Jalankan Paksa 100% dulu dengan durasi yang sama
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}