const MENU = [
  {
    id: "pantau",
    label: "Pantau",
    ikon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block shrink-0" aria-hidden="true">
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
      </svg>
    ),
  },
  {
    id: "daya",
    label: "Daya & Baterai",
    ikon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block shrink-0" aria-hidden="true">
        <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
  },
  {
    id: "uji",
    label: "Uji Energi",
    ikon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block shrink-0" aria-hidden="true">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2" />
        <path d="M9 2h6" />
      </svg>
    ),
  },
];

export default function Dock({ tabAktif, onPilih, ujiJalan }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3">
      <nav
        aria-label="Navigasi utama"
        className="pointer-events-auto inline-flex w-full max-w-md items-center gap-1.5 rounded-2xl border border-slate-400/25 bg-kartu/95 p-1.5 backdrop-blur-md sm:w-auto sm:max-w-none"
      >
        {MENU.map((item) => {
          const aktif = tabAktif === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onPilih(item.id)}
              aria-current={aktif ? "page" : undefined}
              className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-2.5 py-2.5 text-xs font-semibold tracking-wide transition-colors sm:flex-none sm:gap-2 sm:px-4 sm:text-[13px] ${
                aktif
                  ? "border-slate-400/25 bg-kartu-2 text-slate-100"
                  : "border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
              }`}
            >
              <span className={aktif ? "text-aksen" : "text-current"}>{item.ikon}</span>
              <span className="whitespace-nowrap">{item.label}</span>
              {item.id === "uji" && ujiJalan && (
                <span className="rounded border border-emerald-400/35 bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[9.5px] font-bold leading-none tracking-wider text-ok">
                  ON
                </span>
              )}
              <span
                aria-hidden="true"
                className={`absolute right-2.5 -bottom-px left-2.5 h-[2px] rounded-full transition-colors sm:right-4 sm:left-4 ${
                  aktif ? "bg-aksen" : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </nav>
    </div>
  );
}