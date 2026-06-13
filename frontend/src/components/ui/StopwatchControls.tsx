import { Icon } from './Icon';

interface StopwatchControlsProps {
  status: 'idle' | 'running' | 'paused';
  onStart: () => void;
  onPause: () => void;
  onStop: () => void;
  onReset: () => void;
}

export function StopwatchControls({ status, onStart, onPause, onStop, onReset }: StopwatchControlsProps) {
  return (
    <div className="flex justify-center gap-4">
      {status === 'idle' && (
        <button
          onClick={onStart}
          className="w-16 h-16 rounded-full bg-green-500 hover:bg-green-600 text-white flex items-center justify-center transition-all hover:scale-105 shadow-lg"
          title="Iniciar"
        >
          <Icon name="play" className="w-7 h-7 ml-1" />
        </button>
      )}

      {status === 'running' && (
        <>
          <button
            onClick={onPause}
            className="w-16 h-16 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center transition-all hover:scale-105 shadow-lg"
            title="Pausar"
          >
            <Icon name="pause" className="w-7 h-7" />
          </button>
          <button
            onClick={onStop}
            className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-all hover:scale-105 shadow-lg"
            title="Detener y guardar"
          >
            <Icon name="stop" className="w-7 h-7" />
          </button>
        </>
      )}

      {status === 'paused' && (
        <>
          <button
            onClick={onStart}
            className="w-16 h-16 rounded-full bg-green-500 hover:bg-green-600 text-white flex items-center justify-center transition-all hover:scale-105 shadow-lg"
            title="Reanudar"
          >
            <Icon name="play" className="w-7 h-7 ml-1" />
          </button>
          <button
            onClick={onStop}
            className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center transition-all hover:scale-105 shadow-lg"
            title="Detener y guardar"
          >
            <Icon name="stop" className="w-7 h-7" />
          </button>
          <button
            onClick={onReset}
            className="w-12 h-12 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 flex items-center justify-center transition-all hover:scale-105 self-center"
            title="Reiniciar"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </>
      )}
    </div>
  );
}
