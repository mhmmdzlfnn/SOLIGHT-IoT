import { useEffect, useRef, useState } from "react";
import mqtt from "mqtt";
import {
  BROKER_URL,
  TOPIC_DATA,
  TOPIC_PERINTAH,
  TOPIC_ENERGI,
  TOPIC_UJI,
  TOPIC_UJI_PERINTAH,
  BATAS_OFFLINE,
  PANJANG_RIWAYAT,
} from "./config";

export default function useSolight() {
  const [broker, setBroker] = useState("menghubungkan"); // menghubungkan, terhubung, putus
  const [data, setData] = useState(null);
  const [energi, setEnergi] = useState(null);
  const [uji, setUji] = useState(null);
  const [riwayat, setRiwayat] = useState([]);
  const [terakhir, setTerakhir] = useState(0);
  const [terakhirIr, setTerakhirIr] = useState(0);
  const [sekarang, setSekarang] = useState(Date.now());
  const clientRef = useRef(null);

  useEffect(() => {
    const client = mqtt.connect(BROKER_URL, { reconnectPeriod: 3000 });
    clientRef.current = client;

    client.on("connect", () => {
      setBroker("terhubung");
      client.subscribe([TOPIC_DATA, TOPIC_ENERGI, TOPIC_UJI]);
    });
    client.on("reconnect", () => setBroker("menghubungkan"));
    client.on("close", () => setBroker("putus"));

    client.on("message", (topic, pesan) => {
      let d;
      try {
        d = JSON.parse(pesan.toString());
      } catch {
        return;
      }

      if (topic === TOPIC_ENERGI) {
        if (d && typeof d.wh === "number") {
          setEnergi(d);
        }
        return;
      }

      if (topic === TOPIC_UJI) {
        if (d && typeof d === "object") {
          setUji(d);
        }
        return;
      }

      if (topic === TOPIC_DATA) {
        const waktu = Date.now();
        setData(d);
        setTerakhir(waktu);
        if (d.ir) {
          setTerakhirIr(waktu);
        }
        setRiwayat((lama) =>
          [
            ...lama,
            {
              waktu,
              lampu: d.lampu,
              ir: d.ir,
              w: d.w,
              cas_ma: typeof d.cas_ma === "number" ? d.cas_ma : 0,
              bat_pct: typeof d.bat_pct === "number" ? d.bat_pct : 0,
            },
          ].slice(-PANJANG_RIWAYAT)
        );
      }
    });

    return () => client.end(true);
  }, []);

  // dipakai untuk cek ESP32 masih kirim data dan hitung mundur jeda tahan
  useEffect(() => {
    const timer = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  function kirimPerintah(perintah) {
    if (clientRef.current && clientRef.current.connected) {
      clientRef.current.publish(TOPIC_PERINTAH, perintah);
    }
  }

  function kirimPerintahUji(payload) {
    if (clientRef.current && clientRef.current.connected) {
      clientRef.current.publish(TOPIC_UJI_PERINTAH, JSON.stringify(payload));
    }
  }

  const espOnline = terakhir > 0 && sekarang - terakhir < BATAS_OFFLINE;

  return {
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
  };
}