import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { usuarioService } from '../services/api';
import { useToast } from '../hooks/useToast';

interface ProfesorPayload {
  email: string;
  first_name: string;
  last_name: string;
  password: string;
  fecha_ingreso: string;
  rol: 'profesor';
}

export function AgregarProfesorPage() {
  const [formData, setFormData] = useState({
    email: '',
    first_name: '',
    last_name: '',
    password: '',
    fecha_ingreso: '',
  });
  const navigate = useNavigate();
  const { addToast } = useToast();

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => {
      const payload: ProfesorPayload = {
        email: data.email,
        first_name: data.first_name,
        last_name: data.last_name,
        password: data.password,
        fecha_ingreso: data.fecha_ingreso,
        rol: 'profesor',
      };
      return usuarioService.create(payload);
    },
    onSuccess: () => {
      addToast('Profesor creado correctamente', 'success');
      navigate('/usuarios');
    },
    onError: () => {
      addToast('Error al crear profesor', 'error');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  return (
    <div className="max-w-md mx-auto space-y-4">
      <h1 className="text-2xl font-bold text-slate-800">Agregar Profesor</h1>

      <form onSubmit={handleSubmit} className="space-y-4 bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
          <input
            type="text"
            value={formData.first_name}
            onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
            className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Apellido</label>
          <input
            type="text"
            value={formData.last_name}
            onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
            className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Fecha de Ingreso</label>
          <input
            type="date"
            value={formData.fecha_ingreso}
            onChange={(e) => setFormData({ ...formData, fecha_ingreso: e.target.value })}
            className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
          <input
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
            minLength={8}
          />
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {createMutation.isPending ? 'Guardando...' : 'Crear Profesor'}
        </button>
      </form>
    </div>
  );
}
