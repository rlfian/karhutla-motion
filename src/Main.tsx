import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  staticFile,
  Easing,
  delayRender,
  continueRender,
  random
} from 'remotion';
import cues from './cues.json';

export const FPS = cues.fps || 30;
export const W = 1080;
export const H = 1920;
export const fr = (s: number) => Math.round(s * FPS);
const clampO = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const spr = (frame: number, delay = 0, damping = 12, stiffness = 160) =>
  spring({
    frame: Math.max(0, frame - delay),
    fps: FPS,
    config: { damping, stiffness, mass: 0.7 }
  });

export const lin = (
  frame: number,
  a: number,
  b: number,
  from = 0,
  to = 1,
  easing = Easing.inOut(Easing.cubic)
) => interpolate(frame, [a, b], [from, to], { ...clampO, easing });

// Font loader
export const useFonts = () => {
  const [handle] = React.useState(() => delayRender('fonts'));
  React.useEffect(() => {
    Promise.all([
      new FontFace('Pop', `url(${staticFile('pop-900.woff2')})`, { weight: '900' }).load(),
      new FontFace('Pop', `url(${staticFile('pop-600.woff2')})`, { weight: '600' }).load()
    ])
      .then((fonts) => {
        fonts.forEach((f) => (document as any).fonts.add(f));
        continueRender(handle);
      })
      .catch((e) => {
        console.error(e);
        continueRender(handle);
      });
  }, [handle]);
};

// Kinetic Text (per-kata mask reveal + spring overshoot)
export const KineticWords: React.FC<{
  text: string;
  frame: number;
  delay?: number;
  size: number;
  color: string;
  stagger?: number;
  align?: 'center' | 'left';
}> = ({ text, frame, delay = 0, size, color, stagger = 3, align = 'center' }) => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: align === 'center' ? 'center' : 'flex-start',
      gap: `${size * 0.22}px`,
      fontFamily: 'Pop',
      fontWeight: 900,
      fontSize: size,
      lineHeight: 1.1,
      color,
      textAlign: align
    }}
  >
    {text.split(' ').map((word, i) => {
      const p = spr(frame, delay + i * stagger, 11, 180);
      return (
        <span
          key={i}
          style={{
            display: 'inline-block',
            overflow: 'hidden',
            paddingBottom: `${size * 0.1}px`
          }}
        >
          <span
            style={{
              display: 'inline-block',
              transform: `translateY(${(1 - p) * 115}%) rotate(${(1 - p) * 5}deg)`
            }}
          >
            {word}
          </span>
        </span>
      );
    })}
  </div>
);

