import { useState, useEffect } from 'react';

/**
 * Granular countdown timer hook for self-destructing messages.
 * Automatically triggers onBurn when the timer reaches 0 to zero out RAM memory.
 */
export function useBurnTimer(
  expiresAt: number | null,
  ttl: number,
  onBurn: () => void
) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() => {
    if (!expiresAt) return 0;
    const diff = Math.ceil((expiresAt - Date.now()) / 1000);
    return Math.max(0, diff);
  });

  useEffect(() => {
    if (!expiresAt || ttl <= 0) return;

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setRemainingSeconds(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        onBurn();
      }
    }, 200);

    return () => clearInterval(interval);
  }, [expiresAt, ttl, onBurn]);

  const progressPercent = ttl > 0 ? (remainingSeconds / ttl) * 100 : 0;

  return {
    remainingSeconds,
    progressPercent,
    isExpiring: remainingSeconds > 0 && remainingSeconds <= 5
  };
}
