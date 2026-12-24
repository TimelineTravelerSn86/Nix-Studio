import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Nix Studio — See what Nix hides.';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0D1524',
          color: '#EAF0FB',
          padding: '64px 72px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <svg width="64" height="64" viewBox="0 0 48 48" fill="none">
            <rect width="48" height="48" rx="11" fill="#15213A" />
            <path d="M35 35V13" fill="none" stroke="#7FB8FF" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round" />
            <path d="M13 35V13L35 35" fill="none" stroke="#F5B84B" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="13" cy="35" r="5.6" fill="#F5B84B" />
            <circle cx="13" cy="13" r="4.4" fill="#F5B84B" />
            <circle cx="35" cy="35" r="4" fill="#F5B84B" />
            <circle cx="35" cy="13" r="3.6" fill="#15213A" stroke="#7FB8FF" strokeWidth="2" />
          </svg>
          <span style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Nix Studio
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.04, letterSpacing: '-0.03em' }}>
            See what
          </div>
          <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.04, letterSpacing: '-0.03em', color: '#F5B84B' }}>
            Nix hides.
          </div>
          <div style={{ fontSize: 26, color: '#A9B8D6', marginTop: '12px' }}>
            A learning workbench for Nix, NixOS and flakes.
          </div>
        </div>

        {/* Small amber why-chain motif */}
        <svg width="420" height="44" viewBox="0 0 420 44" fill="none">
          <line x1="16" y1="22" x2="140" y2="22" stroke="#F5B84B" strokeWidth="4" />
          <line x1="140" y1="22" x2="270" y2="22" stroke="#F5B84B" strokeWidth="4" />
          <line x1="270" y1="22" x2="396" y2="22" stroke="#F5B84B" strokeWidth="4" />
          <circle cx="16" cy="22" r="9" fill="#F5B84B" />
          <circle cx="140" cy="22" r="7" fill="#15213A" stroke="#F5B84B" strokeWidth="3.5" />
          <circle cx="270" cy="22" r="7" fill="#15213A" stroke="#F5B84B" strokeWidth="3.5" />
          <circle cx="396" cy="22" r="9" fill="#7FB8FF" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
