import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";

function jam(waktu) {
  return new Date(waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function Baris({ label, nilai, satuan }) {
  return (
    <div className="flex items-baseline justify-between border-b border-slate-400/10 py-2.5 last:border-b-0">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="font-mono text-sm tabular-nums text-slate-100">
        {nilai} <span className="text-xs text-slate-400">{satuan}</span>
      </dd>
    </div>
  );
}

export default function Energi({ data, energi, riwayat, kirimPerintah }) {
  const simulasi = data.sumber !== "ina219";
  const pakaiNodeRed = energi && typeof energi.wh === "number";
  const whTampil = pakaiNodeRed ? energi.wh : Number(data.wh || 0);

  function reset() {
    if (window.confirm("Reset total energi di Node-RED dan ESP32 ke 0 Wh? Lakukan ini sebelum mulai pengujian baru.")) {
      kirimPerintah("reset");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div>
        <h2 className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
          Daya Jalur LED (Watt), 5 Menit Terakhir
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
                tickFormatter={(nilai) => Number(nilai).toFixed(3)}
              />
              <Tooltip
                labelFormatter={jam}
                formatter={(nilai) => [`${Number(nilai).toFixed(3)} W`, "Daya"]}
                contentStyle={{
                  background: "#0f172a",
                  border: "1px solid rgba(148,163,184,0.28)",
                  borderRadius: 8,
                  color: "#f1f5f9",
                  fontSize: 12,
                }}
              />
              <Area
                type="stepAfter"
                dataKey="w"
                stroke="#e2e8f0"
                strokeWidth={1.6}
                fill="#cbd5e1"
                fillOpacity={0.1}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
              Energi Terpakai
              <span className="rounded border border-slate-400/20 bg-kartu-2 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-normal text-slate-200">
                {simulasi ? "SIMULASI" : "INA219"}
              </span>
            </p>
            <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-slate-100">
              {whTampil.toFixed(4)} <span className="text-base font-medium text-slate-400">Wh</span>
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-400">
              {pakaiNodeRed
                ? `Dihitung Node-RED sejak ${energi.sejak || "-"}`
                : "Dari ESP32 (menunggu topic solight/energi)"}
            </p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-400/25 bg-kartu-2 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-slate-300/40 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aksen"
          >
            <ArrowCounterClockwiseIcon size={15} />
            Reset
          </button>
        </div>

        <dl className="mt-4">
          <Baris label="Daya" nilai={Number(data.w || 0).toFixed(3)} satuan="W" />
          <Baris label="Tegangan" nilai={Number(data.v || 0).toFixed(2)} satuan="V" />
          <Baris label="Arus" nilai={Number(data.ma || 0).toFixed(1)} satuan="mA" />
        </dl>

        <p className="mt-3 text-xs text-slate-400">
          {simulasi
            ? "INA219 jalur LED belum terpasang, angka listrik masih perkiraan dari persen PWM. Pisahkan dari data pengukuran fisik."
            : "Diukur langsung oleh INA219 di jalur 5 V LED."}
        </p>
      </div>
    </div>
  );
}