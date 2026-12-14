import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Foresight Paths Observatory',
    short_name: 'Foresight Paths',
    description:
      'Source-attributed global intelligence, geospatial awareness, evidence analysis, and AI-assisted project reviews.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#07070B',
    theme_color: '#07070B',
    icons: [
      {
        src: '/foresight-paths-observatory.webp',
        sizes: 'any',
        type: 'image/webp',
        purpose: 'any',
      },
    ],
  };
}