// Camera zoom and subtle drift
export const Cam: React.FC<{
  frame: number;
  dur: number;
  depth?: number;
  children: React.ReactNode;
}> = ({ frame, dur, depth = 0.5, children }) => {
  const t = lin(frame, 0, dur, 0, 1, Easing.linear);
  return (
    <AbsoluteFill
      style={{
        transform: `scale(${1 + 0.05 * depth * t}) translate(${-40 * depth * (t - 0.5)}px, ${-25 * depth * (t - 0.5)}px) rotate(${0.6 * depth * (t - 0.5)}deg)`
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

// Embers & Ash Particles
export const EmberParticles: React.FC<{
  frame: number;
  n: number;
  color?: string;
  seed?: string;
}> = ({ frame, n, color = '#FF7043', seed = 'ember' }) => (
  <svg width={W} height={H} style={{ position: 'absolute', pointerEvents: 'none', zIndex: 12 }}>
    {Array.from({ length: n }).map((_, i) => {
      const x = random(`${seed}x${i}`) * W;
      const sp = 1.0 + random(`${seed}s${i}`) * 2.5;
      const r = 3 + random(`${seed}r${i}`) * 7;
      const y = H - ((frame * sp * 3 + random(`${seed}y${i}`) * H) % H);
      const sway = Math.sin(frame * 0.06 + i) * 22;
      const op = 0.3 + 0.6 * Math.sin(frame * 0.08 + i * 2);
      return (
        <circle
          key={i}
          cx={x + sway}
          cy={y}
          r={r}
          fill={color}
          opacity={Math.max(0, op)}
          filter="blur(1px)"
        />
      );
    })}
  </svg>
);

// Smoke haze layers
export const SmokeWaves: React.FC<{ frame: number; color?: string; opacity?: number }> = ({
  frame,
  color = '#263238',
  opacity = 0.4
}) => (
  <svg
    width={W}
    height={H}
    style={{ position: 'absolute', pointerEvents: 'none', zIndex: 3, opacity }}
  >
    <defs>
      <linearGradient id="smokeGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity="0.8" />
        <stop offset="100%" stopColor="#0B0D0E" stopOpacity="0.0" />
      </linearGradient>
    </defs>
    {Array.from({ length: 4 }).map((_, i) => {
      const shift = Math.sin(frame * 0.02 + i) * 60;
      const yBase = 800 + i * 260 + Math.cos(frame * 0.015 + i) * 40;
      return (
        <path
          key={i}
          d={`M 0 ${yBase} Q ${W * 0.25 + shift} ${yBase - 140} ${W * 0.5} ${yBase} T ${W} ${yBase} L ${W} ${H} L 0 ${H} Z`}
          fill="url(#smokeGrad)"
          opacity={0.35 + 0.15 * Math.sin(frame * 0.03 + i)}
        />
      );
    })}
  </svg>
);

// Screen shake on impact
export const shake = (f: number, amp = 14) =>
  f >= 0 && f < 14 ? ((Math.sin(f * 2.4) * (14 - f)) / 14) * amp : 0;

// Layered Wipes for transitions
export const Wipes: React.FC<{ palette: string[][] }> = ({ palette }) => {
  const frame = useCurrentFrame();
  return (
    <>
      {cues.bounds.map((bt: number, i: number) => {
        const b = fr(bt);
        const panel = (lag: number, color: string, z: number) => {
          const f = frame - lag;
          if (f < b - 12 || f > b + 12) return null;
          const y =
            f < b
              ? interpolate(f, [b - 12, b], [H, 0], { ...clampO, easing: Easing.out(Easing.cubic) })
              : interpolate(f, [b, b + 12], [0, -H], { ...clampO, easing: Easing.in(Easing.cubic) });
          return (
            <div
              key={`${i}-${z}`}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: W,
                height: H,
                background: color,
                transform: `translateY(${y}px)`,
                zIndex: z
              }}
            />
          );
        };
        const c = palette[i % palette.length];
        return (
          <React.Fragment key={i}>
            {panel(4, c[1], 45)}
            {panel(0, c[0], 50)}
          </React.Fragment>
        );
      })}
    </>
  );
};

// ==========================================
// SCENE 1: Hook & Urgensi Bencana (0 - 17.5s)
// ==========================================
export const Scene1: React.FC = () => {
  const f = useCurrentFrame();
  const dur = fr(17.5);
  const shk = shake(f - fr(2.0), 16);

  // Meter count-up for ISPU (PM2.5)
  const ispuValue = Math.round(lin(f, fr(5.0), fr(12.0), 45, 385, Easing.out(Easing.quad)));

  return (
    <Cam frame={f} dur={dur} depth={0.6}>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 30%, #3E1A14 0%, #170E0D 70%, #0B0808 100%)',
          transform: `translateY(${shk}px)`
        }}
      >
        <SmokeWaves frame={f} color="#3E2723" opacity={0.6} />
        <EmberParticles frame={f} n={40} color="#FF7043" seed="sc1_emb" />

        {/* Top Header Tag */}
        <div
          style={{
            position: 'absolute',
            top: 240,
            left: 80,
            right: 80,
            display: 'flex',
            justifyContent: 'center'
          }}
        >
          <div
            style={{
              background: '#D32F2F',
              padding: '12px 32px',
              borderRadius: 30,
              fontFamily: 'Pop',
              fontWeight: 900,
              fontSize: 28,
              color: '#FFFFFF',
              letterSpacing: 2,
              transform: `scale(${spr(f, 5, 10, 180)})`
            }}
          >
            ● STATUS: DARURAT KARHUTLA
          </div>
        </div>

        {/* Big Kinetic Title */}
        <div style={{ position: 'absolute', top: 350, left: 70, right: 70 }}>
          <KineticWords
            text="LANGIT MEMERAH KABUT ASAP MENGEPUNG"
            frame={f}
            delay={10}
            size={76}
            color="#FFF3E0"
            stagger={3}
          />
        </div>

        {/* Central Graphic: Pulsing Radar Hotspot Alert */}
        <div
          style={{
            position: 'absolute',
            top: 760,
            left: (W - 560) / 2,
            width: 560,
            height: 560,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {/* Pulsing rings */}
          {[0, 1, 2].map((ring) => {
            const rScale = 0.8 + ((f * 0.02 + ring * 0.3) % 1) * 0.8;
            const rOp = 1 - ((f * 0.02 + ring * 0.3) % 1);
            return (
              <div
                key={ring}
                style={{
                  position: 'absolute',
                  width: 440,
                  height: 440,
                  borderRadius: '50%',
                  border: '3px solid #FF5722',
                  transform: `scale(${rScale})`,
                  opacity: rOp * 0.6
                }}
              />
            );
          })}

          {/* Central Fire Emblem Badge */}
          <div
            style={{
              width: 320,
              height: 320,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #FF6F00 0%, #D32F2F 100%)',
              boxShadow: '0 0 80px rgba(255, 87, 34, 0.7)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${spr(f, 25, 9, 140)})`
            }}
          >
            <svg width="120" height="120" viewBox="0 0 24 24" fill="#FFFFFF">
              <path d="M12 23c-4.97 0-9-4.03-9-9 0-4.16 2.87-7.66 6.81-8.68.45-.12.87.23.87.69v1.07c0 .48.33.89.8.96 1.83.27 3.32 1.57 3.82 3.32.14.49.64.8 1.15.71.62-.11 1.05-.69.96-1.32-.42-2.88-2.67-5.11-5.55-5.59v-.63c0-.46.42-.81.87-.69C17.13 4.34 20 7.84 20 12c0 6.07-4.93 11-11 11zM12 6C8.69 6 6 8.69 6 12c0 3.31 2.69 6 6 6s6-2.69 6-6c0-3.31-2.69-6-6-6z" />
            </svg>
            <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 32, color: '#FFFFFF', marginTop: 10 }}>
              SUMATERA & KALIMANTAN
            </div>
          </div>
        </div>

        {/* Bottom Card: ISPU Index Meter */}
        <div
          style={{
            position: 'absolute',
            bottom: 220,
            left: 70,
            right: 70,
            background: 'rgba(26, 17, 16, 0.85)',
            border: '2px solid rgba(255, 87, 34, 0.4)',
            borderRadius: 24,
            padding: '28px 36px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.6)',
            transform: `translateY(${(1 - spr(f, 35, 12, 160)) * 120}px)`
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 24, color: '#B0BEC5' }}>
                INDIKATOR PENCEMARAN UDARA (ISPU)
              </div>
              <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 36, color: '#FF5252', marginTop: 4 }}>
                LEVEL BERBAHAYA
              </div>
            </div>
            <div
              style={{
                fontFamily: 'Pop',
                fontWeight: 900,
                fontSize: 68,
                color: '#FFB74D',
                textAlign: 'right'
              }}
            >
              {ispuValue}
              <span style={{ fontSize: 22, color: '#CFD8DC', display: 'block' }}>µg/m³ PM2.5</span>
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </Cam>
  );
};

