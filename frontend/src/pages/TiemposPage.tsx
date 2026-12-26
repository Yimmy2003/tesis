import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, tiempoService, unwrapList } from '../services/api';
import type { Deportista } from '../types';
import { useToast } from '../hooks/useToast';
import { useStopwatch } from '../hooks/useStopwatch';
import { StopwatchDisplay } from '../components/ui/StopwatchDisplay';
import { StopwatchControls } from '../components/ui/StopwatchControls';

interface ApiError {
  response?: {
    data?: {
      tiempo_segundos?: string[];
      detail?: string;
    };
  };
}

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;
type TabType = 'cronometro' | 'manual' | 'estadisticas';

export function TiemposPage() {
  const [searchParams] = useSearchParams();
  const inicialDeportista = searchParams.get('deportista');
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<TabType>('cronometro');
  const [deportistaId, setDeportistaId] = useState(inicialDeportista ? Number(inicialDeportista) : 0);
  const [estilo, setEstilo] = useState<string>('libre');
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingTime, setPendingTime] = useState<number | null>(null);
  const { addToast } = useToast();

  const [fechaDesdeStats, setFechaDesdeStats] = useState<string>('');
  const [fechaHastaStats, setFechaHastaStats] = useState<string>('');

  const stopwatch = useStopwatch();

  const { data: deportistas = [] } = useQuery({
    queryKey: ['deportistas'],
    queryFn: () => deportivoService.getAll({ activo: 'true' }).then((r) => unwrapList<Deportista>(r.data)),
  });

  const { data: estadisticas } = useQuery({
    queryKey: ['tiempos-estadisticas', deportistaId, fechaDesdeStats, fechaHastaStats],
    queryFn: () => deportivoService.getTiemposEstadisticas(deportistaId, fechaDesdeStats, fechaHastaStats).then((r) => r.data),
    enabled: !!deportistaId,
  });

  const createMutation = useMutation({
    mutationFn: (data: { Deportista: number; estilo: string; tiempo_segundos: number }) =>
      tiempoService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tiempos'] });
      queryClient.invalidateQueries({ queryKey: ['tiempos-estadisticas'] });
    },
  });

  const handleSaveStopwatch = () => {
    if (!deportistaId) {
      setErrorMsg('Seleccioná un deportista antes de guardar');
      return;
    }
    setErrorMsg('');

    createMutation.mutate({
      Deportista: Number(deportistaId),
      estilo,
      tiempo_segundos: pendingTime!,
    }, {
      onSuccess: () => {
        setPendingTime(null);
        setShowSuccess(true);
        addToast('Tiempo registrado exitosamente', 'success');
        setTimeout(() => setShowSuccess(false), 3000);
      },
      onError: (error: unknown) => {
        const apiError = error as ApiError;
        const msg = apiError?.response?.data?.tiempo_segundos?.[0]
          || apiError?.response?.data?.detail
          || 'Error al registrar el tiempo';
        setErrorMsg(msg);
        addToast(msg, 'error');
      },
    });
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const tiempoInput = (e.target as HTMLFormElement).elements.namedItem('tiempo-input') as HTMLInputElement;
    const tiempoValor = tiempoInput?.value;

    if (!deportistaId) {
      setErrorMsg('Seleccioná un deportista');
      return;
    }
    if (!tiempoValor || parseFloat(tiempoValor) <= 0) {
      setErrorMsg('Ingresá un tiempo válido mayor a 0');
      return;
    }

    createMutation.mutate({
      Deportista: Number(deportistaId),
      estilo,
      tiempo_segundos: parseFloat(tiempoValor),
    }, {
      onSuccess: () => {
        setShowSuccess(true);
        addToast('Tiempo registrado exitosamente', 'success');
        setTimeout(() => setShowSuccess(false), 3000);
      },
      onError: (error: unknown) => {
        const apiError = error as ApiError;
        const msg = apiError?.response?.data?.tiempo_segundos?.[0]
          || apiError?.response?.data?.detail
          || 'Error al registrar el tiempo';
        setErrorMsg(msg);
        addToast(msg, 'error');
      },
    });
  };

  const formatTiempo = (segundos: number | null) => {
    if (!segundos) return '—';
    const m = Math.floor(segundos / 60);
    const s = (segundos % 60).toFixed(2).padStart(5, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <h1 className="text-2xl font-bold text-slate-800">Registrar Tiempos</h1>

      {/* Tabs */}
      <div className="flex bg-slate-100 rounded-lg p-1">
        <button
          onClick={() => setActiveTab('cronometro')}
          className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'cronometro'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          ⏱ Cronómetro
        </button>
        <button
          onClick={() => setActiveTab('manual')}
          className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'manual'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          ✏️ Manual
        </button>
        <button
          onClick={() => setActiveTab('estadisticas')}
          className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'estadisticas'
              ? 'bg-white text-blue-600 shadow-sm'
              : 'text-slate-600 hover:text-slate-800'
          }`}
        >
          📊 Estadísticas
        </button>
      </div>

      {/* Mensajes */}
      {showSuccess && (
        <div className="p-3 bg-green-100 text-green-700 rounded flex items-center gap-2">
          <span className="text-xl">✓</span>
          <span className="font-medium">¡Tiempo registrado exitosamente!</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 bg-red-100 text-red-700 rounded">
          <span className="font-medium">{errorMsg}</span>
        </div>
      )}

      {/* Selector común */}
      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Deportista</label>
          <select
            value={deportistaId}
            onChange={(e) => setDeportistaId(Number(e.target.value))}
            className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value={0}>Seleccionar...</option>
            {deportistas?.map((d: Deportista) => (
              <option key={d.id} value={d.id}>
                {d.nombre} {d.apellido}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Estilo</label>
          <select
            value={estilo}
            onChange={(e) => setEstilo(e.target.value)}
            className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {estilos.map((e) => (
              <option key={e} value={e}>
                {e === 'libre' ? 'Crol (Libre)' : e.charAt(0).toUpperCase() + e.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Contenido según pestaña */}
      {activeTab === 'cronometro' ? (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-6">
          {pendingTime !== null ? (
            <>
              <div className="text-center">
                <p className="text-sm text-slate-500 mb-2">Tiempo capturado:</p>
                <p className="font-mono text-4xl font-bold text-blue-600">
                  {Math.floor(pendingTime / 60).toString().padStart(2, '0')}:
                  {(pendingTime % 60).toFixed(2).padStart(5, '0')}
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setPendingTime(null)}
                  className="flex-1 py-2.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors font-medium"
                >
                  Descartar
                </button>
                <button
                  onClick={handleSaveStopwatch}
                  disabled={createMutation.isPending || !deportistaId}
                  className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium"
                >
                  {createMutation.isPending ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </>
          ) : (
            <>
              <StopwatchDisplay time={stopwatch.formatted} status={stopwatch.status} />
              <StopwatchControls
                status={stopwatch.status}
                onStart={stopwatch.start}
                onPause={stopwatch.pause}
                onStop={() => {
                  const seconds = stopwatch.stop();
                  if (seconds > 0) {
                    setPendingTime(seconds);
                  }
                }}
                onReset={stopwatch.reset}
              />
            </>
          )}
        </div>
      ) : activeTab === 'manual' ? (
        <ManualForm
          deportistaId={deportistaId}
          isPending={createMutation.isPending}
          onSubmit={handleManualSubmit}
        />
      ) : (
        <EstadisticasForm
          estadisticas={estadisticas}
          fechaDesde={fechaDesdeStats}
          fechaHasta={fechaHastaStats}
          onFechaDesdeChange={setFechaDesdeStats}
          onFechaHastaChange={setFechaHastaStats}
          formatTiempo={formatTiempo}
        />
      )}
    </div>
  );
}

function ManualForm({
  deportistaId,
  isPending,
  onSubmit,
}: {
  deportistaId: number;
  isPending: boolean;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const [tiempo, setTiempo] = useState('');

  const handleInputChange = (value: string) => {
    if (value === '' || value === '.') {
      setTiempo(value);
      return;
    }
    const regex = /^\d*\.?\d{0,2}$/;
    if (regex.test(value)) {
      setTiempo(value);
    }
  };

  const handleBlur = () => {
    if (tiempo && parseFloat(tiempo) > 0) {
      setTiempo(parseFloat(tiempo).toFixed(2));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deportistaId || !tiempo || parseFloat(tiempo) <= 0) {
      onSubmit(e);
      return;
    }
    onSubmit(e);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Tiempo (segundos)
        </label>
        <input
          type="text"
          inputMode="decimal"
          name="tiempo-input"
          value={tiempo}
          onChange={(e) => handleInputChange(e.target.value)}
          onBlur={handleBlur}
          onFocus={() => { if (tiempo === '0.00') setTiempo(''); }}
          className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ej: 45.50"
        />
        {tiempo && parseFloat(tiempo) <= 0 && (
          <p className="text-red-500 text-sm mt-1">El tiempo debe ser mayor a 0</p>
        )}
      </div>

      <button
        type="submit"
        disabled={isPending || !deportistaId || !tiempo || parseFloat(tiempo) <= 0}
        className="w-full py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium"
      >
        {isPending ? 'Guardando...' : 'Guardar Tiempo'}
      </button>
    </form>
  );
}

function EstadisticasForm({
  estadisticas,
  fechaDesde,
  fechaHasta,
  onFechaDesdeChange,
  onFechaHastaChange,
  formatTiempo,
}: {
  estadisticas: Record<string, {
    mejor_tiempo: number | null;
    peor_tiempo: number | null;
    promedio: number | null;
    total_registros: number;
    ultimo_tiempo: number | null;
    fecha_mejor_tiempo: string | null;
    ultima_fecha: string | null;
  }> | null | undefined;
  fechaDesde: string;
  fechaHasta: string;
  onFechaDesdeChange: (value: string) => void;
  onFechaHastaChange: (value: string) => void;
  formatTiempo: (segundos: number | null) => string;
}) {
  const hoy = new Date().toISOString().split('T')[0];

  const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;
  const estiloLabels = { libre: 'Crol (Libre)', espalda: 'Espalda', mariposa: 'Mariposa', pecho: 'Pecho' };

  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Desde</label>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => onFechaDesdeChange(e.target.value)}
            min="2020-01-01"
            max={hoy}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Hasta</label>
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => onFechaHastaChange(e.target.value)}
            min="2020-01-01"
            max={hoy}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {!estadisticas ? (
        <div className="text-center py-8 text-slate-500">Seleccioná un deportista para ver estadísticas</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left">
                <th className="p-3 font-medium text-slate-600">Estilo</th>
                <th className="p-3 font-medium text-slate-600 text-right">Mejor</th>
                <th className="p-3 font-medium text-slate-600 text-right">Peor</th>
                <th className="p-3 font-medium text-slate-600 text-right">Promedio</th>
                <th className="p-3 font-medium text-slate-600 text-center">Registros</th>
                <th className="p-3 font-medium text-slate-600 text-right">Último</th>
                <th className="p-3 font-medium text-slate-600">Fecha mejor</th>
              </tr>
            </thead>
            <tbody>
              {estilos.map((estilo) => {
                const stats = estadisticas?.[estilo];
                if (!stats || stats.total_registros === 0) {
                  return (
                    <tr key={estilo} className="border-t border-slate-100">
                      <td className="p-3 font-medium text-slate-700">{estiloLabels[estilo]}</td>
                      <td className="p-3 text-slate-400 text-right" colSpan={6}>Sin registros</td>
                    </tr>
                  );
                }
                return (
                  <tr key={estilo} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="p-3 font-medium text-slate-700">{estiloLabels[estilo]}</td>
                    <td className="p-3 font-bold text-green-600 text-right font-mono">{formatTiempo(stats.mejor_tiempo)}</td>
                    <td className="p-3 text-red-600 text-right font-mono">{formatTiempo(stats.peor_tiempo)}</td>
                    <td className="p-3 text-slate-600 text-right font-mono">{formatTiempo(stats.promedio)}</td>
                    <td className="p-3 text-center text-slate-600">{stats.total_registros}</td>
                    <td className="p-3 text-right font-mono text-blue-600">{formatTiempo(stats.ultimo_tiempo)}</td>
                    <td className="p-3 text-xs text-slate-500">{stats.fecha_mejor_tiempo ? new Date(stats.fecha_mejor_tiempo).toLocaleDateString() : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}