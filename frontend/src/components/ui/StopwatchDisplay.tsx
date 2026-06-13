interface StopwatchDisplayProps {
  time: string;
  status: 'idle' | 'running' | 'paused';
}

export function StopwatchDisplay({ time, status }: StopwatchDisplayProps) {
  const parts = time.split(/[:.]/);
  const [min, sec, cs] = parts;

  const colorByStatus = {
    idle: 'text-slate-400',
    running: 'text-green-600',
    paused: 'text-amber-500',
  };

  const separatorColor = {
    idle: 'text-slate-300',
    running: 'text-green-400',
    paused: 'text-amber-300',
  };

  return (
    <div className="flex flex-col items-center py-6">
      <div className={`font-mono text-6xl sm:text-7xl font-bold tracking-wider ${colorByStatus[status]}`}>
        <span>{min}</span>
        <span className={`${separatorColor[status]} ${status === 'running' ? 'animate-pulse' : ''}`}>:</span>
        <span>{sec}</span>
        <span className={`${separatorColor[status]} ${status === 'running' ? 'animate-pulse' : ''}`}>.</span>
        <span className="text-4xl sm:text-5xl">{cs}</span>
      </div>
      <div className="mt-2 text-sm text-slate-500 font-medium uppercase tracking-widest">
        {status === 'idle' && 'Listo'}
        {status === 'running' && 'En curso...'}
        {status === 'paused' && 'Pausado'}
      </div>
    </div>
  );
}
