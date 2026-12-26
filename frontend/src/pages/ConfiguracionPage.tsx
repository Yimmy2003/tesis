import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConfigTarifaSection } from './ConfigTarifaSection';
import { HorariosSection } from './HorariosSection';

type Tab = 'tarifa' | 'horarios';

const TABS: { id: Tab; label: string }[] = [
  { id: 'tarifa', label: 'Tarifa' },
  { id: 'horarios', label: 'Horarios' },
];

export function ConfiguracionPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: Tab = searchParams.get('tab') === 'horarios' ? 'horarios' : 'tarifa';

  // Cada sección queda montada desde su primera visita: al volver a la pestaña
  // el usuario no pierde lo que ya había tipeado, sin recargar la página.
  const [montadas, setMontadas] = useState<Record<Tab, boolean>>({
    tarifa: activeTab === 'tarifa',
    horarios: activeTab === 'horarios',
  });

  const seleccionar = (tab: Tab) => {
    setMontadas((prev) => {
      if (prev[tab]) return prev;
      return {
        tarifa: tab === 'tarifa' ? true : prev.tarifa,
        horarios: tab === 'horarios' ? true : prev.horarios,
      };
    });
    setSearchParams(tab === 'tarifa' ? {} : { tab });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Configuración del Sistema</h1>
        <p className="text-sm text-slate-500 mt-1">
          Parámetros generales de la plataforma: tarifa y horarios de entrenamiento.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Secciones de configuración"
        className="flex bg-slate-100 rounded-lg p-1 max-w-md"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={activeTab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => seleccionar(t.id)}
            className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-colors ${
              activeTab === t.id
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div
        id="panel-tarifa"
        role="tabpanel"
        aria-labelledby="tab-tarifa"
        className={activeTab === 'tarifa' ? 'block' : 'hidden'}
      >
        {montadas.tarifa && <ConfigTarifaSection />}
      </div>

      <div
        id="panel-horarios"
        role="tabpanel"
        aria-labelledby="tab-horarios"
        className={activeTab === 'horarios' ? 'block' : 'hidden'}
      >
        {montadas.horarios && <HorariosSection />}
      </div>
    </div>
  );
}