import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { WarningIcon } from "@phosphor-icons/react";

function jam(waktu) {
  return new Date(waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function Baris({ label, nilai, catatan }) {
  return (
    <div className="border-b border-slate-400/10 py-2.5 last:border-b-0">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="text-xs text-slate-400">{label}</dt>
        <dd className="text-right font-mono text-sm tabular-nums text-slate-100">{nilai}</dd>
      </div>
      {catatan && <p className="mt-1 text-[11px] text-slate-400">{catatan}</p>}
    </div>
  );
}

export default function Baterai({ data, riwayat }) {
  const batOk = Boolean(data.bat_ok);
  const batPct = Math.max(0, Math.min(100, Math.round(Number(data.bat_pct || 0))));
  const batV = Number(data.bat_v || 0);
  const casMa = Number(data.cas_ma || 0);
  const casMah = Number(data.cas_mah || 0);
  const casWh = Number(data.cas_wh || 0);
  const lemah = batOk && batPct < 20;

  let statusTeks = "Tidak mengisi";
  let statusCatatan = "Malam, atau cahaya panel surya belum cukup.";
  if (data.cas === "mengisi") {
    statusTeks = `Mengisi dari panel, ${Math.round(casMa)} mA`;
    statusCatatan = "Persen baterai terbaca lebih tinggi dari kondisi diam saat sedang mengisi.";
  } else if (data.cas === "penuh") {
    statusTeks = "Penuh, charger berhenti";
    statusCatatan = null;
  }

  let warnaBar = "bg-slate-200";
  if (lemah) warnaBar = "bg-bahaya";
  else if (data.cas === "mengisi") warnaBar = "bg-aksen";
  else if (data.cas === "penuh") warnaBar = "bg-ok";

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div>
        <h2 className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
          Arus Cas Panel Surya (mA), 5 Menit Terakhir
        </h2>
        <div className="mt-4 h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={riwayat} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
              <CartesianGrid stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis
                dataKey="waktu"
                tickFormatter={jam}
                stroke="#64748b"
                fontSize={11}
                minTickGap={40}
                tickLine={false}
              />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[0, "auto"]}
                tickFormatter={(nilai) => `${Math.round(Number(nilai))}`}
              />
              <Tooltip
                labelFormatter={jam}
                formatter={(nilai) => [`${Number(nilai).toFixed(1)} mA`, "Arus cas"]}
                contentStyle={{
                  background: "#0f172a",
                  border: "1px solid rgba(148,163,184,0.28)",
                  borderRadius: 8,
                  color: "#f1f5f9",
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="cas_ma"
                stroke="#38bdf8"
                strokeWidth={1.6}
                fill="#38bdf8"
                fillOpacity={0.12}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <p className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
          Baterai 18650 (INA219 0x40)
        </p>

        {!batOk ? (
          <div className="mt-3 rounded-xl border border-red-400/35 bg-red-400/10 p-4 text-sm text-red-200">
            <div className="flex items-start gap-2.5">
              <WarningIcon size={20} className="mt-0.5 shrink-0 text-bahaya" />
              <div>
                <p className="font-semibold text-red-100">INA219 baterai (0x40) tidak terbaca.</p>
                <p className="mt-1 text-xs text-red-200/90">
                  Cek SDA 21, SCL 22, VCC 3V3, dan GND. Angka baterai tidak ditampilkan sampai sensor terbaca.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className={`font-mono text-4xl font-bold tabular-nums ${lemah ? "text-bahaya" : "text-slate-100"}`}>
                {batPct}
                <span className="ml-1 text-lg font-medium text-slate-400">%</span>
              </p>
              {lemah && (
                <span className="rounded border border-red-400/35 bg-red-400/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-bahaya">
                  BATERAI LEMAH
                </span>
              )}
            </div>

            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-400/15">
              <div
                className={`h-full rounded-full transition-all duration-300 ${warnaBar}`}
                style={{ width: `${batPct}%` }}
              />
            </div>

            <dl className="mt-4">
              <Baris label="Tegangan" nilai={`${batV.toFixed(2)} V`} />
              <Baris label="Status cas" nilai={statusTeks} catatan={statusCatatan} />
              <Baris label="Masuk dari panel" nilai={`${casMah.toFixed(1)} mAh · ${casWh.toFixed(4)} Wh`} />
            </dl>
          </>
        )}
      </div>
    </div>
  );
}