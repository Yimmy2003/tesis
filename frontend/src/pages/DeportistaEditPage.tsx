import { useState, useMemo, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { deportivoService, clubService, socioService, horarioService, unwrapList } from '../services/api';
import { useToast } from '../hooks/useToast';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { AuthImage } from '../components/AuthImage';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { useAuth } from '../hooks/useAuth';
import type { ModalidadPago, Representante } from '../types';

const tiposSangre = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

function calcularEdad(fechaNacimiento: string): number | null {
  if (!fechaNacimiento) return null;
  const hoy = new Date();
  const nac = new Date(fechaNacimiento);
  let edad = hoy.getFullYear() - nac.getFullYear();
  const mes = hoy.getMonth() - nac.getMonth();
  if (mes < 0 || (mes === 0 && hoy.getDate() < nac.getDate())) {
    edad--;
  }
  return edad;
}

function calcularCategoria(fechaNacimiento: string): string {
  const edad = calcularEdad(fechaNacimiento);
  if (edad === null || edad < 0) return '';
  if (edad < 6) return 'menor';
  if (edad <= 12) return String(edad);
  if (edad <= 14) return '13-14';
  if (edad <= 17) return '15-17';
  if (edad <= 24) return '18-24';
  return '25+';
}

export function DeportistaEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';

  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    fecha_nacimiento: '',
    numero_documento: '',
    direccion: '',
    tipo_sangre: '',
    email_contacto: '',
    telefono: '',
    observaciones_medicas: '',
    club: '' as string,
    socio_id: '' as string,
    modalidad_pago: 'MENSUAL' as ModalidadPago,
  });
  const [representantes, setRepresentantes] = useState<Representante[]>([]);
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [horariosSeleccionados, setHorariosSeleccionados] = useState<number[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showConfirm, setShowConfirm] = useState(false);

  const { data: deportista, isLoading: loadingDeportista } = useQuery({
    queryKey: ['deportista', id],
    queryFn: () => deportivoService.getById(Number(id)).then((r) => r.data),
    enabled: Boolean(id),
  });

  const { data: clubes = [] } = useQuery({
    queryKey: ['clubes', 'activos'],
    queryFn: () => clubService.getActivos().then((r) => r.data),
  });

  const { data: horarios = [] } = useQuery({
    queryKey: ['horarios', 'activos'],
    queryFn: () => horarioService.getAll({ activo: 'true' }).then((r) => r.data),
  });

  const toggleHorario = (id: number) => {
    setHorariosSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((h) => h !== id) : [...prev, id]
    );
  };

  const { data: sociosRaw = [] } = useQuery({
    queryKey: ['socios', 'activos'],
    queryFn: () => socioService.getAll({ activo: 'true' }).then((r) => r.data),
  });
  const socios = useMemo(() => unwrapList(sociosRaw), [sociosRaw]);
  const [socioClubFilter, setSocioClubFilter] = useState('');

  const sociosFiltrados = useMemo(() => {
    if (!socioClubFilter) return socios;
    return socios.filter((s) =>
      s.clubes?.some((c) => String(c.id) === socioClubFilter)
    );
  }, [socios, socioClubFilter]);

  const socioOptions = useMemo(
    () =>
      sociosFiltrados.map((s) => ({
        id: s.id,
        label: `${s.nombre} ${s.apellido}`,
        sublabel: s.clubes?.length ? s.clubes.map((c) => c.nombre).join(', ') : undefined,
      })),
    [sociosFiltrados]
  );

  const esLigaCantonal = useMemo(() => {
    if (!formData.club) return false;
    const club = clubes.find((c) => String(c.id) === formData.club);
    return club?.es_liga_cantonal === true;
  }, [formData.club, clubes]);

  useEffect(() => {
    if (deportista) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
        nombre: deportista.nombre,
        apellido: deportista.apellido,
        fecha_nacimiento: deportista.fecha_nacimiento,
        numero_documento: deportista.numero_documento || '',
        direccion: deportista.direccion || '',
        tipo_sangre: deportista.tipo_sangre || '',
        email_contacto: deportista.email_contacto || '',
        telefono: deportista.telefono || '',
        observaciones_medicas: deportista.observaciones_medicas || '',
        club: deportista.club ? String(deportista.club) : '',
        socio_id: deportista.socio_asociado ? String(deportista.socio_asociado.id) : '',
        modalidad_pago: deportista.modalidad_pago || 'MENSUAL',
      });
      if (deportista.representantes) {
        setRepresentantes(deportista.representantes.map((r) => ({
          id: r.id,
          tipo: r.tipo,
          nombre: r.nombre,
          apellido: r.apellido,
          telefono: r.telefono,
          email: r.email || '',
          relacion: r.relacion,
          es_principal: r.es_principal,
        })));
      }
      if (deportista.horarios_info) {
        setHorariosSeleccionados(deportista.horarios_info.map((h) => h.id));
      }
      if (deportista.foto_url) {
        setFotoPreview(deportista.foto_url);
      }
    }
  }, [deportista]);

  const esMenor = useMemo(() => {
    const edad = calcularEdad(formData.fecha_nacimiento);
    return edad !== null && edad < 18;
  }, [formData.fecha_nacimiento]);

  const mayorEdadTelefono = useMemo(() => {
    const edad = calcularEdad(formData.fecha_nacimiento);
    return edad !== null && edad >= 13;
  }, [formData.fecha_nacimiento]);

  const categoria = useMemo(
    () => calcularCategoria(formData.fecha_nacimiento),
    [formData.fecha_nacimiento]
  );

  const tituloRepresentante = esMenor ? 'Representante Legal' : 'Contacto de Emergencia';

  const updateMutation = useMutation({
    mutationFn: (data: Parameters<typeof deportivoService.update>[1]) =>
      deportivoService.update(Number(id), data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deportista', id] });
      queryClient.invalidateQueries({ queryKey: ['deportistas'] });
      addToast('Deportista actualizado correctamente', 'success');
      navigate(`/deportistas/${id}`);
    },
    onError: () => {
      addToast('Error al actualizar deportista', 'error');
    },
  });

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFotoFile(file);
    if (file) {
      setFotoPreview(URL.createObjectURL(file));
    } else if (deportista?.foto_url) {
      setFotoPreview(deportista.foto_url);
    } else {
      setFotoPreview(null);
    }
  };

  const updateRepresentante = (index: number, field: keyof Representante, value: string) => {
    setRepresentantes((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r))
    );
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (formData.nombre.trim().length < 2) newErrors.nombre = 'El nombre debe tener al menos 2 caracteres';
    if (formData.apellido.trim().length < 2) newErrors.apellido = 'El apellido debe tener al menos 2 caracteres';
    if (!formData.fecha_nacimiento) newErrors.fecha_nacimiento = 'La fecha de nacimiento es requerida';
    if (!formData.club) newErrors.club = 'Debe seleccionar un club';
    if (mayorEdadTelefono && formData.telefono.trim().length < 6) newErrors.telefono = 'El teléfono es requerido (mínimo 6 caracteres)';

    representantes.forEach((rep, i) => {
      const prefix = `rep${i}`;
      if (rep.nombre.trim().length < 2) newErrors[`${prefix}_nombre`] = 'Mínimo 2 caracteres';
      if (rep.apellido.trim().length < 2) newErrors[`${prefix}_apellido`] = 'Mínimo 2 caracteres';
      if (rep.telefono.trim().length < 6) newErrors[`${prefix}_telefono`] = 'Mínimo 6 caracteres';
      if (rep.relacion.trim().length < 2) newErrors[`${prefix}_relacion`] = 'Requerido';
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setShowConfirm(true);
  };

  const confirmSave = () => {
    const tipoRep: 'legal' | 'emergencia' = esMenor ? 'legal' : 'emergencia';
    const reps = representantes.map((r, i) => ({
      ...r,
      tipo: tipoRep,
      es_principal: i === 0,
    }));

    updateMutation.mutate({
      nombre: formData.nombre,
      apellido: formData.apellido,
      fecha_nacimiento: formData.fecha_nacimiento,
      numero_documento: formData.numero_documento,
      direccion: formData.direccion,
      tipo_sangre: formData.tipo_sangre,
      email_contacto: formData.email_contacto,
      telefono: formData.telefono,
      observaciones_medicas: formData.observaciones_medicas,
      club: formData.club ? Number(formData.club) : null,
      socio_id: formData.socio_id ? Number(formData.socio_id) : null,
      representantes: reps,
      foto: fotoFile,
      horarios: horariosSeleccionados,
      ...(isAdmin && deportista?.es_novato ? { modalidad_pago: formData.modalidad_pago } : {}),
    });
    setShowConfirm(false);
  };

  const inputClass = (field?: string) =>
    `w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
      field && errors[field] ? 'border-red-400 bg-red-50' : 'border-slate-300'
    }`;

  if (loadingDeportista) {
    return <div className="text-center py-8 text-slate-500">Cargando datos del deportista...</div>;
  }

  if (!deportista) {
    return <div className="text-center py-8 text-slate-500">Deportista no encontrado</div>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(`/deportistas/${id}`)}
          className="text-slate-400 hover:text-slate-600 transition-colors"
        >
          ← Volver
        </button>
        <h1 className="text-2xl font-bold text-slate-800">Editar Deportista</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Datos Personales */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h2 className="text-lg font-semibold text-slate-700 border-b border-slate-200 pb-2">
            Datos Personales
          </h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Foto de Perfil
            </label>
            <div className="flex items-center gap-4">
              {fotoPreview && (
                <div className="shrink-0">
                  {fotoFile ? (
                    <img
                      src={fotoPreview}
                      alt="Preview de la foto"
                      className="w-20 h-20 object-cover rounded-full border-2 border-slate-200"
                    />
                  ) : (
                    <AuthImage
                      src={fotoPreview}
                      alt="Foto de perfil"
                      className="w-20 h-20 object-cover rounded-full border-2 border-slate-200"
                      fallback={
                        <div className="w-20 h-20 rounded-full border-2 border-slate-200 bg-slate-100 flex items-center justify-center text-slate-400 text-xs text-center px-2">
                          Sin foto
                        </div>
                      }
                    />
                  )}
                </div>
              )}
              <div className="flex-1">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFotoChange}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                <p className="text-xs text-slate-400 mt-1">Formatos: JPG, PNG. Tamaño máximo recomendado: 2MB</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nombres</label>
              <input
                type="text"
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                className={inputClass('nombre')}
                required
              />
              {errors.nombre && <p className="text-xs text-red-500 mt-1">{errors.nombre}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Apellidos</label>
              <input
                type="text"
                value={formData.apellido}
                onChange={(e) => setFormData({ ...formData, apellido: e.target.value })}
                className={inputClass('apellido')}
                required
              />
              {errors.apellido && <p className="text-xs text-red-500 mt-1">{errors.apellido}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Fecha de Nacimiento
              </label>
              <input
                type="date"
                value={formData.fecha_nacimiento}
                onChange={(e) => setFormData({ ...formData, fecha_nacimiento: e.target.value })}
                className={inputClass('fecha_nacimiento')}
                required
              />
              {errors.fecha_nacimiento && (
                <p className="text-xs text-red-500 mt-1">{errors.fecha_nacimiento}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Número de Documento
              </label>
              <input
                type="text"
                value={formData.numero_documento}
                onChange={(e) => setFormData({ ...formData, numero_documento: e.target.value })}
                className={inputClass()}
                placeholder="Cédula o documento de identidad"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tipo de Sangre
              </label>
              <select
                value={formData.tipo_sangre}
                onChange={(e) => setFormData({ ...formData, tipo_sangre: e.target.value })}
                className={inputClass()}
              >
                <option value="">Seleccionar...</option>
                {tiposSangre.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Club *
            </label>
            <select
              value={formData.club}
              onChange={(e) => setFormData({ ...formData, club: e.target.value, socio_id: '' })}
              className={inputClass('club')}
            >
              <option value="">Seleccionar club...</option>
              {clubes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            {errors.club && <p className="text-xs text-red-500 mt-1">{errors.club}</p>}
          </div>

          {!esLigaCantonal && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Socio Asociado
              </label>
              <select
                value={socioClubFilter}
                onChange={(e) => setSocioClubFilter(e.target.value)}
                className="w-full p-2 border border-slate-200 rounded-lg text-xs text-slate-600 mb-1.5 bg-slate-50"
              >
                <option value="">Todos los clubes</option>
                {clubes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
              <SearchableSelect
                options={socioOptions}
                value={formData.socio_id ? Number(formData.socio_id) : null}
                onChange={(id) =>
                  setFormData({ ...formData, socio_id: id ? String(id) : '' })
                }
                placeholder="Buscar socio por nombre..."
                nullLabel="Sin socio asociado"
                className={inputClass()}
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Dirección de Domicilio
            </label>
            <input
              type="text"
              value={formData.direccion}
              onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
              className={inputClass()}
              placeholder="Calle, número, colonia, ciudad..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Correo Electrónico
            </label>
            <input
              type="email"
              value={formData.email_contacto}
              onChange={(e) => setFormData({ ...formData, email_contacto: e.target.value })}
              className={inputClass()}
              placeholder="correo@ejemplo.com"
            />
          </div>

          {mayorEdadTelefono && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Teléfono del Deportista *
              </label>
              <input
                type="tel"
                value={formData.telefono}
                onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                className={inputClass('telefono')}
                placeholder="Ej: 5512345678"
                required
              />
              {errors.telefono && <p className="text-xs text-red-500 mt-1">{errors.telefono}</p>}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Observaciones Médicas
            </label>
            <textarea
              value={formData.observaciones_medicas}
              onChange={(e) => setFormData({ ...formData, observaciones_medicas: e.target.value })}
              className={inputClass()}
              rows={3}
              placeholder="Enfermedades, alergias, tratamientos médicos, condiciones especiales..."
            />
          </div>

          {isAdmin && deportista.es_novato && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Modalidad de pago
              </label>
              <select
                value={formData.modalidad_pago}
                onChange={(e) => setFormData({ ...formData, modalidad_pago: e.target.value as ModalidadPago })}
                className={inputClass()}
              >
                <option value="MENSUAL">Mensual</option>
                <option value="SEMANAL">Semanal</option>
                <option value="POR_SESION">Por sesión</option>
              </select>
            </div>
          )}

          {categoria && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <span className="text-sm text-blue-700">
                Categoría calculada: <strong>{categoria}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Horarios habituales */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-3">
          <div className="border-b border-slate-200 pb-2">
            <h2 className="text-lg font-semibold text-slate-700">Horarios Habituales</h2>
            <p className="text-xs text-slate-500 mt-1">
              El deportista aparecerá precargado en la toma de asistencia de estos horarios.
            </p>
          </div>

          {horarios.length === 0 ? (
            <p className="text-sm text-slate-400">
              Aún no hay horarios configurados. Un administrador debe crearlos en la sección 'Horarios'.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {horarios.map((h) => {
                const activo = horariosSeleccionados.includes(h.id);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => toggleHorario(h.id)}
                    className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-colors ${
                      activo
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${
                        activo ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {h.hora.slice(0, 5)}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-800 truncate">
                        {h.etiqueta || 'Sin etiqueta'}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {h.dias_semana.join(', ')}
                      </span>
                    </span>
                    {activo && <span className="ml-auto text-blue-600 font-bold">✓</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Representantes / Contacto de Emergencia */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <div className="border-b border-slate-200 pb-2">
            <h2 className="text-lg font-semibold text-slate-700">
              {tituloRepresentante}
              {esMenor ? ' (Menor de 18)' : ' (Mayor de 18)'}
            </h2>
          </div>

          <p className="text-sm text-slate-500">
            {esMenor
              ? 'Como el deportista es menor de 18 años, debe tener al menos un representante legal.'
              : 'Como el deportista es mayor de 18 años, debe tener un contacto de emergencia.'}
          </p>

          {representantes.map((rep, index) => (
            <div
              key={rep.id || index}
              className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">
                  {index === 0 ? 'Principal' : 'Secundario'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Nombres</label>
                  <input
                    type="text"
                    value={rep.nombre}
                    onChange={(e) => updateRepresentante(index, 'nombre', e.target.value)}
                    className={inputClass(`rep${index}_nombre`)}
                    required
                  />
                  {errors[`rep${index}_nombre`] && (
                    <p className="text-xs text-red-500 mt-1">{errors[`rep${index}_nombre`]}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Apellidos</label>
                  <input
                    type="text"
                    value={rep.apellido}
                    onChange={(e) => updateRepresentante(index, 'apellido', e.target.value)}
                    className={inputClass(`rep${index}_apellido`)}
                    required
                  />
                  {errors[`rep${index}_apellido`] && (
                    <p className="text-xs text-red-500 mt-1">{errors[`rep${index}_apellido`]}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Teléfono / Celular
                  </label>
                  <input
                    type="tel"
                    value={rep.telefono}
                    onChange={(e) => updateRepresentante(index, 'telefono', e.target.value)}
                    className={inputClass(`rep${index}_telefono`)}
                    placeholder="Ej: 5512345678"
                    required
                  />
                  {errors[`rep${index}_telefono`] && (
                    <p className="text-xs text-red-500 mt-1">{errors[`rep${index}_telefono`]}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={rep.email}
                    onChange={(e) => updateRepresentante(index, 'email', e.target.value)}
                    className={inputClass()}
                    placeholder="correo@ejemplo.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {esMenor ? 'Parentesco / Relación' : 'Relación con el deportista'}
                </label>
                <input
                  type="text"
                  value={rep.relacion}
                  onChange={(e) => updateRepresentante(index, 'relacion', e.target.value)}
                  className={inputClass(`rep${index}_relacion`)}
                  placeholder={esMenor ? 'Madre, Padre, Tutor...' : 'Amigo, familiar, entrenador...'}
                  required
                />
                {errors[`rep${index}_relacion`] && (
                  <p className="text-xs text-red-500 mt-1">{errors[`rep${index}_relacion`]}</p>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate(`/deportistas/${id}`)}
            className="flex-1 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="flex-1 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium"
          >
            {updateMutation.isPending ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </form>

      <ConfirmModal
        show={showConfirm}
        onConfirm={confirmSave}
        onClose={() => setShowConfirm(false)}
        title="Confirmar cambios"
        message={`¿Estás seguro que quieres actualizar la información de ${formData.nombre} ${formData.apellido}?`}
        warningText="Se guardarán todos los cambios realizados en la información del deportista."
        confirmLabel="Sí, guardar cambios"
        variant="warning"
        isPending={updateMutation.isPending}
      />
    </div>
  );
}
