interface ColorBadgeProps {
  porcentaje: number;
  showPercentage?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function ColorBadge({ porcentaje, showPercentage = true, size = 'md' }: ColorBadgeProps) {
  const getColorClass = (p: number) => {
    if (p >= 90) return 'bg-blue-100 text-blue-800';
    if (p >= 60) return 'bg-green-100 text-green-800';
    return 'bg-red-100 text-red-800';
  };

  const getIcon = (p: number) => {
    if (p >= 90) return '🔵';
    if (p >= 60) return '🟢';
    return '🔴';
  };

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-sm',
    lg: 'px-3 py-1.5 text-base',
  };

  return (
    <span className={`inline-flex items-center gap-1 font-medium rounded-full ${getColorClass(porcentaje)} ${sizeClasses[size]}`}>
      <span className="text-[0.9em]">{getIcon(porcentaje)}</span>
      {showPercentage && <span>{porcentaje}%</span>}
    </span>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function getAsistenciaColor(porcentaje: number): string {
  if (porcentaje >= 90) return 'bg-blue-100 text-blue-800';
  if (porcentaje >= 60) return 'bg-green-100 text-green-800';
  return 'bg-red-100 text-red-800';
}

// eslint-disable-next-line react-refresh/only-export-components
export function getAsistenciaIcon(porcentaje: number): string {
  if (porcentaje >= 90) return '🔵';
  if (porcentaje >= 60) return '🟢';
  return '🔴';
}