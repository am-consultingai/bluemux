import { useEffect, useState } from 'react';

interface IVisibleArea {
  top: number;
  height: number;
}

/** What the on-screen keyboard leaves free. Page heights such as `dvh` don't take it into account. */
const useVisibleArea = (isEnabled: boolean): IVisibleArea | null => {
  const [area, setArea] = useState<IVisibleArea | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isEnabled || !viewport) return;
    const update = () => setArea({ top: viewport.offsetTop, height: viewport.height });
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      setArea(null);
    };
  }, [isEnabled]);

  return area;
};

export default useVisibleArea;
