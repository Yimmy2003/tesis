import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { deportivoService, clubService, socioService, horarioService, unwrapList } from '../services/api';
import { useToast } from '../hooks/useToast';
import { useAuth } from '../hooks/useAuth';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import type { ModalidadPago, Representante } from '../types';

const tiposSangre = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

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

const initialRepresentante = (): Representante => ({
  tipo: 'legal',
  nombre: '',
  apellido: '',
  telefono: '',
  email: '',
  relacion: '',
  es_principal: true,
});

export function DeportistaFormPage() {
  const [searchParams] = useSearchParams();
  const initialSocioId = searchParams.get('socio_id');
  const { user } = useAuth();
  const isAdmin = user?.rol === 'admin';

  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    fecha_nacimiento: '',
    tipo_identificacion: 'CEDULA' as 'CEDULA' | 'PASAPORTE',
    numero_documento: '',
    direccion: '',
    tipo_sangre: '',
    email_contacto: '',
    telefono: '',
    observaciones_medicas: '',
    club: '' as string,
    socio_id: initialSocioId || '' as string,
    fecha_inicio_entrenamiento: localToday(),
    es_novato: true,
    modalidad_pago: 'MENSUAL' as ModalidadPago,
  });
  const [representantes, setRepresentantes] = useState<Representante[]>([
    initialRepresentante(),
  ]);
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [horariosSeleccionados, setHorariosSeleccionados] = useState<number[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cedulaVerification, setCedulaVerification] = useState<{
    show: boolean;
    personaId: number | null;
    nombre: string;
    apellido: string;
    fechaNacimiento: string;
    telefono: string;
    email: string;
    direccion: string;
    clubId: number | null;
    clubNombre: string;
    edad: number | null;
  }>({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
  const [personaVinculada, setPersonaVinculada] = useState<number | null>(null);
  const [clubNombreVinculado, setClubNombreVinculado] = useState<string>('');

  const navigate = useNavigate();
  const { addToast } = useToast();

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

  const getApiError = (error: unknown, fallback: string) => {
    const data = (error as { response?: { data?: unknown } })?.response?.data;
    if (!data || typeof data !== 'object') return fallback;
    const record = data as Record<string, unknown>;
    if (typeof record.detail === 'string') return record.detail;
    const messages: string[] = [];
    for (const [key, val] of Object.entries(record)) {
      if (Array.isArray(val)) messages.push(`${key}: ${val.map(String).join(', ')}`);
      else if (typeof val === 'string') messages.push(`${key}: ${val}`);
    }
    return messages.length > 0 ? messages.join(' | ') : fallback;
  };

  const createMutation = useMutation({
    mutationFn: deportivoService.create,
    onSuccess: () => {
      addToast('Deportista creado correctamente', 'success');
      navigate('/deportistas');
    },
    onError: (error: unknown) => {
      addToast(getApiError(error, 'Error al crear deportista'), 'error');
    },
  });

  const updateRepresentante = (index: number, field: keyof Representante, value: string) => {
    setRepresentantes((prev) =>
      prev.map((r, i) => (i === index ? { ...r, [field]: value } : r))
    );
    const errorKey = `rep${index}_${field}`;
    setErrors(prev => {
      if (!(errorKey in prev)) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
  };

  const agregarRepresentante = () => {
    if (representantes.length < 2) {
      setRepresentantes((prev) => [
        ...prev,
        { ...initialRepresentante(), tipo: esMenor ? 'legal' : 'emergencia', es_principal: false },
      ]);
    }
  };

  const eliminarRepresentante = (index: number) => {
    setRepresentantes((prev) => prev.filter((_, i) => i !== index));
  };

  const verificarCedulaRef = useRef<(cedula: string, retryCount?: number) => Promise<void>>(async () => {});

  const verificarCedula = useCallback(async (cedula: string, retryCount = 0) => {
    if (!cedula || cedula.length < 10) {
      setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
      return;
    }
    try {
      const response = await deportivoService.verificarCedula(cedula);
      const data = response.data;
      if (data.existe && data.tiene_socio && !data.tiene_deportista && data.es_mayor_de_edad) {
        setCedulaVerification({
          show: true,
          personaId: data.persona_id!,
          nombre: data.nombre!,
          apellido: data.apellido!,
          fechaNacimiento: data.fecha_nacimiento || '',
          telefono: data.telefono || '',
          email: data.email || '',
          direccion: data.direccion || '',
          clubId: data.club_id ?? null,
          clubNombre: data.club_nombre || '',
          edad: data.edad!,
        });
      } else if (data.existe && data.tiene_socio && !data.es_mayor_de_edad) {
        setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
        setErrors(prev => ({
          ...prev,
          numero_documento: 'Este número de documento pertenece a un socio menor de edad. Un menor no puede ser su propio representante.',
        }));
      } else {
        setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
        setErrors(prev => {
          const next = { ...prev };
          delete next.numero_documento;
          return next;
        });
      }
    } catch (error) {
      if (retryCount < 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return verificarCedulaRef.current(cedula, retryCount + 1);
      }
      if (import.meta.env.DEV) {
        console.error('[verificarCedula] Error tras reintento:', error);
      }
      setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
      addToast('No se pudo verificar la cédula automáticamente. Puedes continuar completando el formulario.', 'info');
    }
  }, [addToast]);

  useEffect(() => {
    verificarCedulaRef.current = verificarCedula;
  }, [verificarCedula]);

  const handleCedulaChange = (value: string) => {
    setFormData(prev => ({ ...prev, numero_documento: value }));
    setErrors(prev => {
      const next = { ...prev };
      delete next.numero_documento;
      return next;
    });
    const esCedula = formData.tipo_identificacion === 'CEDULA';
    if (esCedula && value.length >= 10) {
      verificarCedula(value);
    } else if (!esCedula && value.trim().length >= 5) {
      verificarCedula(value);
    } else {
      setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
    }
  };

  const confirmarVinculacion = () => {
    const { personaId, nombre, apellido, fechaNacimiento, telefono, email, direccion, clubId, clubNombre } = cedulaVerification;
    const datosActualizados = {
      ...formData,
      nombre,
      apellido,
      fecha_nacimiento: fechaNacimiento,
      telefono,
      email_contacto: email,
      direccion,
      club: clubId ? String(clubId) : formData.club,
      socio_id: '',
    };
    setClubNombreVinculado(clubNombre);
    setFormData(datosActualizados);
    setPersonaVinculada(personaId);
    setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
    handleSubmit(new Event('submit') as unknown as React.FormEvent<HTMLFormElement>, personaId, datosActualizados);
  };

  const cancelarVinculacion = () => {
    setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
    setClubNombreVinculado('');
  };

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setFotoFile(file);
    if (file) {
      setFotoPreview(URL.createObjectURL(file));
    } else {
      setFotoPreview(null);
    }
  };

  const validate = (data?: typeof formData): boolean => {
    const d = data ?? formData;
    const newErrors: Record<string, string> = {};

    if (d.nombre.trim().length < 2) newErrors.nombre = 'El nombre debe tener al menos 2 caracteres';
    if (d.apellido.trim().length < 2) newErrors.apellido = 'El apellido debe tener al menos 2 caracteres';
    if (!d.fecha_nacimiento) newErrors.fecha_nacimiento = 'La fecha de nacimiento es requerida';
    if (d.fecha_nacimiento && d.fecha_nacimiento > localToday()) newErrors.fecha_nacimiento = 'La fecha de nacimiento no puede ser futura';
    if (d.fecha_nacimiento) {
      const edad = calcularEdad(d.fecha_nacimiento);
      if (edad !== null && (edad < 5 || edad > 100)) newErrors.fecha_nacimiento = 'La edad debe estar entre 5 y 100 años';
    }
    if (!d.club) newErrors.club = 'Debe seleccionar un club';
    if (mayorEdadTelefono && d.telefono.trim().length < 6) newErrors.telefono = 'El teléfono es requerido (mínimo 6 caracteres)';
    if (d.numero_documento) {
      if (d.tipo_identificacion === 'CEDULA') {
        if (!/^\d{10}$/.test(d.numero_documento)) {
          newErrors.numero_documento = 'La cédula ecuatoriana debe tener exactamente 10 dígitos numéricos';
        }
      } else {
        const doc = d.numero_documento.trim();
        if (doc.length < 5 || doc.length > 20) {
          newErrors.numero_documento = 'El pasaporte debe tener entre 5 y 20 caracteres';
        } else if (!/^[A-Za-z0-9\- ]+$/.test(doc)) {
          newErrors.numero_documento = 'El pasaporte solo puede contener letras, números, espacios o guiones';
        }
      }
    }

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

  const handleSubmit = (e: React.FormEvent, personaIdExistente?: number | null, data?: typeof formData) => {
    e.preventDefault();
    const d = data ?? formData;
    if (!validate(d)) return;

    const tipoRep: 'legal' | 'emergencia' = esMenor ? 'legal' : 'emergencia';
    const reps = representantes.map((r, i) => ({
      ...r,
      tipo: tipoRep,
      es_principal: i === 0,
    }));

    createMutation.mutate({
      ...d,
      ...(isAdmin
        ? {
            fecha_inicio_entrenamiento: d.fecha_inicio_entrenamiento,
            es_novato: d.es_novato,
            modalidad_pago: d.modalidad_pago,
          }
        : {}),
      club: d.club ? Number(d.club) : null,
      socio_id: d.socio_id ? Number(d.socio_id) : null,
      persona_id_existente: personaIdExistente ?? null,
      representantes: reps,
      foto: fotoFile,
      horarios: horariosSeleccionados,
    });
  };

  const inputClass = (field?: string) =>
    `w-full p-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
      field && errors[field] ? 'border-red-400 bg-red-50' : 'border-slate-300'
    }`;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-slate-800">Nuevo Deportista</h1>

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
                  <img
                    src={fotoPreview}
                    alt="Preview de la foto"
                    className="w-20 h-20 object-cover rounded-full border-2 border-slate-200"
                  />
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
                disabled={!!personaVinculada}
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
                disabled={!!personaVinculada}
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
                disabled={!!personaVinculada}
                required
              />
              {errors.fecha_nacimiento && (
                <p className="text-xs text-red-500 mt-1">{errors.fecha_nacimiento}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Tipo de Identificación
                </label>
                <select
                  value={formData.tipo_identificacion}
                  onChange={(e) => {
                    const nextTipo = e.target.value as 'CEDULA' | 'PASAPORTE';
                    setFormData({ ...formData, tipo_identificacion: nextTipo, numero_documento: '' });
                    setErrors(prev => { const n={...prev}; delete n.numero_documento; return n; });
                    setCedulaVerification({ show: false, personaId: null, nombre: '', apellido: '', fechaNacimiento: '', telefono: '', email: '', direccion: '', clubId: null, clubNombre: '', edad: null });
                  }}
                  className={inputClass()}
                  disabled={!!personaVinculada}
                >
                  <option value="CEDULA">Cédula Ecuatoriana</option>
                  <option value="PASAPORTE">Pasaporte Extranjero</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Número de Documento
                </label>
                <input
                  type="text"
                  value={formData.numero_documento}
                  onChange={(e) => handleCedulaChange(e.target.value)}
                  className={inputClass('numero_documento')}
                  placeholder={formData.tipo_identificacion === 'CEDULA' ? '10 dígitos (ej: 0912345678)' : 'Número de pasaporte'}
                  disabled={!!personaVinculada}
                />
                {errors.numero_documento && (
                  <p className="text-xs text-red-500 mt-1">{errors.numero_documento}</p>
                )}
              </div>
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
            {personaVinculada ? (
              <input
                type="text"
                value={clubNombreVinculado || formData.club}
                className="w-full p-3 border border-slate-200 rounded-lg bg-slate-50 text-slate-600"
                disabled
              />
            ) : (
              <>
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
              </>
            )}
          </div>

          {!esLigaCantonal && (personaVinculada ? (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-sm text-blue-700">
                Este deportista es su propio socio responsable (auto-registrado).
              </p>
            </div>
          ) : (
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
          ))}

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
              disabled={!!personaVinculada}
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
              disabled={!!personaVinculada}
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
                disabled={!!personaVinculada}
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

          {categoria && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <span className="text-sm text-blue-700">
                Categoría calculada: <strong>{categoria}</strong>
              </span>
            </div>
          )}

          {isAdmin && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-700">
                  Migración de atletas (solo admin)
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Para atletas que ya entrenaban antes de existir el sistema.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Fecha real de inicio de entrenamiento
                </label>
                <input
                  type="date"
                  value={formData.fecha_inicio_entrenamiento}
                  max={localToday()}
                  onChange={(e) =>
                    setFormData({ ...formData, fecha_inicio_entrenamiento: e.target.value })
                  }
                  className={inputClass()}
                />
                <p className="text-xs text-slate-400 mt-1">
                  Solo informativo. Refleja el historial real del atleta.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Situación del atleta
                </label>
                <select
                  value={formData.es_novato ? 'novato' : 'nadador'}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      es_novato: e.target.value === 'novato',
                    })
                  }
                  className={inputClass()}
                >
                  <option value="novato">Novato (nuevo / en período de prueba)</option>
                  <option value="nadador">Nadador (ya entrena)</option>
                </select>
              </div>

              {formData.es_novato ? (
                <div className="space-y-3">
                  {isAdmin && (
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Modalidad de pago
                      </label>
                      <select
                        value={formData.modalidad_pago}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            modalidad_pago: e.target.value as ModalidadPago,
                          })
                        }
                        className={inputClass()}
                      >
                        <option value="MENSUAL">Mensual</option>
                        <option value="SEMANAL">Semanal</option>
                        <option value="POR_SESION">Por sesión</option>
                      </select>
                    </div>
                  )}
                  <p className="text-xs text-slate-500">
                    El período de prueba y la deuda contarán desde la fecha de
                    registro (hoy), no retroactivo.
                  </p>
                </div>
              ) : (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs text-blue-700">
                    No aplica período de prueba ni pagos mensuales. Sin fecha de
                    entrada a novato.
                  </p>
                </div>
              )}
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
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-lg font-semibold text-slate-700">
              {tituloRepresentante}
              {esMenor ? ' (Menor de 18)' : ' (Mayor de 18)'}
            </h2>
            {representantes.length < 2 && (
              <button
                type="button"
                onClick={agregarRepresentante}
                className="text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                + Agregar segundo
              </button>
            )}
          </div>

          <p className="text-sm text-slate-500">
            {esMenor
              ? 'Como el deportista es menor de 18 años, registre al menos un representante legal.'
              : 'Como el deportista es mayor de 18 años, registre un contacto de emergencia de confianza.'}
          </p>

          {representantes.map((rep, index) => (
            <div
              key={index}
              className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">
                  {index === 0 ? 'Principal' : 'Secundario'}
                </span>
                {representantes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => eliminarRepresentante(index)}
                    className="text-xs text-red-500 hover:text-red-700"
                  >
                    Eliminar
                  </button>
                )}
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

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium"
        >
          {createMutation.isPending ? 'Guardando...' : 'Crear Deportista'}
        </button>
      </form>

      <ConfirmModal
        show={cedulaVerification.show}
        onConfirm={confirmarVinculacion}
        onClose={cancelarVinculacion}
        title="Persona encontrada en el sistema"
        message={`La cédula ${formData.numero_documento} pertenece a ${cedulaVerification.nombre} ${cedulaVerification.apellido} (${cedulaVerification.edad} años), quien ya está registrado como socio.`}
        warningText="¿Desea vincular esta persona existente como deportista en lugar de crear una nueva?"
        confirmLabel="Sí, vincular como deportista"
        cancelLabel="No, cancelar"
        variant="info"
        isPending={createMutation.isPending}
        requireConfirmationText={false}
      />
    </div>
  );
}
