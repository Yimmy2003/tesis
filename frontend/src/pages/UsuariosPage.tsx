import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usuarioService } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../hooks/useAuth';
import { Icon } from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton } from '../components/ui/Skeleton';
import type { Usuario } from '../types';

interface UsuarioFormData {
  email: string;
  first_name: string;
  last_name: string;
  rol: 'admin' | 'profesor';
  password: string;
  fecha_ingreso: string;
  sexo: 'HOMBRE' | 'MUJER' | 'OTRO' | '';
  genero: 'MASCULINO' | 'FEMENINO' | 'NO_BINARIO' | 'OTRO' | '';
  fecha_nacimiento: string;
  foto: File | null;
  experiencia: string;
  perfil: string;
  tipo_identificacion: 'CEDULA' | 'PASAPORTE' | '';
  numero_identificacion: string;
}

const initialFormData: UsuarioFormData = {
  email: '', first_name: '', last_name: '',
  rol: 'profesor', password: '', fecha_ingreso: '',
  sexo: '', genero: '', fecha_nacimiento: '',
  foto: null, experiencia: '', perfil: '',
  tipo_identificacion: 'CEDULA', numero_identificacion: '',
};

export function UsuariosPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ show: boolean; id: number; nombre: string }>({
    show: false, id: 0, nombre: '',
  });
  const [formData, setFormData] = useState<UsuarioFormData>(initialFormData);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.rol === 'admin';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchTerm.trim());
  };

  const { data: usuarios, isLoading } = useQuery({
    queryKey: ['usuarios', searchQuery],
    queryFn: () => {
      const params: Record<string, string> = {};
      if (searchQuery) params.buscar = searchQuery;
      return usuarioService.getAll(params).then((r) => r.data as Usuario[]);
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: UsuarioFormData) => {
      const formDataObj = new FormData();
      formDataObj.append('email', data.email);
      formDataObj.append('rol', data.rol);
      if (data.first_name) formDataObj.append('first_name', data.first_name);
      if (data.last_name) formDataObj.append('last_name', data.last_name);
      if (data.password) formDataObj.append('password', data.password);
      if (data.fecha_ingreso) formDataObj.append('fecha_ingreso', data.fecha_ingreso);
      if (data.sexo) formDataObj.append('sexo', data.sexo);
      if (data.genero) formDataObj.append('genero', data.genero);
      if (data.fecha_nacimiento) formDataObj.append('fecha_nacimiento', data.fecha_nacimiento);
      if (data.foto) formDataObj.append('foto', data.foto);
      if (data.experiencia) formDataObj.append('experiencia', data.experiencia);
      if (data.perfil) formDataObj.append('perfil', data.perfil);
      if (data.tipo_identificacion) formDataObj.append('tipo_identificacion', data.tipo_identificacion);
      if (data.numero_identificacion) formDataObj.append('numero_identificacion', data.numero_identificacion);
      return usuarioService.create(formDataObj);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      closeModal();
      addToast('Usuario creado correctamente', 'success');
    },
    onError: () => addToast('Error al crear usuario', 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: FormData }) =>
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

  const desactivarMutation = useMutation({
    mutationFn: (id: number) => usuarioService.desactivar(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      addToast('Usuario desactivado correctamente', 'success');
    },
    onError: () => addToast('Error al desactivar usuario', 'error'),
  });

  const desactivarUsuario = (id: number) => {
    if (window.confirm('¿Seguro que quieres desactivar a este usuario? Se guardará la fecha de baja actual.')) {
      desactivarMutation.mutate(id);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingUser(null);
    setFormData(initialFormData);
    setFotoPreview(null);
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
      sexo: user.sexo || '',
      genero: user.genero || '',
      fecha_nacimiento: user.fecha_nacimiento || '',
      experiencia: user.experiencia || '',
      perfil: user.perfil || '',
      tipo_identificacion: user.tipo_identificacion || 'CEDULA',
      numero_identificacion: user.numero_identificacion || '',
      foto: null,
    });
    if (user.foto) {
      setFotoPreview(user.foto);
    }
    setShowModal(true);
  };

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFormData(prev => ({ ...prev, foto: file }));
    if (file) {
      setFotoPreview(URL.createObjectURL(file));
    } else {
      setFotoPreview(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) {
      const formDataObj = new FormData();
      if (formData.email) formDataObj.append('email', formData.email);
      if (formData.first_name) formDataObj.append('first_name', formData.first_name);
      if (formData.last_name) formDataObj.append('last_name', formData.last_name);
      formDataObj.append('rol', formData.rol);
      if (formData.password) formDataObj.append('password', formData.password);
      if (formData.fecha_ingreso) formDataObj.append('fecha_ingreso', formData.fecha_ingreso);
      if (formData.sexo) formDataObj.append('sexo', formData.sexo);
      if (formData.genero) formDataObj.append('genero', formData.genero);
      if (formData.fecha_nacimiento) formDataObj.append('fecha_nacimiento', formData.fecha_nacimiento);
      if (formData.foto) formDataObj.append('foto', formData.foto);
      if (formData.experiencia) formDataObj.append('experiencia', formData.experiencia);
      if (formData.perfil) formDataObj.append('perfil', formData.perfil);
      if (formData.tipo_identificacion) formDataObj.append('tipo_identificacion', formData.tipo_identificacion);
      if (formData.numero_identificacion) formDataObj.append('numero_identificacion', formData.numero_identificacion);
      updateMutation.mutate({ id: editingUser.id, data: formDataObj });
    } else {
      createMutation.mutate(formData);
    }
  };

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
          <div className="flex gap-2">
            <button
              onClick={() => { setEditingUser(null); setFormData({ ...initialFormData, rol: 'profesor', fecha_ingreso: new Date().toISOString().split('T')[0] }); setFotoPreview(null); setShowModal(true); }}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 transition-colors shrink-0"
            >
              <Icon name="add-user" className="w-4 h-4" />
              Agregar Profesor
            </button>
            <button
              onClick={() => { setEditingUser(null); setFormData(initialFormData); setFotoPreview(null); setShowModal(true); }}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700 transition-colors shrink-0"
            >
              <Icon name="add-user" className="w-4 h-4" />
              Nuevo Usuario
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSearchSubmit} className="relative flex gap-2">
        <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar por nombre o email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center"
          title="Buscar"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </button>
      </form>

      <div className="bg-white rounded-lg shadow-sm border border-slate-200">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[700px] hidden sm:table">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-3 text-sm font-medium text-slate-600">Nombre</th>
                <th className="p-3 text-sm font-medium text-slate-600">Email</th>
                <th className="p-3 text-sm font-medium text-slate-600">Rol</th>
                <th className="p-3 text-sm font-medium text-slate-600">Fecha Ingreso</th>
                <th className="p-3 text-sm font-medium text-slate-600">Sexo / Género</th>
                <th className="p-3 text-sm font-medium text-slate-600">Identificación</th>
                <th className="p-3 text-sm font-medium text-slate-600">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios?.map((u) => (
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
                  <td className="p-3 text-slate-600">{u.fecha_ingreso || '—'}</td>
                  <td className="p-3 text-slate-600">
                    {u.sexo || u.genero ? `${u.sexo || '—'} / ${u.genero || '—'}` : '—'}
                  </td>
                  <td className="p-3 text-slate-600">
                    {u.tipo_identificacion && u.numero_identificacion ? `${u.tipo_identificacion}: ${u.numero_identificacion}` : '—'}
                  </td>
                  <td className="p-3">
                    {isAdmin ? (
                      <div className="flex flex-col sm:flex-row gap-1 sm:gap-3">
                        <button onClick={() => openEdit(u)} className="flex items-center gap-1 text-blue-600 text-sm hover:underline text-left">
                          <Icon name="edit" className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        {!u.fecha_baja && u.id !== currentUser?.id && (
                          <button
                            onClick={() => desactivarUsuario(u.id)}
                            className="flex items-center gap-1 text-orange-600 text-sm hover:underline text-left"
                          >
                            <Icon name="user-x" className="w-3.5 h-3.5" />
                            Desactivar
                          </button>
                        )}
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
        </div>

        <div className="sm:hidden divide-y divide-slate-100">
          {usuarios?.map((u) => (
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
              <div className="text-xs text-slate-500">
                Ingreso: {u.fecha_ingreso || '—'} | {u.sexo || '—'} / {u.genero || '—'}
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

        {(!usuarios || usuarios.length === 0) && (
          <div className="p-8 text-center text-slate-500">No hay usuarios</div>
        )}
      </div>

      <Modal
        show={showModal}
        onClose={closeModal}
        title={editingUser ? 'Editar Usuario' : 'Nuevo Usuario'}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Email *</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Nombres *</label>
              <input
                type="text"
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Apellidos *</label>
              <input
                type="text"
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Rol *</label>
              <select
                value={formData.rol}
                onChange={(e) => setFormData({ ...formData, rol: e.target.value as 'admin' | 'profesor' })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="profesor">Profesor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Fecha de Ingreso
              </label>
              <input
                type="date"
                value={formData.fecha_ingreso}
                onChange={(e) => setFormData({ ...formData, fecha_ingreso: e.target.value })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Sexo</label>
              <select
                value={formData.sexo}
                onChange={(e) => setFormData({ ...formData, sexo: e.target.value as 'HOMBRE' | 'MUJER' | 'OTRO' | '' })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Seleccionar...</option>
                <option value="HOMBRE">Hombre</option>
                <option value="MUJER">Mujer</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Género</label>
              <select
                value={formData.genero}
                onChange={(e) => setFormData({ ...formData, genero: e.target.value as 'MASCULINO' | 'FEMENINO' | 'NO_BINARIO' | 'OTRO' | '' })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Seleccionar...</option>
                <option value="MASCULINO">Masculino</option>
                <option value="FEMENINO">Femenino</option>
                <option value="NO_BINARIO">No Binario</option>
                <option value="OTRO">Otro</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Fecha de Nacimiento</label>
              <input
                type="date"
                value={formData.fecha_nacimiento}
                onChange={(e) => setFormData({ ...formData, fecha_nacimiento: e.target.value })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Tipo de Identificación</label>
              <select
                value={formData.tipo_identificacion}
                onChange={(e) => setFormData({ ...formData, tipo_identificacion: e.target.value as 'CEDULA' | 'PASAPORTE' | '' })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="CEDULA">Cédula Ecuatoriana</option>
                <option value="PASAPORTE">Pasaporte Extranjero</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Número de Identificación</label>
              <input
                type="text"
                value={formData.numero_identificacion}
                onChange={(e) => setFormData({ ...formData, numero_identificacion: e.target.value })}
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="10 dígitos para cédula"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Foto de Perfil
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFotoChange}
              className="w-full p-2 border border-slate-300 rounded-lg text-sm text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            {fotoPreview && (
              <div className="mt-2 flex items-center gap-2">
                <img src={fotoPreview} alt="Preview" className="w-16 h-16 object-cover rounded-full border-2 border-slate-200" />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Experiencia
            </label>
            <textarea
              value={formData.experiencia}
              onChange={(e) => setFormData({ ...formData, experiencia: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Experiencia profesional, certificaciones, especialidades..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Perfil
            </label>
            <textarea
              value={formData.perfil}
              onChange={(e) => setFormData({ ...formData, perfil: e.target.value })}
              className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Descripción del perfil, habilidades, notas adicionales..."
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