import type { Tiempo } from '../types';

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;

const estiloLabels: Record<string, string> = {
  libre: 'Crol',
  espalda: 'Espalda',
  mariposa: 'Mariposa',
  pecho: 'Pecho',
};

interface TiempoEstadisticasProps {
  tiempos: Tiempo[];
}

export function TiempoEstadisticas({ tiempos }: TiempoEstadisticasProps) {
  const stats = estilos.map((estilo) => {
    const subset = tiempos.filter((t) => t.estilo === estilo).sort((a, b) => a.fecha_registro.localeCompare(b.fecha_registro));
    if (subset.length === 0) {
      return { estilo, mejor: null, promedio: null, ultimo: null, total: 0, mejora: null };
    }

    const tiemposArr = subset.map((t) => t.tiempo_segundos);
    const mejor = Math.min(...tiemposArr);
    const promedio = tiemposArr.reduce((a, b) => a + b, 0) / tiemposArr.length;
    const ultimo = subset[subset.length - 1].tiempo_segundos;
    const total = subset.length;

    let mejora: number | null = null;
    if (total >= 2) {
      const penultimo = subset[subset.length - 2].tiempo_segundos;
      mejora = penultimo - ultimo;
    }

    return { estilo, mejor, promedio, ultimo, total, mejora };
  });

  const hasData = stats.some((s) => s.total > 0);
  if (!hasData) return null;

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
      <h2 className="font-semibold text-slate-800 mb-3">Estadísticas por Estilo</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.filter((s) => s.total > 0).map((s) => (
          <div key={s.estilo} className="p-3 bg-slate-50 rounded-lg space-y-2">
            <div className="text-sm font-medium text-slate-600 capitalize">
              {estiloLabels[s.estilo]}
            </div>

            <div>
              <div className="text-xs text-slate-500">Mejor</div>
              <div className="text-lg font-bold text-green-600 font-mono">
                {s.mejor?.toFixed(2)}s
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500">Promedio</div>
              <div className="text-base font-semibold text-blue-600 font-mono">
                {s.promedio?.toFixed(2)}s
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-500">Último</div>
              <div className="flex items-center gap-1">
                <span className="text-base font-semibold text-slate-800 font-mono">
                  {s.ultimo?.toFixed(2)}s
                </span>
                {s.mejora !== null && (
                  <span className={`text-xs font-medium ${s.mejora > 0 ? 'text-green-600' : s.mejora < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                    {s.mejora > 0 ? '↓' : s.mejora < 0 ? '↑' : '='}
                    {Math.abs(s.mejora).toFixed(2)}s
                  </span>
                )}
              </div>
            </div>

            <div className="text-xs text-slate-400">
              {s.total} registro{s.total !== 1 ? 's' : ''}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
