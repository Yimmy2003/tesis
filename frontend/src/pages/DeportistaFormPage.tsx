import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { deportivoService } from '../services/api';

export function DeportistaFormPage() {
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const navigate = useNavigate();

  const createMutation = useMutation({
    mutationFn: (data: { nombre: string; apellido: string; fecha_nacimiento: string }) =>
      deportivoService.create(data),
    onSuccess: () => navigate('/deportistas'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ nombre, apellido, fecha_nacimiento: fechaNacimiento });
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-blue-600 text-white p-4">
        <Link to="/deportistas" className="text-xl font-bold">← AquaTrack</Link>
      </header>

      <main className="p-4 max-w-md mx-auto">
        <h1 className="text-xl font-bold text-slate-800 mb-4">Nuevo Deportista</h1>
        
        <form onSubmit={handleSubmit} className="space-y-4 bg-white p-4 rounded-lg shadow">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full p-2 border rounded"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Apellido</label>
            <input
              type="text"
              value={apellido}
              onChange={(e) => setApellido(e.target.value)}
              className="w-full p-2 border rounded"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Fecha de Nacimiento</label>
            <input
              type="date"
              value={fechaNacimiento}
              onChange={(e) => setFechaNacimiento(e.target.value)}
              className="w-full p-2 border rounded"
              required
            />
          </div>
          
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Guardando...' : 'Guardar'}
          </button>
        </form>
      </main>
    </div>
  );
}