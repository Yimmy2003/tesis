import { useState } from 'react';
import type { Tiempo } from '../types';

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;

const estiloLabels: Record<string, string> = {
  libre: 'Crol',
  espalda: 'Espalda',
  mariposa: 'Mariposa',
  pecho: 'Pecho',
};

const estiloBadgeColors: Record<string, string> = {
  libre: 'bg-blue-100 text-blue-700',
  espalda: 'bg-green-100 text-green-700',
  mariposa: 'bg-orange-100 text-orange-700',
  pecho: 'bg-red-100 text-red-700',
};

interface TiempoHistorialListaProps {
  tiempos: Tiempo[];
}

export function TiempoHistorialLista({ tiempos }: TiempoHistorialListaProps) {
  const [filtroEstilo, setFiltroEstilo] = useState<string | null>(null);

  const tiemposOrdenados = [...tiempos].sort((a, b) => b.fecha_registro.localeCompare(a.fecha_registro));

  const filtrados = filtroEstilo
    ? tiemposOrdenados.filter((t) => t.estilo === filtroEstilo)
    : tiemposOrdenados;

  const prevByEstilo = new Map<string, number>();
  for (const t of tiemposOrdenados) {
    const current = prevByEstilo.get(t.estilo);
    if (current === undefined) {
      prevByEstilo.set(t.estilo, t.tiempo_segundos);
    }
  }

  const prevMap = new Map<number, { prev: number; estilo: string }>();
  const seenByEstilo = new Map<string, number>();
  for (const t of tiemposOrdenados) {
    const prev = seenByEstilo.get(t.estilo);
    if (prev !== undefined) {
      prevMap.set(t.id, { prev, estilo: t.estilo });
    }
    seenByEstilo.set(t.estilo, t.tiempo_segundos);
  }

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold text-slate-800">Detalle de Registros</h2>
        <span className="text-sm text-slate-500">{filtrados.length} registro{filtrados.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Filtros por estilo */}
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={() => setFiltroEstilo(null)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            filtroEstilo === null
              ? 'bg-slate-800 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Todos
        </button>
        {estilos.map((estilo) => (
          <button
            key={estilo}
            onClick={() => setFiltroEstilo(estilo === filtroEstilo ? null : estilo)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filtroEstilo === estilo
                ? 'bg-slate-800 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {estiloLabels[estilo]}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtrados.length === 0 ? (
        <div className="text-center py-8 text-slate-400">
          <p>No hay registros{filtroEstilo ? ` para ${estiloLabels[filtroEstilo]}` : ''}</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {filtrados.map((t) => {
            const diff = prevMap.get(t.id);
            let mejora: number | null = null;
            if (diff && diff.estilo === t.estilo) {
              mejora = diff.prev - t.tiempo_segundos;
            }

            return (
              <div
                key={t.id}
                className="flex items-center justify-between text-sm p-2.5 bg-slate-50 rounded-lg gap-2"
              >
                <span className={`px-2 py-0.5 rounded text-xs font-medium shrink-0 ${estiloBadgeColors[t.estilo]}`}>
                  {estiloLabels[t.estilo]}
                </span>

                {t.distancia && (
                  <span className="text-xs text-slate-400 shrink-0">{t.distancia}m</span>
                )}

                <span className="font-mono font-semibold text-slate-800 shrink-0">
                  {t.tiempo_segundos.toFixed(2)}s
                </span>

                {mejora !== null && (
                  <span className={`text-xs font-medium shrink-0 ${mejora > 0 ? 'text-green-600' : mejora < 0 ? 'text-red-600' : 'text-slate-400'}`}>
                    {mejora > 0 ? '↓' : mejora < 0 ? '↑' : '='}
                    {Math.abs(mejora).toFixed(2)}
                  </span>
                )}

                <span className="text-xs text-slate-400 shrink-0">
                  {new Date(t.fecha_registro).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' })}
                </span>

                {t.nombre_usuario && (
                  <span className="text-xs text-slate-300 shrink-0 hidden sm:inline truncate max-w-20">
                    {t.nombre_usuario}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
