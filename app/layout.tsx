import type { Metadata, Viewport } from 'next';
import './globals.css';
import BottomTabBar from '@/components/BottomTabBar';
import RegisterTrackerSW from '@/components/RegisterTrackerSW';

export const metadata: Metadata = {
  title: 'HUC 5v5 · Hat League',
  description: 'Hanoi Ultimate Club Mini Hat League – bảng xếp hạng, thống kê và lịch trận.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'HUC 5v5' },
  icons: { apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#74BB01',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="min-h-screen flex flex-col pb-16 md:pb-0">
        <RegisterTrackerSW />
        {children}
        <BottomTabBar />
      </body>
    </html>
  );
}
