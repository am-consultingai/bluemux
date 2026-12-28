import { useSyncExternalStore } from 'react';
import useConfigStore from '@/hooks/use-config-store';

const OWN_NAMES = ['localhost', '127.0.0.1', '[::1]'];

const subscribe = () => () => {};

/** Whether this page gets in without a password, so that signing out would do nothing. */
const useNeedsNoPassword = (): boolean => {
  const signIn = useConfigStore((s) => s.signIn);
  const isHere = useSyncExternalStore(subscribe, () => OWN_NAMES.includes(window.location.hostname), () => false);
  return isHere && signIn === 'none-here';
};

export default useNeedsNoPassword;