// ===============================================
// SCENE 2: Data Terperinci & Hotspot (17.5 - 40.0s)
// ===============================================
export const Scene2: React.FC = () => {
  const f = useCurrentFrame();
  const dur = fr(22.5);

  // Counter hotspot
  const countVal = Math.round(lin(f, 15, 60, 0, 93, Easing.out(Easing.cubic)));

  const provinces = [
    { name: 'Kalimantan Barat', status: 'Siaga 1', hot: '42 Titik' },
    { name: 'Kalimantan Tengah', status: 'Siaga 1', hot: '28 Titik' },
    { name: 'Sumatera Selatan', status: 'Siaga 1', hot: '14 Titik' },
    { name: 'Riau & Jambi', status: 'Pemantauan', hot: '9 Titik' }
  ];

  return (
    <Cam frame={f} dur={dur} depth={0.5}>
      <AbsoluteFill style={{ background: '#101416' }}>
        <SmokeWaves frame={f} color="#1E2A32" opacity={0.5} />
        <EmberParticles frame={f} n={25} color="#FFB300" seed="sc2_emb" />

        {/* Top Header */}
        <div style={{ position: 'absolute', top: 220, left: 70, right: 70 }}>
          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 900,
              fontSize: 26,
              color: '#4FC3F7',
              letterSpacing: 2
            }}
          >
            PANTAUAN SISTEM SIPONGI & BMKG
          </div>
          <KineticWords
            text="SENSOR SATELIT TERRA AQUA & NOAA-20"
            frame={f}
            delay={5}
            size={52}
            color="#FFFFFF"
            align="left"
          />
        </div>

        {/* Main Stat Block: 93 Titik Panas */}
        <div
          style={{
            position: 'absolute',
            top: 480,
            left: 70,
            right: 70,
            background: 'linear-gradient(135deg, rgba(38, 50, 56, 0.9) 0%, rgba(17, 24, 28, 0.9) 100%)',
            border: '2px solid rgba(79, 195, 247, 0.4)',
            borderRadius: 28,
            padding: '32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            transform: `scale(${spr(f, 10, 11, 160)})`
          }}
        >
          <div>
            <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 24, color: '#B0BEC5' }}>
              TITIK PANAS UTAMA (HIGH CONFIDENCE)
            </div>
            <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 32, color: '#FFD54F', marginTop: 6 }}>
              ANCAMAN LAHAN GAMBUT
            </div>
            <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 20, color: '#90A4AE', marginTop: 4 }}>
              *Bara api aktif tersembunyi di bawah tanah
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 104, color: '#FF7043', lineHeight: 1 }}>
              {countVal}
            </div>
            <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 22, color: '#CFD8DC' }}>
              HOTSPOT AKTIF
            </div>
          </div>
        </div>

        {/* 4 Priority Province Cards */}
        <div style={{ position: 'absolute', top: 760, left: 70, right: 70, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {provinces.map((p, idx) => {
            const pEnter = spr(f, 30 + idx * 8, 12, 170);
            return (
              <div
                key={idx}
                style={{
                  background: 'rgba(23, 32, 38, 0.85)',
                  borderLeft: '6px solid #FF5722',
                  borderRadius: 16,
                  padding: '20px 28px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  transform: `translateX(${(1 - pEnter) * 120}px)`,
                  opacity: pEnter
                }}
              >
                <div>
                  <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 32, color: '#ECEFF1' }}>
                    {p.name}
                  </div>
                  <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 20, color: '#FF8A65', marginTop: 4 }}>
                    STATUS: {p.status}
                  </div>
                </div>
                <div
                  style={{
                    background: '#263238',
                    padding: '10px 24px',
                    borderRadius: 20,
                    fontFamily: 'Pop',
                    fontWeight: 900,
                    fontSize: 24,
                    color: '#FFB74D'
                  }}
                >
                  {p.hot}
                </div>
              </div>
            );
          })}
        </div>

        {/* Peat Fire Callout Warning */}
        <div
          style={{
            position: 'absolute',
            bottom: 220,
            left: 70,
            right: 70,
            background: 'rgba(216, 67, 21, 0.15)',
            border: '2px solid rgba(255, 112, 67, 0.5)',
            borderRadius: 20,
            padding: '24px 32px',
            transform: `translateY(${(1 - spr(f, 75, 12, 160)) * 80}px)`
          }}
        >
          <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 26, color: '#FFAB91' }}>
            ⚠️ KARAKTERISTIK LAHAN GAMBUT:
          </div>
          <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 22, color: '#CFD8DC', marginTop: 6, lineHeight: 1.4 }}>
            Permukaan terlihat padam, namun bara api menjalar di kedalaman 2–5 meter dan menghasilkan asap pekat berkepanjangan.
          </div>
        </div>
      </AbsoluteFill>
    </Cam>
  );
};

