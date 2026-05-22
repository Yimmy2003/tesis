import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { deportivoService, tiempoService } from '../services/api';
import { useToast } from '../hooks/useToast';

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;

export function TiemposPage() {
  const [searchParams] = useSearchParams();
  const inicialDeportista = searchParams.get('deportista');

  const [deportistaId, setDeportistaId] = useState(inicialDeportista ? Number(inicialDeportista) : 0);
  const [estilo, setEstilo] = useState<string>('libre');
  const [tiempo, setTiempo] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const { addToast } = useToast();

  const { data: response } = useQuery({
    queryKey: ['deportistas'],
    queryFn: () => deportivoService.getAll().then((r) => r.data),
  });

  const deportisas = (response as any)?.results || (response as any) || [];

  const createMutation = useMutation({
    mutationFn: (data: { Deportista: number; estilo: string; tiempo_segundos: number }) =>
      tiempoService.create(data),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deportistaId || !tiempo) return;
    createMutation.mutate({
      Deportista: Number(deportistaId),
      estilo,
      tiempo_segundos: parseFloat(tiempo),
    }, {
      onSuccess: () => {
        setShowSuccess(true);
        setTiempo('');
        addToast('Tiempo registrado exitosamente', 'success');
        setTimeout(() => setShowSuccess(false), 3000);
      },
    });
  };

  const handleInputChange = (value: string) => {
    const regex = /^\d*\.?\d{0,2}$/;
    if (regex.test(value) || value === '') {
      setTiempo(value);
    }
  };

  const handleBlur = () => {
    if (tiempo && parseFloat(tiempo) > 0) {
      const formatted = parseFloat(tiempo).toFixed(2);
      setTiempo(formatted);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="text-2xl font-bold text-slate-800">Registrar Tiempo</h1>

      <form onSubmit={handleSubmit} className="space-y-4 bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        {showSuccess && (
          <div className="p-3 bg-green-100 text-green-700 rounded flex items-center gap-2">
            <span className="text-xl">✓</span>
            <span className="font-medium">¡Tiempo registrado exitosamente!</span>
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Deportista</label>
          <select
            value={deportistaId}
            onChange={(e) => setDeportistaId(Number(e.target.value))}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          >
            <option value={0}>Seleccionar...</option>
            {deportisas?.map((d: any) => (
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
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {estilos.map((e) => (
              <option key={e} value={e}>
                {e === 'libre' ? 'Crol (Libre)' : e.charAt(0).toUpperCase() + e.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Tiempo (segundos)
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={tiempo}
            onChange={(e) => handleInputChange(e.target.value)}
            onBlur={handleBlur}
            onFocus={() => {
              if (tiempo === '0.00') setTiempo('');
            }}
            className="w-full p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Ej: 45.50"
            required
          />
          {tiempo && parseFloat(tiempo) <= 0 && (
            <p className="text-red-500 text-sm mt-1">El tiempo debe ser mayor a 0</p>
          )}
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending || !deportistaId || !tiempo || parseFloat(tiempo) <= 0}
          className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {createMutation.isPending ? 'Guardando...' : 'Guardar Tiempo'}
        </button>
      </form>
    </div>
  );
}
