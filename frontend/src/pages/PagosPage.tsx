import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService, configPagoService } from '../services/api';

export function PagosPage() {
  const queryClient = useQueryClient();

  const { data: novatos, isLoading } = useQuery({
    queryKey: ['pagos-novatos'],
    queryFn: () => deportivoService.getPagosNovatos().then((r) => r.data),
  });

  const { data: config } = useQuery({
    queryKey: ['config-pago'],
    queryFn: () => configPagoService.get().then((r) => r.data),
  });

  const registrarPagoMutation = useMutation({
    mutationFn: async (id: number) => {
      const monto = config?.monto_mensual || 0;
      await fetch(`/api/deportistas/${id}/pagar/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monto }),
      });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pagos-novatos'] }),
  });

  if (isLoading) return <div className="p-4">Cargando...</div>;

  const morosos = novatos?.filter((n) => !n.estado_pago).length || 0;
  const pagados = novatos?.filter((n) => n.estado_pago).length || 0;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-600 text-white p-4">
        <Link to="/" className="text-xl font-bold">← AquaTrack</Link>
      </header>

      <main className="p-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-4 rounded-lg shadow text-center">
            <div className="text-2xl font-bold text-green-600">{pagados}</div>
            <div className="text-slate-600 text-sm">Pagados</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow text-center">
            <div className="text-2xl font-bold text-red-600">{morosos}</div>
            <div className="text-slate-600 text-sm">Morosos</div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
                <th className="p-3 text-sm font-medium text-slate-600">Tiempo en Novato</th>
                <th className="p-3 text-sm font-medium text-slate-600">Estado</th>
                <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {novatos?.map((n: any) => (
                <tr key={n.id} className="border-t">
                  <td className="p-3">
                    <div className="font-medium">{n.nombre}</div>
                    <div className="text-xs text-slate-500">
                      Entrada: {n.fecha_entrada_novato ? new Date(n.fecha_entrada_novato).toLocaleDateString() : '—'}
                    </div>
                  </td>
                  <td className="p-3 text-sm">{n.tiempo_en_novato || '—'}</td>
                  <td className="p-3">
                    {n.estado_pago ? (
                      <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-sm">Pagado</span>
                    ) : (
                      <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-sm">Moroso</span>
                    )}
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => registrarPagoMutation.mutate(n.id)}
                      disabled={registrarPagoMutation.isPending || n.estado_pago}
                      className="text-blue-600 text-sm hover:underline disabled:opacity-50"
                    >
                      {n.estado_pago ? '✓Registrado' : 'Registrar Pago'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {novatos?.length === 0 && (
            <div className="p-8 text-center text-slate-500">No hay novatos registrados</div>
          )}
        </div>
      </main>
    </div>
  );
}