// =============================================
// SCENE 3: Operasi Darat & Modifikasi Cuaca (40.0 - 60.5s)
// =============================================
export const Scene3: React.FC = () => {
  const f = useCurrentFrame();
  const dur = fr(20.5);

  return (
    <Cam frame={f} dur={dur} depth={0.6}>
      <AbsoluteFill style={{ background: '#0F161A' }}>
        <SmokeWaves frame={f} color="#1E282D" opacity={0.4} />
        <EmberParticles frame={f} n={20} color="#FF9800" seed="sc3_emb" />

        {/* Top Header */}
        <div style={{ position: 'absolute', top: 220, left: 70, right: 70 }}>
          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 900,
              fontSize: 26,
              color: '#00E676',
              letterSpacing: 2
            }}
          >
            MOBILISASI SATGAS NASIONAL
          </div>
          <KineticWords
            text="GELAR OPERASI DARAT DAN MODIFIKASI CUACA"
            frame={f}
            delay={5}
            size={52}
            color="#FFFFFF"
            align="left"
          />
        </div>

        {/* Pillar 1: Operasi Darat */}
        <div
          style={{
            position: 'absolute',
            top: 480,
            left: 70,
            right: 70,
            background: 'rgba(21, 32, 38, 0.9)',
            borderLeft: '8px solid #00E676',
            borderRadius: 24,
            padding: '32px',
            transform: `translateX(${(1 - spr(f, 15, 11, 160)) * -140}px)`
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: '#00E676',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="#0A2218">
                <path d="M12 2L1 21h22L12 2zm0 3.99L19.53 19H4.47L12 5.99zM11 10h2v4h-2zm0 6h2v2h-2z" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 32, color: '#FFFFFF' }}>
                SATGAS DARAT MANGGALA AGNI
              </div>
              <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 22, color: '#A5D6A7', marginTop: 4 }}>
                Kolaborasi TNI · Polri · BPBD · Relawan MPA
              </div>
            </div>
          </div>
          <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 22, color: '#ECEFF1', marginTop: 18, lineHeight: 1.5 }}>
            Penyuntikan air bertekanan tinggi hingga ke lapisan bawah gambut dan pembuatan sekat bakar untuk mengisolasi penjalaran api.
          </div>
        </div>

        {/* Pillar 2: Operasi Udara (OMC) */}
        <div
          style={{
            position: 'absolute',
            top: 850,
            left: 70,
            right: 70,
            background: 'rgba(21, 32, 38, 0.9)',
            borderLeft: '8px solid #29B6F6',
            borderRadius: 24,
            padding: '32px',
            transform: `translateX(${(1 - spr(f, 30, 11, 160)) * 140}px)`
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                background: '#29B6F6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="#062231">
                <path d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 32, color: '#FFFFFF' }}>
                OPERASI MODIFIKASI CUACA (OMC)
              </div>
              <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 22, color: '#81D4FA', marginTop: 4 }}>
                BNPB & BMKG · Hujan Buatan & Water Bombing
              </div>
            </div>
          </div>
          <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 22, color: '#ECEFF1', marginTop: 18, lineHeight: 1.5 }}>
            Pesawat khusus menyemai natrium klorida (garam) ke awan kumulus potensial untuk mempercepat kondensasi hujan pembasah lahan.
          </div>
        </div>

        {/* Live Status Badge */}
        <div
          style={{
            position: 'absolute',
            bottom: 220,
            left: 70,
            right: 70,
            background: 'rgba(2, 136, 209, 0.2)',
            border: '2px solid rgba(41, 182, 246, 0.4)',
            borderRadius: 20,
            padding: '24px 32px',
            textAlign: 'center',
            transform: `scale(${spr(f, 45, 10, 150)})`
          }}
        >
          <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 26, color: '#80D8FF' }}>
            STATUS: 24 JAM OPERASI TERPADU TERUS BERJALAN
          </div>
        </div>
      </AbsoluteFill>
    </Cam>
  );
};

