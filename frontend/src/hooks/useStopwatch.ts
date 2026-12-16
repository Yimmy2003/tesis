import { useState, useRef, useCallback, useEffect } from 'react';

type StopwatchStatus = 'idle' | 'running' | 'paused';

function formatTime(ms: number): string {
  const totalCentiseconds = Math.floor(ms / 10);
  const centiseconds = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centiseconds).padStart(2, '0')}`;
}

export function useStopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState<StopwatchStatus>('idle');

  const startTimeRef = useRef<number>(0);
  const accumulatedRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const tickRef = useRef<((now: number) => void) | null>(null);

  const reset = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setElapsed(0);
    accumulatedRef.current = 0;
    startTimeRef.current = 0;
    setStatus('idle');
  }, []);

  const tick = useCallback((now: number) => {
    const delta = now - startTimeRef.current;
    setElapsed(accumulatedRef.current + delta);
    rafRef.current = requestAnimationFrame(tickRef.current!);
  }, []);

  useEffect(() => {
    tickRef.current = tick;
  }, [tick]);

  const start = useCallback(() => {
    if (status === 'running') return;
    startTimeRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tickRef.current!);
    setStatus('running');
  }, [status]);

  const pause = useCallback(() => {
    if (status !== 'running') return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    accumulatedRef.current += performance.now() - startTimeRef.current;
    setStatus('paused');
  }, [status]);

  const stop = useCallback((): number => {
    if (status === 'idle') return 0;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    let finalElapsed = accumulatedRef.current;
    if (status === 'running') {
      finalElapsed += performance.now() - startTimeRef.current;
    }
    const seconds = parseFloat((finalElapsed / 1000).toFixed(2));
    reset();
    return seconds;
  }, [status, reset]);

  return {
    elapsed,
    formatted: formatTime(elapsed),
    status,
    start,
    pause,
    stop,
    reset,
  };
}