import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { configPagoService } from '../services/api';

export function ConfigPage() {
  const [monto, setMonto] = useState('');
  const queryClient = useQueryClient();

  const { data: config } = useQuery({
    queryKey: ['config-pago'],
    queryFn: () => configPagoService.get().then((r) => r.data),
  });

  const updateMutation = useMutation({
    mutationFn: (monto: number) => configPagoService.update({ monto_mensual: monto }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['config-pago'] }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (monto) updateMutation.mutate(parseFloat(monto));
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-600 text-white p-4">
        <Link to="/" className="text-xl font-bold">← AquaTrack</Link>
      </header>

      <main className="p-4 max-w-md mx-auto">
        <h1 className="text-xl font-bold text-slate-800 mb-4">Configuración</h1>
        
        <form onSubmit={handleSubmit} className="space-y-4 bg-white p-4 rounded-lg shadow">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Monto Mensual (Novatos)
            </label>
            <input
              type="number"
              step="0.01"
              value={monto || config?.monto_mensual || ''}
              onChange={(e) => setMonto(e.target.value)}
              className="w-full p-2 border rounded"
              placeholder="Ej: 500.00"
            />
            <p className="text-xs text-slate-500 mt-1">
              Actualmente: ${config?.monto_mensual || 0}
            </p>
          </div>
          
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="w-full py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {updateMutation.isPending ? 'Guardando...' : 'Guardar'}
          </button>
        </form>
      </main>
    </div>
  );
}