// =============================================
// SCENE 4: Suara Santri & Asrama Terkepung (60.5 - 82.0s)
// =============================================
export const Scene4: React.FC = () => {
  const f = useCurrentFrame();
  const dur = fr(21.5);

  return (
    <Cam frame={f} dur={dur} depth={0.5}>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 40%, #20292B 0%, #111719 70%, #090C0D 100%)'
        }}
      >
        <SmokeWaves frame={f} color="#37474F" opacity={0.7} />

        {/* Top Header Tag */}
        <div style={{ position: 'absolute', top: 220, left: 70, right: 70 }}>
          <div
            style={{
              background: '#FFA000',
              display: 'inline-block',
              padding: '10px 28px',
              borderRadius: 24,
              fontFamily: 'Pop',
              fontWeight: 900,
              fontSize: 24,
              color: '#000000',
              marginBottom: 16,
              transform: `scale(${spr(f, 5, 10, 180)})`
            }}
          >
            SUARA DARI PELOSOK PESANTREN
          </div>
          <KineticWords
            text="DI BALIK KABUT: RIBUAN SANTRI BERTAHAN"
            frame={f}
            delay={10}
            size={54}
            color="#FFFFFF"
            align="left"
          />
        </div>

        {/* Central Graphic: Santri Silhouette with Mask & Haze */}
        <div
          style={{
            position: 'absolute',
            top: 480,
            left: 70,
            right: 70,
            height: 520,
            background: 'linear-gradient(180deg, rgba(38, 50, 56, 0.7) 0%, rgba(20, 26, 29, 0.95) 100%)',
            border: '2px solid rgba(255, 160, 0, 0.3)',
            borderRadius: 28,
            padding: '36px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            transform: `scale(${spr(f, 15, 11, 160)})`
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            {/* Santri Silhouette Icon */}
            <div
              style={{
                width: 100,
                height: 100,
                borderRadius: '50%',
                background: '#37474F',
                border: '3px solid #FFA000',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <svg width="56" height="56" viewBox="0 0 24 24" fill="#FFA000">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 32, color: '#FFE082' }}>
                KONDISI ASRAMA SANTRI
              </div>
              <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 22, color: '#CFD8DC', marginTop: 4 }}>
                Riau · Jambi · Sumsel · Kalbar · Kalsel
              </div>
            </div>
          </div>

          {/* Impact bullet points */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[
              'Aktivitas ngaji di luar ruangan terpaksa dihentikan',
              'Lantunan hafalan tersendat batuk & sesak napas',
              'Masker kesehatan jadi pelindung wajib dalam asrama',
              'Ancaman Infeksi Saluran Pernapasan Akut (ISPA)'
            ].map((pt, idx) => {
              const pTr = spr(f, 25 + idx * 8, 12, 170);
              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    transform: `translateX(${(1 - pTr) * 80}px)`,
                    opacity: pTr
                  }}
                >
                  <div
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      background: '#FF7043',
                      flexShrink: 0
                    }}
                  />
                  <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 24, color: '#ECEFF1' }}>
                    {pt}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Audio Waveform visualization */}
        <div
          style={{
            position: 'absolute',
            bottom: 220,
            left: 70,
            right: 70,
            background: 'rgba(16, 23, 26, 0.9)',
            border: '2px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 24,
            padding: '24px 32px',
            transform: `translateY(${(1 - spr(f, 40, 11, 160)) * 80}px)`
          }}
        >
          <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 20, color: '#90A4AE', marginBottom: 12 }}>
            SUARA KEMANUSIAAN: DI BALIK DATA STATISTIK BENCANA
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 48 }}>
            {Array.from({ length: 24 }).map((_, i) => {
              const waveH = 12 + Math.abs(Math.sin(f * 0.18 + i * 0.4)) * 36;
              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: `${waveH}px`,
                    background: i % 2 === 0 ? '#FFA000' : '#FF7043',
                    borderRadius: 4
                  }}
                />
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </Cam>
  );
};

