import { useEffect, useState } from 'react';

/** 요청이 0.3초 넘게 걸릴 때만 스피너를 보인다 — ui-design §1.2 "진행 표시" */
export const SPINNER_DELAY_MS = 300;

export function useDelayedFlag(active: boolean, delayMs = SPINNER_DELAY_MS): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setShown(true), delayMs);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [active, delayMs]);
  return active && shown;
}
