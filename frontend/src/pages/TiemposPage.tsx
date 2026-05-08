import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { deportivoService, tiempoService } from '../services/api';

const estilos = ['libre', 'espalda', 'mariposa', 'pecho'] as const;

export function TiemposPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const inicialDeportista = searchParams.get('deportista');
  
  const [deportistaId, setDeportistaId] = useState(inicialDeportista ? Number(inicialDeportista) : 0);
  const [estilo, setEstilo] = useState<string>('libre');
  const [tiempo, setTiempo] = useState('');

  const { data: deportisas } = useQuery({
    queryKey: ['deportistas'],
    queryFn: () => deportivoService.getAll().then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (data: { Deportista: number; estilo: string; tiempo_segundos: number }) =>
      tiempoService.create(data),
    onSuccess: () => navigate(-1),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deportistaId || !tiempo) return;
    createMutation.mutate({
      Deportista: Number(deportistaId),
      estilo,
      tiempo_segundos: parseFloat(tiempo),
    });
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-600 text-white p-4">
        <Link to="/" className="text-xl font-bold">← AquaTrack</Link>
      </header>

      <main className="p-4 max-w-md mx-auto">
        <h1 className="text-xl font-bold text-slate-800 mb-4">Registrar Tiempo</h1>
        
        <form onSubmit={handleSubmit} className="space-y-4 bg-white p-4 rounded-lg shadow">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Deportista</label>
            <select
              value={deportistaId}
              onChange={(e) => setDeportistaId(Number(e.target.value))}
              className="w-full p-2 border rounded"
              required
            >
              <option value={0}>Seleccionar...</option>
              {deportisas?.map((d) => (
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
              className="w-full p-2 border rounded"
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
              type="number"
              step="0.01"
              value={tiempo}
              onChange={(e) => setTiempo(e.target.value)}
              className="w-full p-2 border rounded"
              placeholder="Ej: 45.50"
              required
            />
          </div>
          
          <button
            type="submit"
            disabled={createMutation.isPending || !deportistaId}
            className="w-full py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Guardando...' : 'Guardar Tiempo'}
          </button>
        </form>
      </main>
    </div>
  );
}