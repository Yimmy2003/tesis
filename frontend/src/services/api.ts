import axios from 'axios';
import type { LoginResponse, Usuario, Deportista, Tiempo, ConfigPago, PagoNovato, PagoHistorial } from '../types';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const authService = {
  login: (email: string, password: string) =>
    api.post<LoginResponse>('/auth/login/', { email, password }),
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};

export const usuarioService = {
  getAll: () => api.get<Usuario[]>('/usuarios/'),
  create: (data: Partial<Usuario & { password: string }>) =>
    api.post<Usuario>('/usuarios/', data),
  update: (id: number, data: Partial<Usuario>) =>
    api.patch<Usuario>(`/usuarios/${id}/`, data),
  delete: (id: number) => api.delete(`/usuarios/${id}/`),
};

export const deportivoService = {
  getAll: (params?: { categoria?: string; es_novato?: boolean }) => {
    const query = new URLSearchParams();
    if (params?.categoria) query.append('categoria', params.categoria);
    if (params?.es_novato !== undefined) query.append('es_novato', String(params.es_novato));
    return api.get<{ results: Deportista[]; count: number } | Deportista[]>(`/deportistas/?${query.toString()}`);
  },
  getById: (id: number) => api.get<Deportista>(`/deportistas/${id}/`),
  create: (data: { nombre: string; apellido: string; fecha_nacimiento: string }) =>
    api.post<Deportista>('/deportistas/', data),
  update: (id: number, data: Partial<Deportista>) =>
    api.patch<Deportista>(`/deportistas/${id}/`, data),
  toggleActivo: (id: number) => api.patch<Deportista>(`/deportistas/${id}/toggle_activo/`),
  setNovato: (id: number, action: 'asignar' | 'quitar') =>
    api.patch<Deportista>(`/deportistas/${id}/novato/`, { action }),
  getTiempos: (id: number, estilo?: string) => {
    const query = estilo ? `?estilo=${estilo}` : '';
    return api.get<Tiempo[]>(`/deportistas/${id}/tiempos/${query}`);
  },
  getPagosNovatos: () => api.get<PagoNovato[]>('/deportistas/pagos_novatos/'),
  getPagosNovatosBasico: () =>
    api.get<{ id: number; nombre: string; fecha_entrada_novato: string; tiempo_en_novato: string }[]>(
      '/deportistas/pagos_novatos_basico/'
    ),
  pagar: (id: number, data: { monto: number; metodo_pago?: string; notas?: string; numero_comprobante?: string; comprobante_imagen?: File | null }) => {
    const formData = new FormData();
    formData.append('monto', String(data.monto));
    if (data.metodo_pago) formData.append('metodo_pago', data.metodo_pago);
    if (data.notas) formData.append('notas', data.notas);
    if (data.numero_comprobante) formData.append('numero_comprobante', data.numero_comprobante);
    if (data.comprobante_imagen) formData.append('comprobante_imagen', data.comprobante_imagen);
    return api.post(`/deportistas/${id}/pagar/`, formData);
  },
};

export const tiempoService = {
  getAll: () => api.get<Tiempo[]>('/tiempos/'),
  create: (data: { Deportista: number; estilo: string; tiempo_segundos: number }) =>
    api.post<Tiempo>('/tiempos/', data),
  getHistorial: (deportistaId: number) =>
    api.get<Tiempo[]>(`/tiempos/historial/?deportista_id=${deportistaId}`),
};

export const configPagoService = {
  get: () => api.get<ConfigPago>('/config-pago/config/'),
  update: (data: { monto_mensual: number }) =>
    api.patch<ConfigPago>('/config-pago/config/', data),
};

export const pagoHistorialService = {
  getAll: () => api.get<PagoHistorial[]>('/pagos/'),
  getByDeportista: (deportistaId: number) =>
    api.get<PagoHistorial[]>(`/pagos/por_deportista/?deportista_id=${deportistaId}`),
  create: (data: { Deportista: number; monto: number; metodo_pago?: string; notas?: string }) =>
    api.post<PagoHistorial>('/pagos/', data),
};

export default api;