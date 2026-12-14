function IkonBaterai({ persen, mengisi, penuh, lemah }) {
  const lebarIsi = Math.max(0, Math.min(100, persen)) * 0.128;
  let warnaIsi = "#cbd5e1";
  if (lemah) warnaIsi = "#f87171";
  else if (mengisi) warnaIsi = "#38bdf8";
  else if (penuh) warnaIsi = "#34d399";

  return (
    <svg width="20" height="11" viewBox="0 0 20 11" fill="none" className="block shrink-0" aria-hidden="true">
      <rect x="0.8" y="0.8" width="15.8" height="9.4" rx="2" stroke={lemah ? "#f87171" : "#94a3b8"} strokeWidth="1.3" />
      <rect x="2.3" y="2.5" width={lebarIsi} height="6" rx="0.8" fill={warnaIsi} />
      <rect x="17.6" y="3.3" width="1.8" height="4.4" rx="0.8" fill={lemah ? "#f87171" : "#94a3b8"} />
    </svg>
  );
}

function IkonSinyal({ status }) {
  // status: "online" | "menghubungkan" | "offline"
  const warna =
    status === "online" ? "#34d399" : status === "menghubungkan" ? "#64748b" : "#f87171";
  const op = status === "offline" ? 0.4 : 1;

  return (
    <svg width="15" height="12" viewBox="0 0 15 12" fill="none" className="block shrink-0" aria-hidden="true">
      <rect x="0.5" y="7.5" width="3" height="4" rx="0.8" fill={warna} opacity={op} />
      <rect x="5.5" y="4.5" width="3" height="7" rx="0.8" fill={warna} opacity={op} />
      <rect x="10.5" y="1" width="3" height="10.5" rx="0.8" fill={warna} opacity={op} />
      {status === "offline" && (
        <line x1="1.5" y1="1.5" x2="13.5" y2="10.5" stroke="#f87171" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

export default function Header({ broker, espOnline, data }) {
  let statusSinyal = "online";
  let titleEsp = "ESP32 terhubung ke Node-RED";

  if (broker === "menghubungkan") {
    statusSinyal = "menghubungkan";
    titleEsp = "Menghubungkan ke broker Node-RED...";
  } else if (broker === "putus") {
    statusSinyal = "offline";
    titleEsp = "Broker Node-RED tidak terhubung";
  } else if (!espOnline) {
    statusSinyal = "offline";
    titleEsp = "ESP32 tidak mengirim data";
  }

  const batOk = data ? Boolean(data.bat_ok) : null;
  const batPct = data && typeof data.bat_pct === "number" ? Math.round(data.bat_pct) : 0;
  const mengisi = data?.cas === "mengisi";
  const penuh = data?.cas === "penuh";
  const lemah = batOk === true && batPct < 20;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 pb-4">
      <div className="flex items-center gap-2.5">
        <span
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-400/30 bg-amber-400/12 text-lampu"
          aria-hidden="true"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2" />
            <path d="M12 20v2" />
            <path d="m4.93 4.93 1.41 1.41" />
            <path d="m17.66 17.66 1.41 1.41" />
            <path d="M2 12h2" />
            <path d="M20 12h2" />
          </svg>
        </span>
        <div className="leading-tight">
          <h1 className="text-lg font-bold tracking-[0.08em] text-slate-100">SOLIGHT</h1>
          <p className="text-[11px] tracking-wide text-slate-400">PJU Tenaga Surya &middot; Kelompok 7</p>
        </div>
      </div>

      <div className="flex items-center gap-4 font-mono text-xs text-slate-200">
        {data && (
          <>
            {batOk ? (
              <span
                className="inline-flex items-center gap-2"
                title={
                  mengisi
                    ? `Baterai ${batPct}%, sedang mengisi +${Math.round(data.cas_ma || 0)} mA`
                    : penuh
                    ? `Baterai ${batPct}%, penuh`
                    : `Baterai ${batPct}% (${Number(data.bat_v || 0).toFixed(2)} V)`
                }
              >
                <IkonBaterai persen={batPct} mengisi={mengisi} penuh={penuh} lemah={lemah} />
                <span className={lemah ? "font-semibold text-bahaya" : "tabular-nums text-slate-100"}>
                  {batPct}%
                </span>
                {mengisi && (
                  <span className="hidden text-[11px] text-aksen sm:inline">
                    +{Math.round(data.cas_ma || 0)}mA
                  </span>
                )}
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 text-bahaya"
                title="INA219 baterai (0x40) tidak terbaca"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <path d="M12 9v4" />
                  <path d="M12 17h.01" />
                </svg>
                <span>INA219</span>
              </span>
            )}
            <span className="h-3.5 w-px bg-slate-400/20" aria-hidden="true" />
          </>
        )}

        <span className="inline-flex items-center gap-2" title={titleEsp}>
          <IkonSinyal status={statusSinyal} />
          <span className={statusSinyal === "offline" ? "text-bahaya" : "text-slate-100"}>
            ESP32
          </span>
        </span>
      </div>
    </header>
  );
}