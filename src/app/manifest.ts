import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'UDUS Smart QR Scanner',
    short_name: 'UDUS Scan',
    description: '100% Offline-First Classroom Attendance QR Scanner for UDUS',
    start_url: '/scan',
    display: 'standalone',
    background_color: '#064e3b',
    theme_color: '#064e3b',
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
