import { CarIcon, MoonIcon, SunIcon, LightningIcon, FunctionIcon, ClockCountdownIcon } from "@phosphor-icons/react";
import { PERSEN_REDUP, JEDA_TAHAN_DETIK } from "../config";

function labelMode(m) {
  if (m === "adaptif") return "If/Else";
  if (m === "fuzzy") return "Fuzzy";
  if (m === "paksa100") return "Paksa 100%";
  return m || "-";
}

function alasan(data) {
  if (data.mode === "paksa100") {
    return { Ikon: LightningIcon, teks: "Mode Paksa 100% aktif, dipakai sebagai pembanding uji energi." };
  }
  if (data.mode === "fuzzy") {
    return {
      Ikon: FunctionIcon,
      teks: data.ir
        ? "Fuzzy: mobil terdeteksi, kecerahan dinaikkan."
        : "Fuzzy: kecerahan dihitung bertahap dari LDR dan jeda mobil terakhir.",
    };
  }
  if (!data.gelap) {
    return { Ikon: SunIcon, teks: "Cahaya sekitar masih terang, lampu dimatikan." };
  }
  if (data.ir) {
    return { Ikon: CarIcon, teks: "Mobil terdeteksi sensor IR, lampu menyala penuh." };
  }
  if (data.lampu > PERSEN_REDUP) {
    return { Ikon: CarIcon, teks: "Mobil sudah lewat, lampu ditahan terang sebentar lalu turun ke redup." };
  }
  return { Ikon: MoonIcon, teks: `Gelap dan jalan sepi, lampu redup ${PERSEN_REDUP}%.` };
}

function TombolMode({ aktif, disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={aktif}
      className={`flex-1 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-semibold tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aksen ${
        disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"
      } ${
        aktif
          ? "border-aksen bg-kartu-2 text-slate-100"
          : "border-slate-400/15 bg-white/[0.02] text-slate-400 hover:bg-white/[0.05] hover:text-slate-200"
      }`}
    >
      {children}
    </button>
  );
}

export default function StatusLampu({ data, kirimPerintah, uji, terakhirIr, sekarang }) {
  const { Ikon, teks } = alasan(data);
  const ujiJalan = uji?.status === "jalan";

  // Opsi 2: status jeda tahan 10 detik setelah mobil lewat
  const sedangTahan =
    data.mode !== "paksa100" &&
    data.gelap &&
    !data.ir &&
    data.lampu > PERSEN_REDUP &&
    terakhirIr > 0;

  const lewatDetik = sedangTahan ? Math.max(0, (sekarang - terakhirIr) / 1000) : 0;
  const sisaTahan = sedangTahan ? Math.max(0, Math.ceil(JEDA_TAHAN_DETIK - lewatDetik)) : 0;
  const persenTahan = sedangTahan ? Math.max(0, Math.min(100, ((JEDA_TAHAN_DETIK - lewatDetik) / JEDA_TAHAN_DETIK) * 100)) : 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
          Kecerahan Lampu
        </p>
        {data.mode === "paksa100" && (
          <span className="rounded border border-aksen/35 bg-aksen/10 px-2 py-0.5 font-mono text-[10.5px] text-sky-200">
            Mode uji: Paksa 100%
          </span>
        )}
      </div>

      <p className="mt-2 font-mono text-6xl font-bold leading-none tracking-tight tabular-nums text-lampu">
        {data.lampu}
        <span className="ml-1 text-2xl font-medium text-slate-400">%</span>
      </p>

      <p className="mt-4 flex gap-2 text-sm text-slate-200">
        <Ikon size={18} className="mt-0.5 shrink-0 text-slate-400" />
        <span>{teks}</span>
      </p>

      {sedangTahan && sisaTahan > 0 && (
        <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-amber-200">
              <ClockCountdownIcon size={15} className="shrink-0 text-lampu" />
              Menahan terang
            </span>
            <span className="font-mono font-semibold tabular-nums text-lampu">~{sisaTahan} dtk</span>
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-700/60">
            <div
              className="h-full rounded-full bg-lampu transition-all duration-500"
              style={{ width: `${persenTahan}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-auto pt-5">
        <p className="mb-2 text-[11.5px] font-semibold tracking-[0.07em] text-slate-400 uppercase">
          Mode Adaptif
        </p>
        <div className="grid grid-cols-2 gap-2">
          <TombolMode
            aktif={data.mode === "adaptif"}
            disabled={ujiJalan}
            onClick={() => kirimPerintah("adaptif")}
          >
            If/Else
          </TombolMode>
          <TombolMode
            aktif={data.mode === "fuzzy"}
            disabled={ujiJalan}
            onClick={() => kirimPerintah("fuzzy")}
          >
            Fuzzy
          </TombolMode>
        </div>
        {ujiJalan && (
          <p className="mt-2 text-xs text-aksen">
            Sedang uji energi ({labelMode(uji.mode)}), tombol mode dikunci.
          </p>
        )}
      </div>
    </div>
  );
}