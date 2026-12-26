import io
from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from django.db.models import Sum, Count, Q, Prefetch
from django.db import models
from django.db.models.functions import TruncMonth
from django.utils import timezone
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side, numbers
from openpyxl.utils import get_column_letter
from weasyprint import HTML
from django.template.loader import render_to_string
from django.conf import settings


class ReporteService:
    """Servicio para generación de reportes de recaudación e inscripciones"""
    
    def __init__(self):
        from api.models import PagoHistorial, Deportista, Club, ParticipacionCompetencia, Evento, Tarifa
        self.PagoHistorial = PagoHistorial
        self.Deportista = Deportista
        self.Club = Club
        self.ParticipacionCompetencia = ParticipacionCompetencia
        self.Evento = Evento
        self.Tarifa = Tarifa
    
    # =====================================================
    # RECAUDACIÓN
    # =====================================================
    
    def _get_pagos_base(self, fecha_desde=None, fecha_hasta=None, club_id=None, metodo_pago=None, categoria=None, estado_pago=None):
        """Query base para pagos con filtros"""
        queryset = self.PagoHistorial.objects.filter(anulado=False).select_related(
            'Deportista__persona', 'Deportista__club', 'usuario'
        )
        
        if fecha_desde:
            queryset = queryset.filter(fecha_pago__date__gte=fecha_desde)
        if fecha_hasta:
            queryset = queryset.filter(fecha_pago__date__lte=fecha_hasta)
        if club_id:
            queryset = queryset.filter(Deportista__club_id=club_id)
        if metodo_pago:
            queryset = queryset.filter(metodo_pago=metodo_pago)
        if categoria:
            queryset = queryset.filter(Deportista__persona__fecha_nacimiento__isnull=False)
            # Filtrar por categoría calculada (requiere post-procesamiento o annotate complejo)
        if estado_pago:
            if estado_pago == 'PAGADO':
                queryset = queryset.filter(Deportista__estado_pago=True)
            elif estado_pago == 'MOROSO':
                queryset = queryset.filter(Deportista__estado_pago=False)
        
        return queryset
    
    def generar_recaudacion(self, fecha_desde=None, fecha_hasta=None, club_id=None, metodo_pago=None, categoria=None, estado_pago=None):
        """Genera reporte de recaudación con agregaciones"""
        from api.models import Tarifa
        
        pagos = self._get_pagos_base(fecha_desde, fecha_hasta, club_id, metodo_pago, categoria, estado_pago)
        tarifa = Tarifa.get_instance()
        
        # Totales generales
        total_general = pagos.aggregate(total=Sum('monto'))['total'] or Decimal('0')
        cantidad_general = pagos.count()
        
        # Por mes (últimos 12 meses)
        hace_12_meses = timezone.now() - timedelta(days=365)
        pagos_12m = pagos.filter(fecha_pago__gte=hace_12_meses)
        from datetime import timedelta as td, timezone as dt_tz
        tz_ecuador = dt_tz(td(hours=-5), '-05:00')
        por_mes = (
            pagos_12m.annotate(mes=TruncMonth('fecha_pago', tzinfo=tz_ecuador))
            .values('mes')
            .annotate(total=Sum('monto'), cantidad=Count('id'))
            .order_by('mes')
        )
        
        # Por método de pago
        por_metodo = (
            pagos.values('metodo_pago')
            .annotate(total=Sum('monto'), cantidad=Count('id'))
            .order_by('-total')
        )
        
        # Por club
        por_club = (
            pagos.values('Deportista__club__id', 'Deportista__club__nombre')
            .annotate(total=Sum('monto'), cantidad=Count('id'))
            .order_by('-total')
        )
        
        # Por categoría (calculado en Python por complejidad de edad)
        por_categoria = self._calcular_por_categoria(pagos)
        
        # Detalle de pagos (paginado en frontend)
        detalle = list(pagos.order_by('-fecha_pago').values(
            'id', 'Deportista__persona__nombre', 'Deportista__persona__apellido',
            'Deportista__club__nombre', 'monto', 'fecha_pago', 'mes_correspondiente',
            'metodo_pago', 'usuario__first_name', 'usuario__last_name'
        )[:1000])
        
        return {
            'resumen': {
                'total_general': str(total_general),
                'cantidad_general': cantidad_general,
                'tarifa_mensual': str(tarifa.monto_mensual) if tarifa else '0',
                'dia_limite_pagos': tarifa.dia_limite_pagos if tarifa else 10,
            },
            'por_mes': [
                {'mes': item['mes'].strftime('%Y-%m'), 'total': str(item['total']), 'cantidad': item['cantidad']}
                for item in por_mes
            ],
            'por_metodo': [
                {'metodo': item['metodo_pago'], 'total': str(item['total']), 'cantidad': item['cantidad']}
                for item in por_metodo
            ],
            'por_club': [
                {'club_id': item['Deportista__club__id'], 'club_nombre': item['Deportista__club__nombre'] or 'Sin club', 'total': str(item['total']), 'cantidad': item['cantidad']}
                for item in por_club
            ],
            'por_categoria': por_categoria,
            'detalle': detalle,
        }
    
    def _calcular_por_categoria(self, pagos):
        """Calcula totales por categoría de edad"""
        categorias = defaultdict(lambda: {'total': Decimal('0'), 'cantidad': 0})
        
        for pago in pagos.select_related('Deportista__persona'):
            dep = pago.Deportista
            edad = dep.get_edad()
            cat = dep.get_categoria()
            categorias[cat]['total'] += pago.monto
            categorias[cat]['cantidad'] += 1
        
        return [
            {'categoria': cat, 'total': str(data['total']), 'cantidad': data['cantidad']}
            for cat, data in sorted(categorias.items())
        ]
    
    def export_excel_recaudacion(self, fecha_desde=None, fecha_hasta=None, club_id=None, metodo_pago=None, categoria=None, estado_pago=None):
        """Exporta reporte de recaudación a Excel"""
        data = self.generar_recaudacion(fecha_desde, fecha_hasta, club_id, metodo_pago, categoria, estado_pago)
        wb = Workbook()
        
        # Estilos
        header_font = Font(bold=True, color='FFFFFF')
        header_fill = PatternFill(start_color='2C3E50', end_color='2C3E50', fill_type='solid')
        header_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        thin_border = Border(
            left=Side(style='thin'),
            right=Side(style='thin'),
            top=Side(style='thin'),
            bottom=Side(style='thin')
        )
        money_format = '#,##0.00'
        
        def style_header(ws, row, max_col):
            for col in range(1, max_col + 1):
                cell = ws.cell(row=row, column=col)
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = header_alignment
                cell.border = thin_border
        
        def style_data(ws, start_row, end_row, max_col):
            for row in range(start_row, end_row + 1):
                for col in range(1, max_col + 1):
                    cell = ws.cell(row=row, column=col)
                    cell.border = thin_border
                    cell.alignment = Alignment(vertical='center')
        
        # Hoja 1: Resumen
        ws1 = wb.active
        ws1.title = "Resumen"
        
        headers_resumen = ['Métrica', 'Valor']
        for col, h in enumerate(headers_resumen, 1):
            ws1.cell(row=1, column=col, value=h)
        style_header(ws1, 1, 2)
        
        resumen_data = [
            ('Total General', data['resumen']['total_general']),
            ('Cantidad de Pagos', data['resumen']['cantidad_general']),
            ('Tarifa Mensual', data['resumen']['tarifa_mensual']),
            ('Día Límite Pagos', data['resumen']['dia_limite_pagos']),
        ]
        for i, (metrica, valor) in enumerate(resumen_data, 2):
            ws1.cell(row=i, column=1, value=metrica)
            ws1.cell(row=i, column=2, value=valor)
        style_data(ws1, 2, len(resumen_data) + 1, 2)
        
        ws1.column_dimensions['A'].width = 30
        ws1.column_dimensions['B'].width = 20
        
        # Hoja 2: Por Mes
        ws2 = wb.create_sheet("Por Mes")
        headers_mes = ['Mes', 'Total', 'Cantidad']
        for col, h in enumerate(headers_mes, 1):
            ws2.cell(row=1, column=col, value=h)
        style_header(ws2, 1, 3)
        
        for i, item in enumerate(data['por_mes'], 2):
            ws2.cell(row=i, column=1, value=item['mes'])
            ws2.cell(row=i, column=2, value=Decimal(item['total']))
            ws2.cell(row=i, column=2).number_format = money_format
            ws2.cell(row=i, column=3, value=item['cantidad'])
        style_data(ws2, 2, len(data['por_mes']) + 1, 3)
        
        # Hoja 3: Por Método
        ws3 = wb.create_sheet("Por Método")
        headers_metodo = ['Método', 'Total', 'Cantidad']
        for col, h in enumerate(headers_metodo, 1):
            ws3.cell(row=1, column=col, value=h)
        style_header(ws3, 1, 3)
        
        for i, item in enumerate(data['por_metodo'], 2):
            ws3.cell(row=i, column=1, value=item['metodo'].capitalize())
            ws3.cell(row=i, column=2, value=Decimal(item['total']))
            ws3.cell(row=i, column=2).number_format = money_format
            ws3.cell(row=i, column=3, value=item['cantidad'])
        style_data(ws3, 2, len(data['por_metodo']) + 1, 3)
        
        # Hoja 4: Por Club
        ws4 = wb.create_sheet("Por Club")
        headers_club = ['Club', 'Total', 'Cantidad']
        for col, h in enumerate(headers_club, 1):
            ws4.cell(row=1, column=col, value=h)
        style_header(ws4, 1, 3)
        
        for i, item in enumerate(data['por_club'], 2):
            ws4.cell(row=i, column=1, value=item['club_nombre'])
            ws4.cell(row=i, column=2, value=Decimal(item['total']))
            ws4.cell(row=i, column=2).number_format = money_format
            ws4.cell(row=i, column=3, value=item['cantidad'])
        style_data(ws4, 2, len(data['por_club']) + 1, 3)
        
        # Hoja 5: Por Categoría
        ws5 = wb.create_sheet("Por Categoría")
        headers_cat = ['Categoría', 'Total', 'Cantidad']
        for col, h in enumerate(headers_cat, 1):
            ws5.cell(row=1, column=col, value=h)
        style_header(ws5, 1, 3)
        
        for i, item in enumerate(data['por_categoria'], 2):
            ws5.cell(row=i, column=1, value=item['categoria'])
            ws5.cell(row=i, column=2, value=Decimal(item['total']))
            ws5.cell(row=i, column=2).number_format = money_format
            ws5.cell(row=i, column=3, value=item['cantidad'])
        style_data(ws5, 2, len(data['por_categoria']) + 1, 3)
        
        # Hoja 6: Detalle
        ws6 = wb.create_sheet("Detalle")
        headers_det = ['ID', 'Deportista', 'Club', 'Monto', 'Fecha Pago', 'Mes', 'Método', 'Registrado por']
        for col, h in enumerate(headers_det, 1):
            ws6.cell(row=1, column=col, value=h)
        style_header(ws6, 1, 8)
        
        for i, item in enumerate(data['detalle'], 2):
            ws6.cell(row=i, column=1, value=item['id'])
            ws6.cell(row=i, column=2, value=f"{item['Deportista__persona__nombre']} {item['Deportista__persona__apellido']}")
            ws6.cell(row=i, column=3, value=item['Deportista__club__nombre'] or 'Sin club')
            ws6.cell(row=i, column=4, value=Decimal(str(item['monto'])))
            ws6.cell(row=i, column=4).number_format = money_format
            ws6.cell(row=i, column=5, value=item['fecha_pago'].strftime('%d/%m/%Y %H:%M') if item['fecha_pago'] else '')
            ws6.cell(row=i, column=6, value=item['mes_correspondiente'].strftime('%m/%Y') if item['mes_correspondiente'] else '')
            ws6.cell(row=i, column=7, value=item['metodo_pago'].capitalize())
            ws6.cell(row=i, column=8, value=f"{item['usuario__first_name'] or ''} {item['usuario__last_name'] or ''}".strip())
        style_data(ws6, 2, len(data['detalle']) + 1, 8)
        
        # Ajustar anchos
        for ws in [ws2, ws3, ws4, ws5]:
            ws.column_dimensions['A'].width = 18
            ws.column_dimensions['B'].width = 18
            ws.column_dimensions['C'].width = 15
        
        ws6.column_dimensions['A'].width = 10
        ws6.column_dimensions['B'].width = 30
        ws6.column_dimensions['C'].width = 25
        ws6.column_dimensions['D'].width = 15
        ws6.column_dimensions['E'].width = 20
        ws6.column_dimensions['F'].width = 12
        ws6.column_dimensions['G'].width = 15
        ws6.column_dimensions['H'].width = 25
        
        return wb
    
    def export_pdf_recaudacion(self, fecha_desde=None, fecha_hasta=None, club_id=None, metodo_pago=None, categoria=None, estado_pago=None):
        """Exporta reporte de recaudación a PDF usando WeasyPrint"""
        data = self.generar_recaudacion(fecha_desde, fecha_hasta, club_id, metodo_pago, categoria, estado_pago)
        
        context = {
            'data': data,
            'fecha_generacion': timezone.now().strftime('%d/%m/%Y %H:%M'),
            'filtros': {
                'fecha_desde': fecha_desde,
                'fecha_hasta': fecha_hasta,
                'club_id': club_id,
                'metodo_pago': metodo_pago,
                'categoria': categoria,
                'estado_pago': estado_pago,
            }
        }
        
        html_string = render_to_string('reportes/recaudacion_pdf.html', context)
        pdf_bytes = HTML(string=html_string).write_pdf()
        return pdf_bytes
    
    # =====================================================
    # INSCRIPCIONES
    # =====================================================
    
    def _get_inscripciones_base(self, fecha_desde=None, fecha_hasta=None, club_id=None, competencia_id=None, categoria=None, estado=None):
        queryset = self.ParticipacionCompetencia.objects.select_related(
            'evento', 'competencia', 'deportista__persona', 'deportista__club', 'registrado_por'
        ).all()
        
        if fecha_desde:
            queryset = queryset.filter(fecha_registro__date__gte=fecha_desde)
        if fecha_hasta:
            queryset = queryset.filter(fecha_registro__date__lte=fecha_hasta)
        if club_id:
            queryset = queryset.filter(deportista__club_id=club_id)
        if competencia_id:
            queryset = queryset.filter(models.Q(evento_id=competencia_id) | models.Q(competencia_id=competencia_id))
        if categoria:
            queryset = queryset.filter(deportista__persona__fecha_nacimiento__isnull=False)
        if estado:
            if estado == 'COMPLETADO':
                queryset = queryset.filter(completado=True)
            elif estado == 'DESQUALIFICADO':
                queryset = queryset.filter(descalificado=True)
            elif estado == 'PENDIENTE':
                queryset = queryset.filter(completado=False, descalificado=False)
        
        return queryset
    
    def generar_inscripciones(self, fecha_desde=None, fecha_hasta=None, club_id=None, competencia_id=None, categoria=None, estado=None):
        inscripciones = self._get_inscripciones_base(fecha_desde, fecha_hasta, club_id, competencia_id, categoria, estado)
        
        total_general = inscripciones.count()
        
        # Por evento (competencia)
        por_competencia = []
        agg = defaultdict(lambda: {'competencia_id': None, 'competencia_nombre': '', 'fecha_inicio': None, 'fecha_fin': None, 'total': 0})
        for ins in inscripciones.select_related('evento', 'competencia'):
            ref = ins.evento or ins.competencia
            if not ref:
                continue
            key = ('evento', ref.id) if ins.evento_id else ('competencia', ref.id)
            row = agg[key]
            row['competencia_id'] = ref.id
            row['competencia_nombre'] = ref.nombre
            row['fecha_inicio'] = ref.fecha_inicio
            row['fecha_fin'] = ref.fecha_fin
            row['total'] += 1
        por_competencia = sorted(agg.values(), key=lambda x: -x['total'])
        
        # Por club
        por_club = (
            inscripciones.values('deportista__club__id', 'deportista__club__nombre')
            .annotate(total=Count('id'))
            .order_by('-total')
        )
        
        # Por categoría
        por_categoria = defaultdict(lambda: {'total': 0})
        for ins in inscripciones.select_related('deportista'):
            cat = ins.deportista.get_categoria()
            por_categoria[cat]['total'] += 1
        
        # Por estado
        por_estado = {
            'completados': inscripciones.filter(completado=True).count(),
            'descalificados': inscripciones.filter(descalificado=True).count(),
            'pendientes': inscripciones.filter(completado=False, descalificado=False).count(),
        }
        
        # Detalle
        detalle = []
        for ins in inscripciones.order_by('-fecha_registro')[:1000]:
            ref = ins.evento or ins.competencia
            detalle.append({
                'id': ins.id,
                'competencia__nombre': ref.nombre if ref else '',
                'deportista__persona__nombre': ins.deportista.persona.nombre,
                'deportista__persona__apellido': ins.deportista.persona.apellido,
                'deportista__club__nombre': ins.deportista.club.nombre if ins.deportista.club_id else None,
                'prueba': ins.prueba,
                'estilo': ins.estilo,
                'distancia': ins.distancia,
                'tiempo_segundos': ins.tiempo_segundos,
                'posicion': ins.posicion,
                'eliminatoria': ins.eliminatoria,
                'completado': ins.completado,
                'descalificado': ins.descalificado,
                'fecha_registro': ins.fecha_registro,
            })
        
        return {
            'resumen': {
                'total_general': total_general,
                'completados': por_estado['completados'],
                'descalificados': por_estado['descalificados'],
                'pendientes': por_estado['pendientes'],
            },
            'por_competencia': por_competencia,
            'por_club': [
                {'club_id': item['deportista__club__id'], 'club_nombre': item['deportista__club__nombre'] or 'Sin club', 'total': item['total']}
                for item in por_club
            ],
            'por_categoria': [
                {'categoria': cat, 'total': data['total']}
                for cat, data in sorted(por_categoria.items())
            ],
            'por_estado': por_estado,
            'detalle': detalle,
        }
    
    def export_excel_inscripciones(self, fecha_desde=None, fecha_hasta=None, club_id=None, competencia_id=None, categoria=None, estado=None):
        data = self.generar_inscripciones(fecha_desde, fecha_hasta, club_id, competencia_id, categoria, estado)
        wb = Workbook()
        
        header_font = Font(bold=True, color='FFFFFF')
        header_fill = PatternFill(start_color='2C3E50', end_color='2C3E50', fill_type='solid')
        header_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        thin_border = Border(
            left=Side(style='thin'), right=Side(style='thin'),
            top=Side(style='thin'), bottom=Side(style='thin')
        )
        
        def style_header(ws, row, max_col):
            for col in range(1, max_col + 1):
                cell = ws.cell(row=row, column=col)
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = header_alignment
                cell.border = thin_border
        
        def style_data(ws, start_row, end_row, max_col):
            for row in range(start_row, end_row + 1):
                for col in range(1, max_col + 1):
                    cell = ws.cell(row=row, column=col)
                    cell.border = thin_border
                    cell.alignment = Alignment(vertical='center')
        
        # Hoja 1: Resumen
        ws1 = wb.active
        ws1.title = "Resumen"
        headers = ['Métrica', 'Valor']
        for col, h in enumerate(headers, 1):
            ws1.cell(row=1, column=col, value=h)
        style_header(ws1, 1, 2)
        
        for i, (k, v) in enumerate(data['resumen'].items(), 2):
            ws1.cell(row=i, column=1, value=k.replace('_', ' ').capitalize())
            ws1.cell(row=i, column=2, value=v)
        style_data(ws1, 2, len(data['resumen']) + 1, 2)
        ws1.column_dimensions['A'].width = 30
        ws1.column_dimensions['B'].width = 15
        
        # Hoja 2: Por Evento
        ws2 = wb.create_sheet("Por Evento")
        headers_c = ['Evento', 'Fecha Inicio', 'Fecha Fin', 'Total Inscripciones']
        for col, h in enumerate(headers_c, 1):
            ws2.cell(row=1, column=col, value=h)
        style_header(ws2, 1, 4)
        for i, item in enumerate(data['por_competencia'], 2):
            ws2.cell(row=i, column=1, value=item['competencia_nombre'])
            ws2.cell(row=i, column=2, value=item['fecha_inicio'].strftime('%d/%m/%Y') if item['fecha_inicio'] else '')
            ws2.cell(row=i, column=3, value=item['fecha_fin'].strftime('%d/%m/%Y') if item['fecha_fin'] else '')
            ws2.cell(row=i, column=4, value=item['total'])
        style_data(ws2, 2, len(data['por_competencia']) + 1, 4)
        
        # Hoja 3: Por Club
        ws3 = wb.create_sheet("Por Club")
        headers_cl = ['Club', 'Total Inscripciones']
        for col, h in enumerate(headers_cl, 1):
            ws3.cell(row=1, column=col, value=h)
        style_header(ws3, 1, 2)
        for i, item in enumerate(data['por_club'], 2):
            ws3.cell(row=i, column=1, value=item['club_nombre'])
            ws3.cell(row=i, column=2, value=item['total'])
        style_data(ws3, 2, len(data['por_club']) + 1, 2)
        
        # Hoja 4: Por Categoría
        ws4 = wb.create_sheet("Por Categoría")
        headers_cat = ['Categoría', 'Total']
        for col, h in enumerate(headers_cat, 1):
            ws4.cell(row=1, column=col, value=h)
        style_header(ws4, 1, 2)
        for i, item in enumerate(data['por_categoria'], 2):
            ws4.cell(row=i, column=1, value=item['categoria'])
            ws4.cell(row=i, column=2, value=item['total'])
        style_data(ws4, 2, len(data['por_categoria']) + 1, 2)
        
        # Hoja 5: Detalle
        ws5 = wb.create_sheet("Detalle")
        headers_d = ['ID', 'Evento', 'Deportista', 'Club', 'Prueba', 'Estilo', 'Distancia', 'Tiempo (s)', 'Posición', 'Eliminatoria', 'Completado', 'Descalificado', 'Fecha Registro']
        for col, h in enumerate(headers_d, 1):
            ws5.cell(row=1, column=col, value=h)
        style_header(ws5, 1, 13)
        for i, item in enumerate(data['detalle'], 2):
            ws5.cell(row=i, column=1, value=item['id'])
            ws5.cell(row=i, column=2, value=item['competencia__nombre'])
            ws5.cell(row=i, column=3, value=f"{item['deportista__persona__nombre']} {item['deportista__persona__apellido']}")
            ws5.cell(row=i, column=4, value=item['deportista__club__nombre'] or 'Sin club')
            ws5.cell(row=i, column=5, value=item['prueba'])
            ws5.cell(row=i, column=6, value=item['estilo'])
            ws5.cell(row=i, column=7, value=item['distancia'])
            ws5.cell(row=i, column=8, value=item['tiempo_segundos'])
            ws5.cell(row=i, column=9, value=item['posicion'])
            ws5.cell(row=i, column=10, value=item['eliminatoria'])
            ws5.cell(row=i, column=11, value='Sí' if item['completado'] else 'No')
            ws5.cell(row=i, column=12, value='Sí' if item['descalificado'] else 'No')
            ws5.cell(row=i, column=13, value=item['fecha_registro'].strftime('%d/%m/%Y %H:%M') if item['fecha_registro'] else '')
        style_data(ws5, 2, len(data['detalle']) + 1, 13)
        
        # Ajustar anchos
        for ws in [ws2, ws3, ws4]:
            ws.column_dimensions['A'].width = 35
            ws.column_dimensions['B'].width = 18
        
        ws5.column_dimensions['A'].width = 8
        ws5.column_dimensions['B'].width = 25
        ws5.column_dimensions['C'].width = 30
        ws5.column_dimensions['D'].width = 20
        ws5.column_dimensions['E'].width = 25
        ws5.column_dimensions['F'].width = 12
        ws5.column_dimensions['G'].width = 12
        ws5.column_dimensions['H'].width = 12
        ws5.column_dimensions['I'].width = 10
        ws5.column_dimensions['J'].width = 12
        ws5.column_dimensions['K'].width = 12
        ws5.column_dimensions['L'].width = 12
        ws5.column_dimensions['M'].width = 20

        return wb

    # =====================================================
    # ASISTENCIA
    # =====================================================

    def _get_asistencia_base(self, fecha_desde=None, fecha_hasta=None, club_id=None):
        from api.models import Asistencia
        queryset = Asistencia.objects.select_related(
            'deportista__persona', 'deportista__club', 'horario', 'registrado_por'
        ).all()
        if fecha_desde:
            queryset = queryset.filter(fecha__gte=fecha_desde)
        if fecha_hasta:
            queryset = queryset.filter(fecha__lte=fecha_hasta)
        if club_id:
            queryset = queryset.filter(deportista__club_id=club_id)
        return queryset

    def generar_asistencia(self, fecha_desde=None, fecha_hasta=None, club_id=None):
        asistencias = self._get_asistencia_base(fecha_desde, fecha_hasta, club_id)
        total = asistencias.count()
        presentes = asistencias.filter(presente=True).count()
        ausentes = total - presentes
        porcentaje = round((presentes / total) * 100) if total else 0

        por_dia_qs = (
            asistencias.values('fecha')
            .annotate(
                total=Count('id'),
                presentes=Count('id', filter=Q(presente=True)),
            )
            .order_by('fecha')
        )
        por_dia = []
        for item in por_dia_qs:
            t = item['total']
            p = item['presentes']
            por_dia.append({
                'fecha': item['fecha'].strftime('%Y-%m-%d') if item['fecha'] else '',
                'total': t,
                'presentes': p,
                'ausentes': t - p,
                'porcentaje': round((p / t) * 100) if t else 0,
            })

        por_club_qs = (
            asistencias.values('deportista__club__id', 'deportista__club__nombre')
            .annotate(
                total=Count('id'),
                presentes=Count('id', filter=Q(presente=True)),
            )
            .order_by('-total')
        )
        por_club = []
        for item in por_club_qs:
            t = item['total']
            p = item['presentes']
            por_club.append({
                'club_id': item['deportista__club__id'],
                'club_nombre': item['deportista__club__nombre'] or 'Sin club',
                'total': t,
                'presentes': p,
                'ausentes': t - p,
                'porcentaje': round((p / t) * 100) if t else 0,
            })

        detalle = list(asistencias.order_by('-fecha', 'horario__hora', 'deportista__persona__apellido').values(
            'id', 'fecha', 'presente', 'observaciones',
            'horario__hora', 'horario__etiqueta',
            'deportista__persona__nombre', 'deportista__persona__apellido',
            'deportista__club__nombre',
            'registrado_por__first_name', 'registrado_por__last_name',
        )[:1000])

        return {
            'resumen': {
                'total_registros': total,
                'presentes': presentes,
                'ausentes': ausentes,
                'porcentaje': porcentaje,
            },
            'por_dia': por_dia,
            'por_club': por_club,
            'detalle': detalle,
        }

    def export_excel_asistencia(self, fecha_desde=None, fecha_hasta=None, club_id=None):
        data = self.generar_asistencia(fecha_desde, fecha_hasta, club_id)
        wb = Workbook()

        header_font = Font(bold=True, color='FFFFFF')
        header_fill = PatternFill(start_color='2C3E50', end_color='2C3E50', fill_type='solid')
        header_alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        thin_border = Border(
            left=Side(style='thin'), right=Side(style='thin'),
            top=Side(style='thin'), bottom=Side(style='thin')
        )

        def style_header(ws, row, max_col):
            for col in range(1, max_col + 1):
                cell = ws.cell(row=row, column=col)
                cell.font = header_font
                cell.fill = header_fill
                cell.alignment = header_alignment
                cell.border = thin_border

        def style_data(ws, start_row, end_row, max_col):
            for row in range(start_row, end_row + 1):
                for col in range(1, max_col + 1):
                    cell = ws.cell(row=row, column=col)
                    cell.border = thin_border
                    cell.alignment = Alignment(vertical='center')

        ws1 = wb.active
        ws1.title = "Resumen"
        headers = ['Métrica', 'Valor']
        for col, h in enumerate(headers, 1):
            ws1.cell(row=1, column=col, value=h)
        style_header(ws1, 1, 2)
        resumen_rows = [
            ('Total registros', data['resumen']['total_registros']),
            ('Presentes', data['resumen']['presentes']),
            ('Ausentes', data['resumen']['ausentes']),
            ('Asistencia %', f"{data['resumen']['porcentaje']}%"),
        ]
        for i, (k, v) in enumerate(resumen_rows, 2):
            ws1.cell(row=i, column=1, value=k)
            ws1.cell(row=i, column=2, value=v)
        style_data(ws1, 2, len(resumen_rows) + 1, 2)
        ws1.column_dimensions['A'].width = 25
        ws1.column_dimensions['B'].width = 15

        ws2 = wb.create_sheet("Por Día")
        headers_d = ['Fecha', 'Total', 'Presentes', 'Ausentes', '% Asistencia']
        for col, h in enumerate(headers_d, 1):
            ws2.cell(row=1, column=col, value=h)
        style_header(ws2, 1, 5)
        for i, item in enumerate(data['por_dia'], 2):
            ws2.cell(row=i, column=1, value=item['fecha'])
            ws2.cell(row=i, column=2, value=item['total'])
            ws2.cell(row=i, column=3, value=item['presentes'])
            ws2.cell(row=i, column=4, value=item['ausentes'])
            ws2.cell(row=i, column=5, value=item['porcentaje'])
        style_data(ws2, 2, len(data['por_dia']) + 1, 5)
        for c, w in [('A', 14), ('B', 10), ('C', 12), ('D', 12), ('E', 12)]:
            ws2.column_dimensions[c].width = w

        ws3 = wb.create_sheet("Por Club")
        headers_c = ['Club', 'Total', 'Presentes', 'Ausentes', '% Asistencia']
        for col, h in enumerate(headers_c, 1):
            ws3.cell(row=1, column=col, value=h)
        style_header(ws3, 1, 5)
        for i, item in enumerate(data['por_club'], 2):
            ws3.cell(row=i, column=1, value=item['club_nombre'])
            ws3.cell(row=i, column=2, value=item['total'])
            ws3.cell(row=i, column=3, value=item['presentes'])
            ws3.cell(row=i, column=4, value=item['ausentes'])
            ws3.cell(row=i, column=5, value=item['porcentaje'])
        style_data(ws3, 2, len(data['por_club']) + 1, 5)
        ws3.column_dimensions['A'].width = 30
        for c in ['B', 'C', 'D', 'E']:
            ws3.column_dimensions[c].width = 12

        ws4 = wb.create_sheet("Detalle")
        headers_det = ['Fecha', 'Horario', 'Deportista', 'Club', 'Estado', 'Observaciones', 'Registrado por']
        for col, h in enumerate(headers_det, 1):
            ws4.cell(row=1, column=col, value=h)
        style_header(ws4, 1, 7)
        for i, item in enumerate(data['detalle'], 2):
            hora = item['horario__hora'].strftime('%H:%M') if item['horario__hora'] else ''
            etiqueta = item['horario__etiqueta'] or ''
            horario = f"{hora} {etiqueta}".strip()
            ws4.cell(row=i, column=1, value=item['fecha'].strftime('%d/%m/%Y') if item['fecha'] else '')
            ws4.cell(row=i, column=2, value=horario)
            ws4.cell(row=i, column=3, value=f"{item['deportista__persona__nombre']} {item['deportista__persona__apellido']}")
            ws4.cell(row=i, column=4, value=item['deportista__club__nombre'] or 'Sin club')
            ws4.cell(row=i, column=5, value='Presente' if item['presente'] else 'Ausente')
            ws4.cell(row=i, column=6, value=item['observaciones'] or '')
            ws4.cell(row=i, column=7, value=f"{item['registrado_por__first_name'] or ''} {item['registrado_por__last_name'] or ''}".strip())
        style_data(ws4, 2, len(data['detalle']) + 1, 7)
        for c, w in [('A', 14), ('B', 16), ('C', 30), ('D', 24), ('E', 12), ('F', 30), ('G', 24)]:
            ws4.column_dimensions[c].width = w

        return wb

    def export_pdf_asistencia(self, fecha_desde=None, fecha_hasta=None, club_id=None):
        data = self.generar_asistencia(fecha_desde, fecha_hasta, club_id)
        context = {
            'data': data,
            'fecha_generacion': timezone.now().strftime('%d/%m/%Y %H:%M'),
            'filtros': {
                'fecha_desde': fecha_desde,
                'fecha_hasta': fecha_hasta,
                'club_id': club_id,
            }
        }
        html_string = render_to_string('reportes/asistencia_pdf.html', context)
        return HTML(string=html_string).write_pdf()
    
    def export_pdf_inscripciones(self, fecha_desde=None, fecha_hasta=None, club_id=None, competencia_id=None, categoria=None, estado=None):
        from collections import defaultdict
        data = self.generar_inscripciones(fecha_desde, fecha_hasta, club_id, competencia_id, categoria, estado)
        
        context = {
            'data': data,
            'fecha_generacion': timezone.now().strftime('%d/%m/%Y %H:%M'),
            'filtros': {
                'fecha_desde': fecha_desde,
                'fecha_hasta': fecha_hasta,
                'club_id': club_id,
                'competencia_id': competencia_id,
                'categoria': categoria,
                'estado': estado,
            }
        }
        
        html_string = render_to_string('reportes/inscripciones_pdf.html', context)
        pdf_bytes = HTML(string=html_string).write_pdf()
        return pdf_bytes