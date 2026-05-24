import type { Metadata, Viewport } from 'next';
import './globals.css';
import BottomTabBar from '@/components/BottomTabBar';
import RegisterTrackerSW from '@/components/RegisterTrackerSW';

export const metadata: Metadata = {
  title: 'Hanoi Ultimate Club',
  description: 'Hanoi Ultimate Club - King and Queen League – bảng xếp hạng, thống kê và lịch trận.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Hanoi Ultimate Club' },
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
      <body className="min-h-screen flex flex-col">
        <RegisterTrackerSW />
        {children}
        <BottomTabBar />
      </body>
    </html>
  );
}
