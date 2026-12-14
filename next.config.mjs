import { readFileSync } from 'node:fs';

const isDev = process.env.NODE_ENV !== 'production';

// Zero-config project id: read it from .firebaserc (created by `firebase use`) and expose it to server code.
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID ?? '';
try {
  const rc = JSON.parse(readFileSync(new URL('./.firebaserc', import.meta.url), 'utf8'));
  const candidate = rc?.projects?.default;
  if (!firebaseProjectId && typeof candidate === 'string' && !candidate.startsWith('YOUR_')) firebaseProjectId = candidate;
} catch {
  /* no .firebaserc: the Admin SDK auto-detects on Firebase / Cloud Run */
}

// Content-Security-Policy: Next.js needs inline scripts for hydration data; tighten with nonces if you add third-party scripts.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Docker/Cloud Run sets NEXT_OUTPUT=standalone. Firebase App Hosting builds with its own adapter, so leave it off.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
  env: { FIREBASE_PROJECT_ID: firebaseProjectId },
  poweredByHeader: false,
  reactStrictMode: true,
  images: { formats: ['image/avif', 'image/webp'] },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
    ];
  },
};

export default nextConfig;
