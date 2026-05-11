import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { deportivoService } from '../services/api';
import { useAuth } from '../hooks/useAuth';

const categorias = ['6', '7', '8', '9', '10', '11', '12', '13-14', '15-17', '18-24', '25+', 'novato'];

export function DeportistasPage() {
  const [categoria, setCategoria] = useState<string>('');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';

  const { data: deportistas, isLoading } = useQuery({
    queryKey: ['deportistas', categoria],
    queryFn: () => {
      const params: { categoria?: string; es_novato?: boolean } = {};
      if (categoria === 'novato') params.es_novato = true;
      else if (categoria) params.categoria = categoria;
      return deportivoService.getAll(params).then((r) => r.data);
    },
  });

  const setNovatoMutation = useMutation({
    mutationFn: ({ id, action }: { id: number; action: 'asignar' | 'quitar' }) =>
      deportivoService.setNovato(id, action),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['deportistas'] }),
  });

  const filterDeportistas = deportistas?.filter(
    (d: any) =>
      d.nombre.toLowerCase().includes(search.toLowerCase()) ||
      d.apellido.toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) return <div className="p-4">Cargando...</div>;

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-600 text-white p-4 flex justify-between items-center">
        <Link to="/" className="text-xl font-bold">← AquaTrack</Link>
        {isAdmin && (
          <Link to="/deportistas/nuevo" className="bg-white text-blue-600 px-3 py-1 rounded text-sm">
            + Nuevo
          </Link>
        )}
      </header>

      <main className="p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 p-2 border rounded"
          />
          <select
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            className="p-2 border rounded"
          >
            <option value="">Todas las categorías</option>
            {categorias.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'novato' ? 'Novatos' : `Categoría ${cat}`}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
                <th className="p-3 text-sm font-medium text-slate-600">Categoría</th>
                <th className="p-3 text-sm font-medium text-slate-600">Novato</th>
                <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filterDeportistas?.map((d: any) => (
                <tr key={d.id} className="border-t">
                  <td className="p-3">
                    <div className="font-medium">{d.nombre} {d.apellido}</div>
                    <div className="text-xs text-slate-500">
                      Inicio: {new Date(d.fecha_inicio_entrenamiento).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-1 bg-slate-100 rounded text-sm">{d.categoria}</span>
                  </td>
                  <td className="p-3">
                    {d.es_novato ? (
                      <span className="text-green-600 text-sm">✓ Novato</span>
                    ) : (
                      <button
                        onClick={() => setNovatoMutation.mutate({ id: d.id, action: 'asignar' })}
                        className="text-blue-600 text-sm hover:underline"
                      >
                        Hacer novato
                      </button>
                    )}
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => navigate(`/deportistas/${d.id}`)}
                      className="text-blue-600 text-sm hover:underline"
                    >
                      Ver más
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filterDeportistas?.length === 0 && (
            <div className="p-8 text-center text-slate-500">
              No hay deportistas registrados
            </div>
          )}
        </div>
      </main>
    </div>
  );
}