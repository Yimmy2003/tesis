import type { CartaJustificacionData } from '../../types';

interface CartaPreviewProps {
  data: CartaJustificacionData;
}

function formatearFecha(fecha: string): string {
  if (!fecha) return '______';
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  const [anio, mes, dia] = fecha.split('-');
  return `${parseInt(dia)} de ${meses[parseInt(mes) - 1]} de ${anio}`;
}

export function CartaPreview({ data }: CartaPreviewProps) {
  const { deportista, institucion, nombreEvento, ciudad, fechaInicio, fechaFin, responsable, cargo, fechaEmision } = data;

  return (
    <div
      id="carta-preview"
      style={{
        fontFamily: '"Times New Roman", Times, serif',
        fontSize: '14px',
        lineHeight: '1.6',
        color: '#000',
        padding: '40px',
        backgroundColor: '#fff',
        maxWidth: '216mm',
        margin: '0 auto',
      }}
    >
      {/* Encabezado con logo y fecha */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '30px' }}>
        {/* Logo del club - izquierda */}
        {deportista.club_info?.logo_url ? (
          <div>
            <img
              src={deportista.club_info.logo_url}
              alt={`Logo ${deportista.club_info?.nombre}`}
              style={{ maxWidth: '80px', maxHeight: '80px', objectFit: 'contain' }}
            />
          </div>
        ) : (
          <div></div>
        )}
        
        {/* Fecha - derecha */}
        <div style={{ textAlign: 'right' }}>
          <p style={{ margin: 0 }}>Manta, {formatearFecha(fechaEmision)}</p>
        </div>
      </div>

      {/* Saludo */}
      <div style={{ marginBottom: '20px' }}>
        <p>Estimado(a) Señores(a) {institucion || '______'}:</p>
      </div>

      {/* Cuerpo de la carta */}
      <div style={{ marginBottom: '20px', textAlign: 'justify' }}>
        <p style={{ textIndent: '1.5cm', margin: '0 0 10px 0' }}>
          Por medio de la presente, me dirijo a usted de la manera más respetuosa para
          solicitar la justificación de la inasistencia del/la deportista que a continuación
          se detalla:
        </p>

        {/* Datos del deportista */}
        <div style={{ 
          margin: '15px 0', 
          padding: '10px 20px',
          borderLeft: '3px solid #333',
          backgroundColor: '#f9f9f9'
        }}>
          <p style={{ margin: '5px 0' }}><strong>Nombre:</strong> {deportista.nombre} {deportista.apellido}</p>
          <p style={{ margin: '5px 0' }}><strong>Club:</strong> {deportista.club_info?.nombre || '______'}</p>
          <p style={{ margin: '5px 0' }}><strong>Categoría:</strong> {deportista.categoria}</p>
        </div>

        <p style={{ textIndent: '1.5cm', margin: '10px 0' }}>
          Dicha ausencia se debe a su participación en la competencia oficial de natación
          "<strong>{nombreEvento || '______'}</strong>", que se llevará a cabo en la ciudad de
          <strong> {ciudad || '______'}</strong> del <strong>{formatearFecha(fechaInicio)}</strong> al
          <strong> {formatearFecha(fechaFin)}</strong>.
        </p>

        <p style={{ textIndent: '1.5cm', margin: '10px 0' }}>
          Agradeciendo de antemano su atención y comprensión, quedo a disposición
          para cualquier consulta que considere necesaria.
        </p>
      </div>

      {/* Despedida */}
      <div style={{ marginTop: '40px', textAlign: 'center' }}>
        <p style={{ margin: '0 0 5px 0' }}>Atentamente,</p>
        <div style={{ marginTop: '50px' }}>
          <p style={{ margin: '0', fontWeight: 'bold' }}>{responsable || '______'}</p>
          <p style={{ margin: '5px 0 0 0' }}>{cargo || '______'}</p>
          <p style={{ margin: '5px 0 0 0' }}>{deportista.club_info?.nombre || '______'}</p>
        </div>
      </div>
    </div>
  );
}