// =============================================
// SCENE 5: Ikhtiar Langit: Shalat Istisqa (82.0 - 103.0s)
// =============================================
export const Scene5: React.FC = () => {
  const f = useCurrentFrame();
  const dur = fr(21.0);

  // Cloud darkness build up towards the end
  const cloudDarken = lin(f, fr(14.0), fr(20.0), 0, 1);

  return (
    <Cam frame={f} dur={dur} depth={0.6}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 30%, ${
            cloudDarken > 0.5 ? '#1A232E' : '#2D1F1C'
          } 0%, #101518 70%, #090C0E 100%)`
        }}
      >
        <SmokeWaves frame={f} color="#263238" opacity={0.5} />

        {/* Top Header */}
        <div style={{ position: 'absolute', top: 220, left: 70, right: 70 }}>
          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 900,
              fontSize: 26,
              color: '#81C784',
              letterSpacing: 2
            }}
          >
            IKHTIAR BUMI DAN LANGIT
          </div>
          <KineticWords
            text="SHALAT ISTISQA: SUJUD DI ATAS TANAH KERING"
            frame={f}
            delay={5}
            size={52}
            color="#FFFFFF"
            align="left"
          />
        </div>

        {/* Sacred Arch Visual / Prayer Graphic */}
        <div
          style={{
            position: 'absolute',
            top: 480,
            left: 70,
            right: 70,
            height: 520,
            background: 'linear-gradient(135deg, rgba(27, 48, 38, 0.85) 0%, rgba(13, 26, 20, 0.95) 100%)',
            border: '2px solid rgba(129, 199, 132, 0.4)',
            borderRadius: 28,
            padding: '36px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 60px rgba(76, 175, 80, 0.25)',
            transform: `scale(${spr(f, 15, 11, 160)})`
          }}
        >
          {/* Mosque / Mihrab Arch SVG */}
          <svg width="140" height="140" viewBox="0 0 24 24" fill="#81C784">
            <path d="M12 2C8 6 4 9 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8c0-5-4-8-8-12zm0 16c-2.21 0-4-1.79-4-4 0-2.45 2.1-4.94 4-6.84 1.9 1.9 4 4.39 4 6.84 0 2.21-1.79 4-4 4z" />
          </svg>

          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 900,
              fontSize: 38,
              color: '#E8F5E9',
              marginTop: 18,
              textAlign: 'center'
            }}
          >
            MENGETUK PINTU RAHMAT
          </div>

          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 600,
              fontSize: 24,
              color: '#C8E6C9',
              marginTop: 12,
              textAlign: 'center',
              lineHeight: 1.5,
              maxWidth: 700
            }}
          >
            Di tengah kemarau panjang dan pekatnya kabut asap, para santri melantunkan istighfar dan doa tulus memohon turunnya hujan pemadam bencana.
          </div>
        </div>

        {/* Rain Gathering Clouds Indicator */}
        <div
          style={{
            position: 'absolute',
            bottom: 220,
            left: 70,
            right: 70,
            background: 'rgba(38, 50, 56, 0.85)',
            border: '2px solid rgba(129, 212, 250, 0.4)',
            borderRadius: 20,
            padding: '24px 32px',
            transform: `translateY(${(1 - spr(f, 35, 12, 160)) * 80}px)`
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 22, color: '#B0BEC5' }}>
                DINAMIKA CUACA BMKG
              </div>
              <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 30, color: '#80D8FF', marginTop: 4 }}>
                POTENSI PEMBENTUKAN AWAN HUJAN
              </div>
            </div>
            <div
              style={{
                background: '#0288D1',
                padding: '12px 24px',
                borderRadius: 20,
                fontFamily: 'Pop',
                fontWeight: 900,
                fontSize: 24,
                color: '#FFFFFF'
              }}
            >
              PELUANG TINGGI
            </div>
          </div>
        </div>
      </AbsoluteFill>
    </Cam>
  );
};

