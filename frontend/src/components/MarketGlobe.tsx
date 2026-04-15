import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Html, OrbitControls, Sphere, Stars, Trail } from "@react-three/drei";
import { useRef, useMemo } from "react";
import * as THREE from "three";
import type { Mesh } from "three";
import type { ScannerItem } from "../types/contracts";

// ─── Static stock nodes on globe surface ─────────────────────────────────────

const STOCK_POSITIONS: Record<string, { lat: number; lon: number }> = {
  AAPL:  { lat: 37.3, lon: -122.0 },  // Cupertino
  MSFT:  { lat: 47.6, lon: -122.3 },  // Redmond
  GOOGL: { lat: 37.4, lon: -122.1 },  // Mountain View
  AMZN:  { lat: 47.6, lon: -122.3 },  // Seattle
  NVDA:  { lat: 37.4, lon: -121.9 },  // Santa Clara
  TSLA:  { lat: 30.2, lon: -97.7 },   // Austin
  META:  { lat: 37.5, lon: -122.2 },  // Menlo Park
  JPM:   { lat: 40.7, lon: -74.0 },   // New York
  V:     { lat: 37.4, lon: -121.9 },  // Foster City
  JNJ:   { lat: 40.7, lon: -74.4 },   // New Brunswick
  UNH:   { lat: 44.9, lon: -93.4 },   // Minnetonka
  XOM:   { lat: 32.8, lon: -96.8 },   // Irving TX
  WMT:   { lat: 36.4, lon: -94.2 },   // Bentonville
  PG:    { lat: 39.1, lon: -84.5 },   // Cincinnati
  MA:    { lat: 40.7, lon: -73.9 },   // New York
  HD:    { lat: 33.8, lon: -84.4 },   // Atlanta
  BAC:   { lat: 35.2, lon: -80.8 },   // Charlotte
  CVX:   { lat: 37.8, lon: -122.2 },  // San Ramon
  KO:    { lat: 33.7, lon: -84.4 },   // Atlanta
  NFLX:  { lat: 37.3, lon: -122.0 },  // Los Gatos
};

// Forex pairs mapped to their primary trading center location
const FOREX_POSITIONS: Record<string, { lat: number; lon: number }> = {
  EURUSD: { lat: 51.5,  lon: -0.1   },  // London
  GBPUSD: { lat: 51.5,  lon: -0.1   },  // London
  USDJPY: { lat: 35.7,  lon: 139.7  },  // Tokyo
  USDCHF: { lat: 47.4,  lon: 8.5    },  // Zurich
  AUDUSD: { lat: -33.9, lon: 151.2  },  // Sydney
  USDCAD: { lat: 43.7,  lon: -79.4  },  // Toronto
  NZDUSD: { lat: -36.9, lon: 174.8  },  // Auckland
  EURGBP: { lat: 48.9,  lon: 2.4    },  // Paris
  EURJPY: { lat: 50.1,  lon: 8.7    },  // Frankfurt
  GBPJPY: { lat: 51.5,  lon: -0.1   },  // London
  XAUUSD: { lat: 47.4,  lon: 8.5    },  // Zurich (gold trading hub)
  XAGUSD: { lat: 40.7,  lon: -74.0  },  // New York (COMEX silver)
};

function latLonToXYZ(lat: number, lon: number, radius: number): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return [
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  ];
}

function signalToColor(signal?: string): string {
  if (!signal) return "#7eafc0";
  if (signal.includes("STRONG BUY")) return "#00ffe0";
  if (signal.includes("BUY")) return "#45d0b0";
  if (signal.includes("STRONG SELL")) return "#ff3a1a";
  if (signal.includes("SELL")) return "#ff6b4a";
  return "#7eafc0";
}

// ─── Globe core ───────────────────────────────────────────────────────────────

