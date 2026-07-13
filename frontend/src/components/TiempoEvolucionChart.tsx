import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import type { Tiempo } from '../types';

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;

const estiloColors: Record<string, string> = {
  libre: '#2563eb',
  espalda: '#16a34a',
  mariposa: '#ea580c',
  pecho: '#dc2626',
};

const estiloLabels: Record<string, string> = {
  libre: 'Crol',
  espalda: 'Espalda',
  mariposa: 'Mariposa',
  pecho: 'Pecho',
};

interface TiempoEvolucionChartProps {
  tiempos: Tiempo[];
}

export function TiempoEvolucionChart({ tiempos }: TiempoEvolucionChartProps) {
  const hasData = tiempos.length > 0;
  if (!hasData) return null;

  const dataMap = new Map<string, { fecha: string; tiempo: number; fechaFull: string }[]>();

  for (const estilo of estilos) {
    const subset = tiempos
      .filter((t) => t.estilo === estilo)
      .sort((a, b) => a.fecha_registro.localeCompare(b.fecha_registro))
      .map((t) => ({
        fecha: new Date(t.fecha_registro).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }),
        tiempo: t.tiempo_segundos,
        fechaFull: t.fecha_registro,
      }));
    if (subset.length > 0) {
      dataMap.set(estilo, subset);
    }
  }

  const allDates = Array.from(new Set(
    Array.from(dataMap.values()).flat().map((d) => d.fecha)
  ));

  const chartData = allDates.map((fecha) => {
    const point: Record<string, string | number> = { fecha };
    for (const estilo of estilos) {
      const entry = dataMap.get(estilo)?.find((d) => d.fecha === fecha);
      point[estilo] = entry?.tiempo ?? null as unknown as number;
    }
    return point;
  });

  const activeEstilos = estilos.filter((e) => dataMap.has(e));

  return (
    <div className="bg-white p-4 rounded-lg shadow-sm border border-slate-200">
      <h2 className="font-semibold text-slate-800 mb-3">Evolución de Tiempos</h2>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="fecha"
              tick={{ fontSize: 11, fill: '#64748b' }}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              label={{ value: 'segundos', angle: -90, position: 'insideLeft', style: { fontSize: 11, fill: '#94a3b8' } }}
            />
            <Tooltip
              contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px' }}
              formatter={(value: unknown, name: unknown) => [`${Number(value ?? 0).toFixed(2)}s`, estiloLabels[String(name)] || String(name)]}
            />
            <Legend
              formatter={(value: string) => estiloLabels[value] || value}
              iconType="circle"
              iconSize={8}
            />
            {activeEstilos.map((estilo) => (
              <Line
                key={estilo}
                type="monotone"
                dataKey={estilo}
                stroke={estiloColors[estilo]}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2 }}
                activeDot={{ r: 6 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
