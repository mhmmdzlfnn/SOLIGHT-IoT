function terakhirLewat(riwayat, sekarang) {
  for (let i = riwayat.length - 1; i >= 0; i--) {
    if (riwayat[i].ir) {
      const detik = Math.max(0, Math.round((sekarang - riwayat[i].waktu) / 1000));
      return detik <= 1 ? "Mobil terakhir lewat barusan" : `Mobil terakhir lewat ${detik} detik lalu`;
    }
  }
  return "Belum ada mobil dalam 5 menit terakhir";
}

export default function Sensor({ data, riwayat, sekarang }) {
  const posisi = Math.min(100, Math.max(0, (data.ldr / 4095) * 100));

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
            Sensor Cahaya (LDR)
          </h2>
          <span className="font-mono text-xs text-slate-200">{data.gelap ? "GELAP" : "TERANG"}</span>
        </div>
        <p className="mt-1.5 font-mono text-3xl font-bold tabular-nums text-slate-100">{data.ldr}</p>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-slate-400/15">
          <div className="h-full rounded-full bg-slate-200 transition-all duration-300" style={{ width: `${posisi}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-400">Skala 0 sampai 4095, makin gelap angkanya makin besar.</p>
      </div>

      <div className="border-t border-slate-400/15 pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
            Sensor IR
          </h2>
          <span className={`font-mono text-xs ${data.ir ? "font-semibold text-aksen" : "text-slate-200"}`}>
            {data.ir ? "ADA MOBIL" : "KOSONG"}
          </span>
        </div>
        <p className="mt-2 text-sm text-slate-200">{terakhirLewat(riwayat, sekarang)}</p>
        <p className="mt-1 text-xs text-slate-400">LM393 di pinggir jalan, mendeteksi mobil di satu titik.</p>
      </div>
    </div>
  );
}