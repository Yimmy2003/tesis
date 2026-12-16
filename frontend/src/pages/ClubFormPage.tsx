import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { clubService } from '../services/api';
import { useToast } from '../hooks/useToast';

export function ClubFormPage() {
  const { id } = useParams();
  const esEdicion = Boolean(id);

  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    direccion: '',
    telefono: '',
    email: '',
    activo: true,
    es_liga_cantonal: false,
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const navigate = useNavigate();
  const { addToast } = useToast();

  const { data: clubExistente, isLoading: loadingClub } = useQuery({
    queryKey: ['club', id],
    queryFn: () => clubService.getById(Number(id)).then((r) => r.data),
    enabled: esEdicion,
  });

  useEffect(() => {
    if (clubExistente) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
        nombre: clubExistente.nombre,
        descripcion: clubExistente.descripcion || '',
        direccion: clubExistente.direccion || '',
        telefono: clubExistente.telefono || '',
        email: clubExistente.email || '',
        activo: clubExistente.activo,
        es_liga_cantonal: clubExistente.es_liga_cantonal || false,
      });
      if (clubExistente.logo_url) {
        setLogoPreview(clubExistente.logo_url);
      }
    }
  }, [clubExistente]);

  const createMutation = useMutation({
    mutationFn: (data: typeof formData & { logo?: File | null }) => clubService.create(data),
    onSuccess: () => {
      addToast('Club creado correctamente', 'success');
      navigate('/clubes');
    },
    onError: (error: { response?: { data?: { nombre?: string[] } } }) => {
      const msg = error.response?.data?.nombre?.[0] || 'Error al crear club';
      addToast(msg, 'error');
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: typeof formData & { logo?: File | null }) => clubService.update(Number(id), data),
    onSuccess: () => {
      addToast('Club actualizado correctamente', 'success');
      navigate('/clubes');
    },
    onError: (error: { response?: { data?: { nombre?: string[] } } }) => {
      const msg = error.response?.data?.nombre?.[0] || 'Error al actualizar club';
      addToast(msg, 'error');
    },
  });

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (formData.nombre.trim().length < 2) newErrors.nombre = 'El nombre debe tener al menos 2 caracteres';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = { ...formData, logo: logoFile };

    if (esEdicion) {
      updateMutation.mutate(payload);
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setLogoFile(file);
    if (file) {
      setLogoPreview(URL.createObjectURL(file));
    } else {
      setLogoPreview(clubExistente?.logo_url || null);
    }
  };

  const inputClass = (field?: string) =>
    `w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
      field && errors[field] ? 'border-red-400 bg-red-50' : 'border-slate-300'
    }`;

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (esEdicion && loadingClub) {
    return <div className="text-center py-8 text-slate-500">Cargando club...</div>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">
        {esEdicion ? 'Editar Club' : 'Nuevo Club'}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h2 className="text-lg font-semibold text-slate-700 border-b border-slate-200 pb-2">
            Información del Club
          </h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nombre del Club *
            </label>
            <input
              type="text"
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              className={inputClass('nombre')}
              placeholder="Ej: Club Acuático Nacional"
              required
            />
            {errors.nombre && <p className="text-xs text-red-500 mt-1">{errors.nombre}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Logotipo del Club
            </label>
            <div className="flex items-center gap-4">
              {logoPreview && (
                <div className="shrink-0">
                  <img
                    src={logoPreview}
                    alt="Preview del logo"
                    className="w-20 h-20 object-cover rounded-lg border border-slate-200"
                  />
                </div>
              )}
              <div className="flex-1">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  disabled={formData.es_liga_cantonal}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50 disabled:bg-slate-50"
                />
                <p className="text-xs text-slate-400 mt-1">Formatos: JPG, PNG, SVG. Tamaño máximo recomendado: 2MB</p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Descripción
            </label>
            <textarea
              value={formData.descripcion}
              onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
              className={inputClass()}
              rows={3}
              placeholder="Información sobre el club, su historia, misión, etc."
            />
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="es_liga_cantonal"
              checked={formData.es_liga_cantonal}
              onChange={(e) => setFormData({ ...formData, es_liga_cantonal: e.target.checked })}
              className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="es_liga_cantonal" className="text-sm font-medium text-slate-700">
              Es Liga Cantonal
            </label>
          </div>

          {!formData.es_liga_cantonal && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={formData.direccion}
                  onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                  className={inputClass()}
                  placeholder="Calle, número, colonia, ciudad..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="tel"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                    className={inputClass()}
                    placeholder="Ej: 5512345678"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className={inputClass()}
                    placeholder="correo@ejemplo.com"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="activo"
              checked={formData.activo}
              onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
              className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
            />
            <label htmlFor="activo" className="text-sm font-medium text-slate-700">
              Club activo
            </label>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate('/clubes')}
            className="flex-1 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="flex-1 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium"
          >
            {isPending ? 'Guardando...' : esEdicion ? 'Guardar Cambios' : 'Crear Club'}
          </button>
        </div>
      </form>
    </div>
  );
}
