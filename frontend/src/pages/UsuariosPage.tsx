import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usuarioService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../hooks/useAuth';
import { Icon } from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton } from '../components/ui/Skeleton';
import type { Usuario } from '../types';

interface FormData {
  email: string;
  first_name: string;
  last_name: string;
  rol: 'admin' | 'profesor';
  password: string;
  fecha_ingreso: string;
}

interface UsuarioPayload {
  email: string;
  first_name?: string;
  last_name?: string;
  rol: 'admin' | 'profesor';
  password?: string;
  fecha_ingreso?: string;
}

const initialFormData: FormData = {
  email: '', first_name: '', last_name: '',
  rol: 'profesor', password: '', fecha_ingreso: '',
};

export function UsuariosPage() {
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ show: boolean; id: number; nombre: string }>({
    show: false, id: 0, nombre: '',
  });
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.rol === 'admin';

  const { data: usuarios, isLoading } = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => usuarioService.getAll().then((r) => r.data as Usuario[]),
  });

  const createMutation = useMutation({
    mutationFn: (data: FormData) => {
      const payload: UsuarioPayload = {
        email: data.email,
        rol: data.rol,
      };
      if (data.first_name) payload.first_name = data.first_name;
      if (data.last_name) payload.last_name = data.last_name;
      if (data.password) payload.password = data.password;
      if (data.fecha_ingreso) payload.fecha_ingreso = data.fecha_ingreso;
      return usuarioService.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      closeModal();
      addToast('Usuario creado correctamente', 'success');
    },
    onError: () => addToast('Error al crear usuario', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Usuario> }) =>
      usuarioService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      closeModal();
      addToast('Usuario actualizado correctamente', 'success');
    },
    onError: () => addToast('Error al actualizar usuario', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: usuarioService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      setDeleteModal({ show: false, id: 0, nombre: '' });
      addToast('Usuario eliminado correctamente', 'success');
    },
    onError: () => addToast('Error al eliminar usuario', 'error'),
  });

  const closeModal = () => {
    setShowModal(false);
    setEditingUser(null);
    setFormData(initialFormData);
  };

  const openEdit = (user: Usuario) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      rol: user.rol,
      password: '',
      fecha_ingreso: user.fecha_ingreso || '',
    });
    setShowModal(true);
  };

  const buildPayload = () => {
    const payload: Record<string, unknown> = {};
    if (formData.email) payload.email = formData.email;
    if (formData.first_name) payload.first_name = formData.first_name;
    if (formData.last_name) payload.last_name = formData.last_name;
    payload.rol = formData.rol;
    if (formData.password) payload.password = formData.password;
    if (formData.fecha_ingreso) {
      payload.fecha_ingreso = formData.fecha_ingreso;
    } else {
      payload.fecha_ingreso = null;
    }
    return payload;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      updateMutation.mutate({ id: editingUser.id, data: buildPayload() });
    } else {
      createMutation.mutate(formData);
    }
  };

  const filteredUsuarios = usuarios?.filter(
    (u) =>
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.first_name?.toLowerCase() ?? '').includes(search.toLowerCase()) ||
      (u.last_name?.toLowerCase() ?? '').includes(search.toLowerCase())
  );

  if (isLoading) return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="h-8 w-24 bg-slate-200 rounded animate-pulse" />
        <div className="h-10 w-36 bg-slate-200 rounded animate-pulse" />
      </div>
      <TableSkeleton rows={5} cols={4} />
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Usuarios</h1>
        {isAdmin && (
          <button
            onClick={() => { setEditingUser(null); setFormData(initialFormData); setShowModal(true); }}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors shrink-0"
          >
            <Icon name="add-user" className="w-4 h-4" />
            Nuevo Usuario
          </button>
        )}
      </div>

      <div className="relative">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar por nombre o email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left min-w-[550px] hidden sm:table">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
              <th className="p-3 text-sm font-medium text-slate-600">Email</th>
              <th className="p-3 text-sm font-medium text-slate-600">Rol</th>
              <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsuarios?.map((u) => (
              <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="p-3">
                  <div className="font-medium text-slate-800">{u.first_name || 'N/A'} {u.last_name || ''}</div>
                </td>
                <td className="p-3 text-slate-600">{u.email}</td>
                <td className="p-3">
                  <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-sm font-medium ${u.rol === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                    <Icon name={u.rol === 'admin' ? 'settings' : 'users'} className="w-3.5 h-3.5" />
                    {u.rol === 'admin' ? 'Admin' : 'Profesor'}
                  </span>
                </td>
                <td className="p-3">
                  {isAdmin ? (
                    <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
                      <button onClick={() => openEdit(u)} className="flex items-center gap-1 text-blue-600 text-sm hover:underline text-left">
                        <Icon name="edit" className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      <button
                        onClick={() => setDeleteModal({
                          show: true, id: u.id,
                          nombre: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email,
                        })}
                        className="flex items-center gap-1 text-red-600 text-sm hover:underline text-left"
                        disabled={u.id === currentUser?.id}
                        title={u.id === currentUser?.id ? 'No puedes eliminarte a ti mismo' : ''}
                      >
                        <Icon name="delete" className="w-3.5 h-3.5" />
                        {u.id === currentUser?.id ? 'Eres tú' : 'Eliminar'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-sm text-slate-400">Solo lectura</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="sm:hidden divide-y divide-slate-100">
          {filteredUsuarios?.map((u) => (
            <div key={u.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-medium text-slate-800">{u.first_name || 'N/A'} {u.last_name || ''}</div>
                  <div className="text-xs text-slate-500">{u.email}</div>
                </div>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${u.rol === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                  <Icon name={u.rol === 'admin' ? 'settings' : 'users'} className="w-3 h-3" />
                  {u.rol === 'admin' ? 'Admin' : 'Profesor'}
                </span>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button onClick={() => openEdit(u)} className="flex items-center gap-1 text-blue-600 text-sm hover:underline">
                    <Icon name="edit" className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  <button
                    onClick={() => setDeleteModal({
                      show: true, id: u.id,
                      nombre: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email,
                    })}
                    className="flex items-center gap-1 text-red-600 text-sm hover:underline"
                    disabled={u.id === currentUser?.id}
                  >
                    <Icon name="delete" className="w-3.5 h-3.5" />
                    {u.id === currentUser?.id ? 'Eres tú' : 'Eliminar'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {(!filteredUsuarios || filteredUsuarios.length === 0) && (
          <div className="p-8 text-center text-slate-500">No hay usuarios</div>
        )}
      </div>

      <Modal
        show={showModal}
        onClose={closeModal}
        title={editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Nombre</label>
            <input
              type="text"
              value={formData.first_name}
              onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Apellido</label>
            <input
              type="text"
              value={formData.last_name}
              onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Rol</label>
            <select
              value={formData.rol}
              onChange={(e) => setFormData({ ...formData, rol: e.target.value as 'admin' | 'profesor' })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="profesor">Profesor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Fecha de Ingreso <span className="text-slate-400">(opcional)</span>
            </label>
            <input
              type="date"
              value={formData.fecha_ingreso}
              onChange={(e) => setFormData({ ...formData, fecha_ingreso: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Contraseña {editingUser && <span className="text-slate-400">(dejar vacío para mantener)</span>}
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required={!editingUser}
              minLength={editingUser ? 0 : 8}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {createMutation.isPending || updateMutation.isPending ? 'Guardando...' : (editingUser ? 'Actualizar' : 'Crear')}
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="flex-1 bg-slate-200 text-slate-700 py-2 rounded-lg hover:bg-slate-300 transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        show={deleteModal.show}
        onClose={() => setDeleteModal({ show: false, id: 0, nombre: '' })}
        title="Eliminar Usuario"
      >
        <p className="text-slate-600 mb-4">
          ¿Estás seguro que quieres eliminar a <strong>{deleteModal.nombre}</strong>?
        </p>
        <p className="text-sm text-slate-500 mb-4 flex items-start gap-1">
          <Icon name="warning" className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
          Esta acción no se puede deshacer.
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => setDeleteModal({ show: false, id: 0, nombre: '' })}
            className="flex-1 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={() => deleteMutation.mutate(deleteModal.id)}
            disabled={deleteMutation.isPending}
            className="flex-1 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            {deleteMutation.isPending ? 'Eliminando...' : 'Sí, eliminar'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
