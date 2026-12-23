'use client';

import { useAuth } from '@/lib/auth';
import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading, sessionExpired } = useAuth();
  const pathname = usePathname();

  const isLoginPage = pathname === '/login' || pathname === '/';

  if (loading) {
    return (
      <div className="flex items-center justify-center w-full min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pdc-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated || isLoginPage) {
    return <div className="flex-1">{children}</div>;
  }

  return (
    <>
      <Sidebar />
      <main className="flex-1 overflow-auto">
        {sessionExpired && (
          <div role="alert" className="sticky top-0 z-50 px-4 py-3 bg-red-50 border-b border-red-200 text-sm text-red-700">
            Ta session a expiré : rien n&apos;est enregistré pour l&apos;instant.{' '}
            <a href="/login" target="_blank" rel="noopener" className="font-semibold underline">
              Reconnecte-toi dans un nouvel onglet
            </a>
            , puis reviens ici et réessaie.
          </div>
        )}
        {children}
      </main>
    </>
  );
}
