import { ImageResponse } from 'next/og';

export const alt = 'OmniBid — Freelance Job Checker';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 80, background: '#05070F', color: 'white', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 96, height: 96, borderRadius: 20, background: '#0D1424', color: '#F5B301', fontSize: 44, fontWeight: 900 }}>OB</div>
          <div style={{ fontSize: 64, fontWeight: 900 }}>OmniBid</div>
        </div>
        <div style={{ marginTop: 40, fontSize: 48, fontWeight: 700 }}>Freelance Job Checker</div>
        <div style={{ marginTop: 16, fontSize: 30, color: '#A8B3C7' }}>Paste a job. Get Apply, Maybe, or Skip — with reasons.</div>
      </div>
    ),
    size,
  );
}
