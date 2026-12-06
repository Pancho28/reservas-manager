import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Inter, Outfit } from 'next/font/google';
import { Providers } from '@/providers/Providers';
import { PaletteMode } from '@/lib/theme/tokens';
import { COLOR_MODE_STORAGE_KEY } from '@/context/ColorModeContext';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

const outfit = Outfit({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-outfit',
});

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'ReservasManager | SaaS de Reservas & Floor Management',
  description: 'Plataforma SaaS de reservas gastronómicas, gestión visual de sala 2D y motor de pacing.',
  manifest: '/manifest.json',
};

function resolveInitialColorMode(): PaletteMode {
  const saved = cookies().get(COLOR_MODE_STORAGE_KEY)?.value;
  return saved === 'light' ? 'light' : 'dark';
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialMode = resolveInitialColorMode();

  return (
    <html
      lang="es"
      className={`${inter.variable} ${outfit.variable}`}
      style={{ colorScheme: initialMode }}
    >
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </head>
      <body>
        <Providers initialMode={initialMode}>{children}</Providers>
      </body>
    </html>
  );
}
