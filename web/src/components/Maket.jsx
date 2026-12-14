import { useEffect, useRef, useState } from "react";

// Gambar maket: 3 tiang berlengan ganda (2 LED per tiang), sensor LDR dan IR di pinggir jalan.
const TIANG = [110, 300, 490];
const JALAN_Y = 170;

function KepalaLampu({ x, arah, persen }) {
  const ujung = x + arah * 46;
  const nyala = persen / 100;

  return (
    <g>
      <path d={`M ${x} 54 Q ${x + arah * 10} 40 ${ujung} 44`} stroke="#475569" strokeWidth="4" fill="none" />
      <polygon
        points={`${ujung - 12},52 ${ujung + 12},52 ${ujung + 48},${JALAN_Y + 20} ${ujung - 48},${JALAN_Y + 20}`}
        fill="var(--color-lampu)"
        opacity={nyala * 0.22}
        style={{ transition: "opacity 400ms" }}
      />
      <rect x={ujung - 16} y="40" width="32" height="10" rx="3" fill="#334155" />
      <rect
        x={ujung - 12}
        y="48"
        width="24"
        height="5"
        rx="2"
        fill={persen > 0 ? "var(--color-lampu)" : "#1e293b"}
        opacity={persen > 0 ? 0.35 + nyala * 0.65 : 1}
        style={{ transition: "opacity 400ms" }}
      />
    </g>
  );
}

// mobil digambar di x = 0, posisinya digeser oleh animasi .mobil-lewat di index.css
function Mobil({ onSelesai }) {
  return (
    <g className="mobil-lewat" onAnimationEnd={onSelesai}>
      <rect x="0" y={JALAN_Y + 10} width="64" height="18" rx="5" fill="#e2e8f0" />
      <rect x="14" y={JALAN_Y} width="32" height="14" rx="4" fill="#cbd5e1" />
      <rect x="58" y={JALAN_Y + 14} width="6" height="5" rx="1" fill="var(--color-lampu)" />
      <circle cx="14" cy={JALAN_Y + 29} r="6" fill="#0f172a" />
      <circle cx="50" cy={JALAN_Y + 29} r="6" fill="#0f172a" />
    </g>
  );
}

export default function Maket({ data }) {
  const persen = data.lampu;
  const [mobilKe, setMobilKe] = useState(0);
  const [adaMobil, setAdaMobil] = useState(false);
  const irSebelumnya = useRef(false);

  // animasi mobil dimulai sekali tiap IR baru mendeteksi (dari kosong ke ada mobil)
  useEffect(() => {
    if (data.ir && !irSebelumnya.current) {
      setMobilKe((n) => n + 1);
      setAdaMobil(true);
    }
    irSebelumnya.current = data.ir;
  }, [data.ir]);

  const label = `Maket: lampu ${persen} persen, ${data.gelap ? "gelap" : "terang"}, ${data.ir ? "ada mobil" : "jalan kosong"}`;

  return (
    <svg viewBox="0 20 600 216" className="h-auto w-full rounded-lg" role="img" aria-label={label}>
      <defs>
        <pattern id="trotoar" width="40" height="8" patternUnits="userSpaceOnUse">
          <rect width="20" height="8" fill="#8a7a3a" />
          <rect x="20" width="20" height="8" fill="#1e293b" />
        </pattern>
      </defs>

      {/* langit ikut status LDR: gelap = malam, terang = siang */}
      <rect
        x="0"
        y="20"
        width="600"
        height={JALAN_Y - 20}
        fill={data.gelap ? "#060b16" : "#1b2e4b"}
        style={{ transition: "fill 800ms" }}
      />
      <rect x="0" y={JALAN_Y} width="600" height="66" fill="#131d31" />
      <rect x="0" y={JALAN_Y - 8} width="600" height="8" fill="url(#trotoar)" />
      <line x1="0" y1={JALAN_Y + 33} x2="600" y2={JALAN_Y + 33} stroke="#475569" strokeWidth="2" strokeDasharray="18 14" />

      {TIANG.map((x) => (
        <g key={x}>
          <line x1={x} y1={JALAN_Y - 8} x2={x} y2="50" stroke="#475569" strokeWidth="5" />
          <KepalaLampu x={x} arah={-1} persen={persen} />
          <KepalaLampu x={x} arah={1} persen={persen} />
        </g>
      ))}

      <rect x="22" y={JALAN_Y - 20} width="16" height="12" rx="2" fill="#64748b" />
      <text x="30" y={JALAN_Y - 26} textAnchor="middle" fontSize="12" fill="#94a3b8" fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontWeight="600">LDR</text>

      <rect x="380" y={JALAN_Y - 18} width="18" height="10" rx="2" fill={data.ir ? "#38bdf8" : "#64748b"} />
      <text x="389" y={JALAN_Y - 24} textAnchor="middle" fontSize="12" fill={data.ir ? "#38bdf8" : "#94a3b8"} fontFamily="Plus Jakarta Sans, system-ui, sans-serif" fontWeight="600">IR</text>

      {adaMobil && <Mobil key={mobilKe} onSelesai={() => setAdaMobil(false)} />}
    </svg>
  );
}