// =============================================
// SCENE 6: Hujan, Harapan & Refleksi (103.0 - 120.0s)
// =============================================
export const Scene6: React.FC = () => {
  const f = useCurrentFrame();
  const dur = fr(17.0);

  return (
    <Cam frame={f} dur={dur} depth={0.5}>
      <AbsoluteFill
        style={{
          background: 'radial-gradient(circle at 50% 30%, #152733 0%, #0C161C 70%, #060B0E 100%)'
        }}
      >
        {/* Animated Rain Streaks */}
        <svg width={W} height={H} style={{ position: 'absolute', pointerEvents: 'none', zIndex: 10 }}>
          {Array.from({ length: 50 }).map((_, i) => {
            const rx = random(`rain_x_${i}`) * W;
            const rSpeed = 18 + random(`rain_s_${i}`) * 16;
            const rLen = 40 + random(`rain_l_${i}`) * 60;
            const ry = (f * rSpeed + random(`rain_y_${i}`) * H) % (H + 100) - 100;
            return (
              <line
                key={i}
                x1={rx}
                y1={ry}
                x2={rx - 6}
                y2={ry + rLen}
                stroke="#80D8FF"
                strokeWidth="2.5"
                opacity={0.4 + 0.5 * random(`rain_o_${i}`)}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* Top Header Tag */}
        <div style={{ position: 'absolute', top: 220, left: 70, right: 70 }}>
          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 900,
              fontSize: 26,
              color: '#4DD0E1',
              letterSpacing: 2
            }}
          >
            REFLEKSI & MASA DEPAN
          </div>
          <KineticWords
            text="MENJAGA TITIPAN BUMI NUSANTARA"
            frame={f}
            delay={5}
            size={56}
            color="#FFFFFF"
            align="left"
          />
        </div>

        {/* Central Card: Healing Nature & Collective Responsibility */}
        <div
          style={{
            position: 'absolute',
            top: 480,
            left: 70,
            right: 70,
            background: 'linear-gradient(135deg, rgba(20, 42, 35, 0.9) 0%, rgba(10, 24, 20, 0.95) 100%)',
            border: '2px solid rgba(77, 208, 225, 0.4)',
            borderRadius: 28,
            padding: '40px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
            transform: `scale(${spr(f, 15, 11, 160)})`
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: '#00BFA5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <svg width="36" height="36" viewBox="0 0 24 24" fill="#00382F">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: 'Pop', fontWeight: 900, fontSize: 32, color: '#A7FFEB' }}>
                AMANAH PELESTARIAN HUTAN
              </div>
              <div style={{ fontFamily: 'Pop', fontWeight: 600, fontSize: 20, color: '#80CBC4' }}>
                Ikhtiar Bersama Melindungi Negeri
              </div>
            </div>
          </div>

          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 600,
              fontSize: 24,
              color: '#ECEFF1',
              lineHeight: 1.6
            }}
          >
            Dari perjuangan tanpa henti satgas di garis api, hingga doa hening ribuan santri di bilik asrama, bencana ini menegur kita: saatnya hentikan pembakaran dan jaga nafas generasi masa depan.
          </div>
        </div>

        {/* Footer Credit & Sources Stamp */}
        <div
          style={{
            position: 'absolute',
            bottom: 220,
            left: 70,
            right: 70,
            textAlign: 'center',
            transform: `translateY(${(1 - spr(f, 30, 11, 160)) * 60}px)`
          }}
        >
          <div
            style={{
              fontFamily: 'Pop',
              fontWeight: 600,
              fontSize: 20,
              color: '#90A4AE',
              letterSpacing: 1
            }}
          >
            SUMBER RESMI: SIPONGI KEMENHUT · BMKG · BNPB · PONDOK PESANTREN
          </div>
        </div>
      </AbsoluteFill>
    </Cam>
  );
};

// =============================================
// MAIN COMPOSITION
// =============================================
export const Main: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();

  const bs = cues.bounds.map(fr);
  const total = fr(cues.dur);

  const scenes = [Scene1, Scene2, Scene3, Scene4, Scene5, Scene6];
  const starts = [0, ...bs];
  const ends = [...bs, total];

  const palette = [
    ['#FF5722', '#1B1412'],
    ['#4FC3F7', '#10171B'],
    ['#00E676', '#0F1813'],
    ['#FFA000', '#1C1814'],
    ['#81C784', '#121F17'],
    ['#4DD0E1', '#0E1A1F']
  ];

  return (
    <AbsoluteFill style={{ background: '#0B0D0E', overflow: 'hidden' }}>
      <Audio src={staticFile('mix.wav')} />

      {scenes.map((SceneComp, i) => (
        <Sequence
          key={i}
          from={starts[i]}
          durationInFrames={ends[i] - starts[i]}
        >
          <SceneComp />
        </Sequence>
      ))}

      <Wipes palette={palette} />

      {/* Final Smooth Fade-out */}
      <AbsoluteFill
        style={{
          background: '#0B0D0E',
          opacity: lin(frame, total - 25, total),
          zIndex: 60,
          pointerEvents: 'none'
        }}
      />
    </AbsoluteFill>
  );
};
