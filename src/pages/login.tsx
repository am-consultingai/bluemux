import { useTranslations } from 'next-intl';
import type { GetServerSideProps } from 'next';
import { LoginForm } from '@/components/features/login/login-form';
import OnboardingWizard from '@/components/features/login/onboarding-wizard';
import AppLogo from '@/components/layout/app-logo';
import { Button } from '@/components/ui/button';
import { SIGNED_IN_PARAM } from '@/lib/local-sign-in';
import Head from 'next/head';
import { useEffect, useState } from 'react';
import { loadMessagesServer } from '@/lib/load-messages';

type TMode = 'loading' | 'onboarding' | 'login' | 'initLogin' | 'noCookies' | 'onlyHere';

const LoginPage = () => {
  const t = useTranslations('login');
  const [mode, setMode] = useState<TMode>('loading');
  const [hostEnvLocked, setHostEnvLocked] = useState(false);
  const [canGoWithoutPassword, setCanGoWithoutPassword] = useState(false);

  useEffect(() => {
    const checkSetup = async () => {
      try {
        const res = await fetch('/api/auth/setup');
        const { needsSetup, requiresAuth, hostEnvLocked, canGoWithoutPassword, canSignInHere, hasPassword } = await res.json();
        setHostEnvLocked(!!hostEnvLocked);
        setCanGoWithoutPassword(!!canGoWithoutPassword);
        if (needsSetup) {
          setMode(requiresAuth ? 'initLogin' : 'onboarding');
        } else if (new URLSearchParams(window.location.search).has(SIGNED_IN_PARAM)) {
          setMode('noCookies');
        } else if (canSignInHere) {
          // A link inside the app led here, and only a full load signs in
          window.location.replace('/');
        } else {
          setMode(hasPassword ? 'login' : 'onlyHere');
        }
      } catch {
        setMode('login');
      }
    };
    checkSetup();
  }, []);

  const isOnboarding = mode === 'onboarding' || mode === 'initLogin';

  return (
    <>
      <Head>
        <title>{isOnboarding ? t('setupTitle') : t('pageTitle')}</title>
      </Head>
      <div className="flex min-h-svh items-center justify-center p-6">
        <div className={isOnboarding ? 'w-full max-w-sm' : 'w-full max-w-xs'}>
          {mode === 'loading' && (
            <div className="flex justify-center py-16">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
            </div>
          )}
          {mode === 'initLogin' && <LoginForm onSuccess={() => setMode('onboarding')} />}
          {mode === 'onboarding' && <OnboardingWizard onComplete={() => setMode('login')} hostEnvLocked={hostEnvLocked} canGoWithoutPassword={canGoWithoutPassword} />}
          {mode === 'login' && <LoginForm />}
          {(mode === 'noCookies' || mode === 'onlyHere') && (
            <div className="flex flex-col items-center gap-10 text-center">
              <AppLogo shimmer size="xl" />
              <p className="text-sm text-muted-foreground">{t(mode)}</p>
              {/* A full load, because only that signs in */}
              <Button variant="outline" onClick={() => { window.location.href = '/'; }}>{t('tryAgain')}</Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async (context) => {
  const messages = await loadMessagesServer();
  const isElectron = /Electron/i.test(context.req.headers['user-agent'] ?? '');
  return { props: { messages, isElectron } };
};

export default LoginPage;
