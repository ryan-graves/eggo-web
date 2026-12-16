'use client';

import { type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { AuthProvider } from './AuthProvider';
import { UserPreferencesProvider } from './UserPreferencesProvider';
import { CollectionProvider } from '@/hooks/useCollection';
import { NavigationLoadingProvider } from '@/hooks/useNavigationLoading';
import { NavigationProgress } from '@/components/NavigationProgress';
import styles from './Providers.module.css';

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps): React.JSX.Element {
  return (
    <AuthProvider>
      <NavigationLoadingProvider>
        <UserPreferencesProvider>
          <CollectionProvider>
            <NavigationProgress />
            {children}
            <Toaster
              position="bottom-center"
              // Sonner sets its own system font stack on the toaster.
              style={{ fontFamily: 'inherit' }}
              toastOptions={{
                // Toasts float over content, so they take the thick glass
                // material (DESIGN.md › Materials); thick keeps a stack of
                // them legible.
                style: {
                  background: 'var(--glass-thick)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--glass-rim)',
                  borderRadius: 'var(--radius-xl)',
                  boxShadow: 'var(--shadow-glass)',
                  WebkitBackdropFilter: 'var(--glass-backdrop)',
                  backdropFilter: 'var(--glass-backdrop)',
                },
                classNames: { description: styles.toastDescription },
              }}
            />
          </CollectionProvider>
        </UserPreferencesProvider>
      </NavigationLoadingProvider>
    </AuthProvider>
  );
}
