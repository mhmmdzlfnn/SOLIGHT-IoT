const JUMLAH_DETIK = 60;

function jam(waktu) {
  return new Date(waktu).toLocaleTimeString("id-ID");
}

export default function Riwayat({ riwayat }) {
  const potong = riwayat.slice(-JUMLAH_DETIK);
  const kosong = Array(JUMLAH_DETIK - potong.length).fill(null);
  const isi = [...kosong, ...potong];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">Riwayat Kecerahan (60 Detik)</h2>
        <div className="flex items-center gap-4 font-mono text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-lampu" />
            Lampu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-aksen" />
            IR aktif
          </span>
        </div>
      </div>

      <div className="mt-4 flex h-24 items-end gap-[2px]">
        {isi.map((r, i) => (
          <div
            key={i}
            className={`flex-1 rounded-t-[2px] ${r ? "bg-lampu/90" : "bg-slate-400/10"}`}
            style={{ height: r ? `${Math.max(r.lampu, r.lampu > 0 ? 4 : 2)}%` : "2%" }}
            title={r ? `${jam(r.waktu)}: ${r.lampu}%${r.ir ? " (ada mobil)" : ""}` : ""}
          />
        ))}
      </div>

      <div className="mt-1 flex h-1.5 gap-[2px]">
        {isi.map((r, i) => (
          <div key={i} className={`flex-1 rounded-[1px] ${r && r.ir ? "bg-aksen" : ""}`} />
        ))}
      </div>

      <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-500">
        <span>-60s</span>
        <span>LIVE</span>
      </div>
    </div>
  );
}