function GlobeCore({ scanData }: { scanData: ScannerItem[] }) {
  const shellRef = useRef<Mesh>(null);
  const innerRef = useRef<Mesh>(null);
  const ringRef = useRef<Mesh>(null);
  const ring2Ref = useRef<Mesh>(null);

  useFrame((_, delta) => {
    if (shellRef.current) shellRef.current.rotation.y += delta * 0.12;
    if (innerRef.current) innerRef.current.rotation.y -= delta * 0.06;
    if (ringRef.current) {
      ringRef.current.rotation.x += delta * 0.08;
      ringRef.current.rotation.z += delta * 0.04;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y += delta * 0.10;
      ring2Ref.current.rotation.x -= delta * 0.05;
    }
  });

  // Build stock node positions
  const scanMap = useMemo(() => {
    const m: Record<string, ScannerItem> = {};
    scanData.forEach((item) => { m[item.symbol] = item; });
    return m;
  }, [scanData]);

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 3, 4]} intensity={2.0} color="#c8e8ff" />
      <pointLight position={[-3, -2, -3]} intensity={0.8} color="#ff9b4a" />
      <pointLight position={[2, -3, 2]} intensity={0.6} color="#45d0b0" />
      <Stars radius={28} depth={35} count={1200} factor={2.2} saturation={0.2} fade speed={0.6} />

      {/* Outer wireframe shell */}
      <Sphere ref={shellRef} args={[1.12, 48, 48]}>
        <meshStandardMaterial
          color="#0a2535"
          emissive="#0d3040"
          emissiveIntensity={0.5}
          wireframe
          transparent
          opacity={0.55}
        />
      </Sphere>

      {/* Inner solid globe */}
      <Sphere ref={innerRef} args={[1.0, 64, 64]}>
        <meshStandardMaterial
          color="#051520"
          emissive="#0a2535"
          emissiveIntensity={0.4}
          roughness={0.85}
          metalness={0.1}
        />
      </Sphere>

      {/* Orbital rings */}
      <mesh ref={ringRef} rotation={[1.2, 0.3, 0]}>
        <torusGeometry args={[1.6, 0.012, 16, 200]} />
        <meshStandardMaterial color="#53b6ff" emissive="#53b6ff" emissiveIntensity={1.5} transparent opacity={0.7} />
      </mesh>

      <mesh ref={ring2Ref} rotation={[0.5, 0, 1.0]}>
        <torusGeometry args={[1.45, 0.008, 16, 200]} />
        <meshStandardMaterial color="#45d0b0" emissive="#45d0b0" emissiveIntensity={1.2} transparent opacity={0.5} />
      </mesh>

      {/* Stock nodes */}
      {Object.entries(STOCK_POSITIONS).map(([sym, pos]) => {
        const item = scanMap[sym];
        const color = signalToColor(item?.signal);
        const isStrong = item?.signal?.includes("STRONG");
        const xyz = latLonToXYZ(pos.lat, pos.lon, 1.02);

        return (
          <Float key={sym} speed={isStrong ? 3 : 1.5} floatIntensity={isStrong ? 0.6 : 0.25} rotationIntensity={0.1}>
            <mesh position={xyz} scale={isStrong ? 1.4 : 1}>
              <sphereGeometry args={[isStrong ? 0.032 : 0.022, 12, 12]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={isStrong ? 2.5 : 1.4} />
            </mesh>
            {isStrong && item && (
              <Html position={xyz} center distanceFactor={5}>
                <div
                  className="rounded px-1.5 py-0.5 text-[8px] font-bold whitespace-nowrap pointer-events-none"
                  style={{ background: "rgba(4,14,20,0.85)", border: `1px solid ${color}50`, color, fontSize: "7px" }}
                >
                  {sym}
                </div>
              </Html>
            )}
          </Float>
        );
      })}

      {/* Forex nodes — diamond shape (octahedron) to distinguish from stocks */}
      {Object.entries(FOREX_POSITIONS).map(([sym, pos]) => {
        const item = scanMap[sym];
        const color = item ? signalToColor(item.signal) : "#c8a96e";
        const isStrong = item?.signal?.includes("STRONG");
        const xyz = latLonToXYZ(pos.lat, pos.lon, 1.04);

        return (
          <Float key={sym} speed={isStrong ? 2.5 : 1.2} floatIntensity={0.3} rotationIntensity={0.2}>
            <mesh position={xyz} rotation={[0, 0, Math.PI / 4]}>
              <octahedronGeometry args={[isStrong ? 0.028 : 0.018, 0]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={isStrong ? 2.0 : 1.2} wireframe={!item} />
            </mesh>
            {isStrong && item && (
              <Html position={xyz} center distanceFactor={5}>
                <div
                  className="rounded px-1.5 py-0.5 font-bold whitespace-nowrap pointer-events-none"
                  style={{ background: "rgba(4,14,20,0.85)", border: `1px solid ${color}50`, color, fontSize: "7px" }}
                >
                  {sym.slice(0, 3)}/{sym.slice(3)}
                </div>
              </Html>
            )}
          </Float>
        );
      })}

      <OrbitControls enablePan={false} enableZoom={false} autoRotate autoRotateSpeed={0.4} />
    </>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

interface MarketGlobeProps {
  scanData?: ScannerItem[];
}

export function MarketGlobe({ scanData = [] }: MarketGlobeProps) {
  const buyCount = scanData.filter((d) => d.signal.includes("BUY")).length;
  const sellCount = scanData.filter((d) => d.signal.includes("SELL")).length;
  const totalScanned = scanData.length;
  const marketMood =
    buyCount > sellCount * 1.5
      ? "Risk-On"
      : sellCount > buyCount * 1.5
      ? "Risk-Off"
      : "Neutral";

  const moodColor =
    buyCount > sellCount * 1.5
      ? "#45d0b0"
      : sellCount > buyCount * 1.5
      ? "#ff6b4a"
      : "#7eafc0";

  return (
    <div className="relative h-[340px] overflow-hidden rounded-3xl border border-white/[0.07] bg-[linear-gradient(160deg,rgba(4,13,20,0.97),rgba(7,22,34,0.94))]">
      {/* Header */}
      <div className="absolute left-4 top-4 z-10 flex items-center gap-2">
        <span className="live-dot" />
        <span className="rounded-full border border-white/[0.08] bg-black/40 px-3 py-1 text-[10px] uppercase tracking-[0.3em] text-mist/50">
          Global Capital Radar
        </span>
      </div>

      {/* 3D Canvas */}
      <Canvas camera={{ position: [0, 0, 4.2], fov: 44 }}>
        <GlobeCore scanData={scanData} />
      </Canvas>

      {/* Bottom stats overlay */}
      <div className="absolute bottom-3 left-3 right-3 grid grid-cols-4 gap-2">
        <GlobeStat label="Buy Signals" value={`${buyCount}`} color="#45d0b0" />
        <GlobeStat label="Sell Signals" value={`${sellCount}`} color="#ff6b4a" />
        <GlobeStat label="Scanned" value={`${totalScanned}`} color="#53b6ff" />
        <GlobeStat label="Market Mood" value={marketMood} color={moodColor} />
      </div>

      {/* Legend dots */}
      <div className="absolute right-4 top-4 z-10 flex flex-col gap-1.5">
        <LegendDot color="#00ffe0" label="Strong Buy" />
        <LegendDot color="#45d0b0" label="Buy" />
        <LegendDot color="#ff3a1a" label="Strong Sell" />
        <LegendDot color="#ff6b4a" label="Sell" />
      </div>
    </div>
  );
}

function GlobeStat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/50 px-2.5 py-2 backdrop-blur-sm">
      <p className="text-[8px] uppercase tracking-[0.2em] text-mist/35">{label}</p>
      <p className="mt-0.5 font-display text-base font-bold" style={{ color }}>
        {value}
      </p>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 4px ${color}` }} />
      <span className="text-[8px] text-mist/35">{label}</span>
    </div>
  );
}
