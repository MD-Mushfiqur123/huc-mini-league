import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HUC 5v5 · Hat League',
  description: 'Hanoi Ultimate Club Mini Hat League – bảng xếp hạng, thống kê và lịch trận.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>{children}</body>
    </html>
  );
}
