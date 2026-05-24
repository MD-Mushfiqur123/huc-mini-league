import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'HUC Admin',
  description: 'Khu quản trị Hanoi Ultimate Club - King and Queen League — chấm điểm, lập lịch, quản lý mùa giải.',
  manifest: '/admin.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'HUC Admin' },
  icons: { apple: '/icons/admin-apple-touch-icon.png' },
};

export const viewport: Viewport = {
  themeColor: '#E5342B',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
