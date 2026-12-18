import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** Home-screen icon for iPhone: the logo mark on a full-bleed square (iOS rounds the corners). */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #14B8A6, #0F766E)',
        }}
      >
        <svg width="150" height="150" viewBox="8 6 48 50">
          <rect x="16" y="13" width="32" height="40" rx="7" fill="#fff" />
          <rect x="24" y="8.5" width="16" height="9" rx="3.5" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2.5" />
          <path
            transform="translate(20.6 21) scale(.95)"
            d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"
            fill="#F43F5E"
          />
          <path
            d="M27.6 31.4l3.1 3.1 5.8-5.9"
            fill="none"
            stroke="#fff"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    size
  );
}
