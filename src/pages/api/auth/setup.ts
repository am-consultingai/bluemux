import type { NextApiRequest, NextApiResponse } from 'next';
import { needsSetup, updateConfig, generateSecret, hashPassword } from '@/lib/config-store';
import { updateAccessFromConfig } from '@/lib/access-filter';
import { verifyRequestSession } from '@/lib/auth';
import { isMarkedLocal, isPasswordless, setSignIn } from '@/lib/local-sign-in';
import { isOwnAddress } from '@/lib/request-origin';

let setupLock: Promise<void> = Promise.resolve();

const isInitMode = () => !!process.env.INIT_PASSWORD;

const handler = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method === 'GET') {
    const setup = await needsSetup();
    const requiresAuth =
      setup && isInitMode() && !(await verifyRequestSession(req.headers.cookie));
    const hostEnvLocked = typeof process.env.HOST === 'string' && process.env.HOST.trim().length > 0;
    return res.status(200).json({
      needsSetup: setup,
      requiresAuth,
      hostEnvLocked,
      // Whoever chooses to have no password has to be able to get in without one
      canGoWithoutPassword: setup && isMarkedLocal(req.headers),
      canSignInHere: isPasswordless() && isMarkedLocal(req.headers),
      hasPassword: !!process.env.AUTH_PASSWORD,
    });
  }

  if (req.method === 'POST') {
    const { authPassword, signIn, locale, appTheme, terminalTheme, dangerouslySkipPermissions, networkAccess } = req.body ?? {};
    const isWithoutPassword = signIn === 'none-here';
    if (isWithoutPassword && !isMarkedLocal(req.headers)) {
      return res.status(403).json({ error: 'Open bluemux at localhost on this computer to use it without a password.' });
    }
    if (!isWithoutPassword && (!authPassword || typeof authPassword !== 'string')) {
      return res.status(400).json({ error: 'Password is required.' });
    }

    const VALID_NETWORK_ACCESS = ['localhost', 'tailscale', 'all'] as const;
    const resolvedNetworkAccess = (VALID_NETWORK_ACCESS as readonly string[]).includes(networkAccess)
      ? (networkAccess as typeof VALID_NETWORK_ACCESS[number])
      : undefined;

    let release: () => void;
    const next = new Promise<void>((r) => { release = r; });
    const prev = setupLock;
    setupLock = next;
    await prev;

    try {
      const setup = await needsSetup();
      if (!setup) {
        return res.status(400).json({ error: 'Setup already completed.' });
      }

      if (isInitMode() && !(await verifyRequestSession(req.headers.cookie))) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      if (!isInitMode() && !isOwnAddress(req.headers.host)) {
        return res.status(403).json({ error: 'Open bluemux by its IP address or localhost to set the first password.' });
      }

      const hashedPassword = isWithoutPassword ? undefined : await hashPassword(authPassword);
      const access = isWithoutPassword ? 'localhost' : resolvedNetworkAccess;
      const authSecret = generateSecret();

      await updateConfig({
        ...(hashedPassword ? { authPassword: hashedPassword } : { signIn: 'none-here' as const }),
        authSecret,
        locale: locale || 'en',
        appTheme: appTheme || 'dark',
        terminalTheme,
        dangerouslySkipPermissions: dangerouslySkipPermissions ?? false,
        ...(access ? { networkAccess: access } : {}),
      });

      if (access) {
        updateAccessFromConfig(access);
      }

      setSignIn(isWithoutPassword ? 'none-here' : 'password');
      if (hashedPassword) process.env.AUTH_PASSWORD = hashedPassword;
      process.env.NEXTAUTH_SECRET = authSecret;
      delete process.env.INIT_PASSWORD;

      return res.status(200).json({ ok: true });
    } finally {
      release!();
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Method not allowed' });
};

export default handler;
