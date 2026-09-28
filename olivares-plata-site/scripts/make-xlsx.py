"""Builds the two Excel templates (src/assets/templates/) and, with --fixtures, the test fixtures (test/fixtures/).
Run from the project root: python3 scripts/make-xlsx.py [--fixtures]
"""
import sys
import random
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

F = Font(name="Arial", size=10)
FB = Font(name="Arial", size=10, bold=True)
FH = Font(name="Arial", size=10, bold=True, color="FFFFFF")
HEAD = PatternFill("solid", fgColor="060A26")
INPUT = PatternFill("solid", fgColor="FFF6C8")


def style(ws, widths):
    for i, w in enumerate(widths):
        ws.column_dimensions[chr(65 + i)].width = w
    for row in ws.iter_rows():
        for c in row:
            if not c.font.bold:
                c.font = F
            c.alignment = Alignment(vertical="top", wrap_text=True)


def header(ws, row, cols):
    for j, v in enumerate(cols, 1):
        c = ws.cell(row=row, column=j, value=v)
        c.font = FH
        c.fill = HEAD


FICHA = [
    ("Título", "Encuesta Sonora | Julio 2026", "Opcional. Si se deja vacío: «Encuesta <Estado> | <Mes> <Año>»."),
    ("Estado", "Sonora", "Obligatorio."),
    ("Tema", "Electoral", "Electoral · Aprobación · Agenda pública"),
    ("Fecha de publicación", "2026-07-07", "Obligatorio. AAAA-MM-DD o dd/mm/aaaa."),
    ("Titular", "Morena encabeza la preferencia por partido con 32%.", "Frase principal que aparece arriba de las gráficas."),
    ("Fuente", "La Crónica de Hoy", "Medio o «Olivares Plata Consultores»."),
    ("Fecha de levantamiento", "", ""),
    ("Población objetivo", "", ""),
    ("Tamaño de muestra", "", "Número de entrevistas."),
    ("Margen de error", "", "Ej. 2.8 o 2.8%"),
    ("Nivel de confianza", "", "Ej. 95%"),
    ("Método", "", "Vivienda, telefónica, en línea…"),
    ("Patrocinador", "", ""),
    ("Registro ante autoridad electoral", "", "INE / IEEM, número de registro"),
    ("Informe PDF", "", "Enlace al PDF (opcional)."),
]


def ficha(wb, values=None):
    ws = wb.create_sheet("Ficha")
    header(ws, 1, ["Campo", "Valor", "Nota"])
    for i, (k, v, note) in enumerate(FICHA, 2):
        ws.cell(row=i, column=1, value=k).font = FB
        c = ws.cell(row=i, column=2, value=(values or {}).get(k, v))
        c.fill = INPUT
        ws.cell(row=i, column=3, value=note)
    style(ws, [32, 48, 52])


RES_COLS = ["Sección", "ID", "Pregunta", "Tipo", "Panel", "Base", "Opción", "Partido", "%", "Positiva", "Negativa", "Ns/Nc"]


def resultados(wb, rows):
    ws = wb.create_sheet("Resultados")
    header(ws, 1, RES_COLS)
    for i, r in enumerate(rows, 2):
        for j, v in enumerate(r, 1):
            ws.cell(row=i, column=j, value=v).fill = INPUT
    style(ws, [18, 12, 46, 12, 12, 16, 26, 10, 8, 9, 9, 8])
    ws.freeze_panes = "A2"


def instrucciones(wb, kind):
    ws = wb.active
    ws.title = "Instrucciones"
    lines = [
        ("Plantilla de encuesta · Olivares Plata", True), ("", False),
        ("Celdas amarillas = datos que usted llena. No cambie los nombres de las hojas ni de las columnas.", False), ("", False),
    ]
    if kind == "resultados":
        lines += [("1. Hoja «Ficha» (opcional): datos generales y ficha técnica. También se pueden escribir en el formulario de /admin.", False)]
        lines += [
            ("2. Hoja «Resultados»: una fila por opción de respuesta.", False),
            ("   · Escriba la Pregunta solo en la primera fila de cada pregunta; las filas siguientes se agrupan con ella.", False),
            ("   · %: número (32) o porcentaje de Excel (32%). Cada pregunta debe sumar ~100.", False),
            ("   · Partido: PAN, PRI, PVEM, PT, MC, Morena, Otro, Ninguno, No sabe. Da el color de la barra.", False),
            ("   · Panel: para careos o subgrupos (Careo 1, Careo 2… / Todos, Solo morenistas). Base: «26% de la muestra».", False),
            ("   · Opinión de personajes: deje % vacío y llene Positiva, Negativa y Ns/Nc.", False),
            ("   · Tipo (opcional): partidos, rechazo, careos, ranking, opinión, dividido. Vacío = automático.", False),
        ]
    else:
        lines += [
            ("2. Hoja «Datos»: una fila por entrevista, una columna por pregunta. Columna «Ponderador» opcional.", False),
            ("3. Hoja «Preguntas» (opcional): qué columnas graficar, con su texto, sección y tipo.", False),
            ("   El sitio calcula los porcentajes ponderados automáticamente.", False),
        ]
    lines += [("", False), ("Suba el archivo en /admin y complete el formulario «Datos de la encuesta». Nada se publica automáticamente: primero verá la vista previa.", False)]
    for i, (t, b) in enumerate(lines, 1):
        ws.cell(row=i, column=1, value=t).font = FB if b else F
    ws.column_dimensions["A"].width = 110


# ---- Sonora poll (La Crónica, 7 jul 2026), transcribed ----
SONORA = [["Preferencia electoral", "partido", "Si hoy hubiera elecciones para gobernador, ¿por cuál partido votaría usted?", "", "", "", "PAN", "PAN", .08]]
for label, v in [("PRI", .06), ("PVEM", .02), ("PT", .02), ("MC", .10), ("Morena", .32), ("Otro", .03), ("No sabe", .37)]:
    SONORA.append([None, "partido", None, None, None, None, label, label, v])   # fractions, as Excel "%" cells store them

first = True
for panel, mor, vals in [("Careo 1", "Lorenia Valles", [15, 7, 31, 31, 7, 9]), ("Careo 2", "Javier Lamarque", [19, 7, 30, 27, 8, 9]), ("Careo 3", "Celida López", [19, 7, 30, 25, 9, 10])]:
    names = [("Antonio Astiazarán", "PAN"), ("Ernesto Gándara", "PRI"), ("Luis D. Colosio Riojas", "MC"), (mor, "Morena"), ("No sabe", "No sabe"), ("Ninguno", "Ninguno")]
    for (nm, pt), v in zip(names, vals):
        SONORA.append([None, "careos", "Si se le presentaran estas opciones, ¿por cuál votaría usted para gobernador de Sonora?" if first else None,
                       "careos" if first else None, panel, None, nm, pt, v])
        first = False

SONORA.append([None, "rechazo", "¿Por cuál partido nunca votaría?", "rechazo", None, None, "PAN", "PAN", 8])
for label, v in [("PRI", 36), ("PVEM", 1), ("PT", 3), ("MC", 2), ("Morena", 22), ("Otro", 5), ("No sabe", 23)]:
    SONORA.append([None, "rechazo", None, None, None, None, label, label, v])

for i, (nm, v) in enumerate([("Lorenia Valles", 29), ("Javier Lamarque", 22), ("Celida López", 12), ("Ninguno", 24), ("No sabe", 14)]):
    SONORA.append(["Candidaturas" if i == 0 else None, "morena", "De las siguientes personas, ¿a quién escogería para la candidatura de Morena a gobernador?" if i == 0 else None,
                   None, "Todos", "100% de la muestra", nm, None, v])
for nm, v in [("Lorenia Valles", 39), ("Javier Lamarque", 31), ("Celida López", 11), ("Ninguno", 4), ("No sabe", 15)]:
    SONORA.append([None, "morena", None, None, "Solo morenistas", "26% de la muestra", nm, None, v])

op = [("Luis Donaldo Colosio Riojas", 54, 22, 25), ("Lorenia Valles", 34, 18, 48), ("Antonio Astiazarán", 42, 29, 30), ("Ernesto Gándara", 38, 33, 29),
      ("Javier Lamarque", 31, 26, 43), ("Demian Zepeda", 23, 30, 47), ("Celida López", 26, 40, 35), ("Lilly Téllez", 30, 46, 24)]
for i, (nm, a, b, c) in enumerate(op):
    SONORA.append([None, "opinion", "¿Su opinión de… es positiva o negativa?" if i == 0 else None, None, None, None, nm, None, None, a, b, c])

SONORA += [
    ["Gobierno y contexto", "aprobacion", "¿Usted aprueba o desaprueba la forma de gobernar de Alfonso Durazo?", "", "", "", "Aprueba", "", 50],
    [None, "aprobacion", None, None, None, None, "Desaprueba", None, 50],
    [None, "aprobacion", None, None, None, None, "No sabe", None, 19],   # printed misprint: sums 119%
    [None, "coordinacion", "En su opinión, ¿qué tan coordinados trabajan la presidenta Claudia Sheinbaum y el gobernador Alfonso Durazo?", None, None, None, "Muy / algo coordinados", None, 53],
    [None, "coordinacion", None, None, None, None, "Poco / nada coordinados", None, 34],
    [None, "coordinacion", None, None, None, None, "No sabe", None, 13],
    [None, "continuidad", "¿Usted qué prefiere: que siga gobernando Morena o que gobierne otro partido?", None, None, None, "Que siga Morena", None, 40],
    [None, "continuidad", None, None, None, None, "Que gobierne otro partido", None, 45],
    [None, "continuidad", None, None, None, None, "No sabe", None, 15],
    [None, "programas", "¿Usted o algún familiar recibe algún programa social del gobierno federal?", None, None, None, "Sí", None, 62],
    [None, "programas", None, None, None, None, "No", None, 38],
]


def save(wb, path):
    wb.save(path)
    print("wrote", path)


# 1) Template: tabla de resultados (two example questions)
wb = Workbook(); instrucciones(wb, "resultados"); ficha(wb); resultados(wb, SONORA[:8] + SONORA[-2:])
save(wb, "src/assets/templates/plantilla-tabla-de-resultados.xlsx")

# 2) Template: base de entrevistas, the team's recurring format (BASE_TEL_<ESTADO>_<MES><AÑO>.xlsx)
wb = Workbook()
ws = wb.active; ws.title = "Instrucciones"
BASE_LINES = [
    ("Plantilla · Base de entrevistas · Olivares Plata", True), ("", False),
    ("Una fila por entrevista; las respuestas van como códigos numéricos. El sitio calcula los porcentajes ponderados.", False),
    ("Nombre del archivo: BASE_<MÉTODO>_<ESTADO>_<MES><AÑO>.xlsx, por ejemplo BASE_TEL_SLP_SEP2026.xlsx (el sitio lee método, estado y mes).", False), ("", False),
    ("Columnas (el sitio las reconoce por su nombre):", True),
    ("   FOLIO: número de entrevista (no se grafica).", False),
    ("   FECHA: fecha de la entrevista (da el periodo de levantamiento).", False),
    ("   MUNICIPIO, SEXO (1 = Hombre, 2 = Mujer), EDAD: perfil de la muestra.", False),
    ("   P1, P2, P3…: una columna por pregunta, con el código de la respuesta.", False),
    ("   P3A, P3B, P3C: reactivos de una misma pregunta (se grafican juntos).", False),
    ("   P1_COD: versión codificada de una pregunta abierta (P1 lleva el texto de la respuesta).", False),
    ("   E, F…: columnas de clasificación después de la última pregunta (perfil de la muestra).", False),
    ("   POND: ponderador.", False),
    ("   98 y 99 = No sabe / No contesta.", False),
    ("   No incluya teléfonos, nombres ni correos: no se usan y no deben compartirse.", False), ("", False),
    ("El texto de cada pregunta y el nombre de cada respuesta se escriben en el formulario de /admin, o se toman del cuestionario de Word (.docx) si lo sube junto con la base.", False),
    ("Suba el archivo en /admin y complete el formulario «Datos de la encuesta». Nada se publica automáticamente: primero verá la vista previa.", False),
]
for i, (t, bold) in enumerate(BASE_LINES, 1):
    ws.cell(row=i, column=1, value=t).font = FB if bold else F
ws.column_dimensions["A"].width = 120
from datetime import date
ws = wb.create_sheet("Datos")
BASE_COLS = ["FOLIO", "FECHA", "MUNICIPIO", "SEXO", "EDAD", "P1", "P1_COD", "P2", "P3A", "P3B", "P3C", "P4", "E", "F", "POND"]
header(ws, 1, BASE_COLS)
BASE_ROWS = [
    [1, date(2026, 9, 2), "SAN LUIS POTOSI", 2, 34, "La inseguridad", 1, 1, 1, 2, 2, 3, 3, 2, 1.04],
    [2, date(2026, 9, 2), "SOLEDAD", 1, 51, "Falta de empleo", 2, 2, 2, 2, 3, 1, 4, 3, 0.96],
    [3, date(2026, 9, 3), "CIUDAD VALLES", 2, 27, "Los baches", 3, 1, 1, 1, 2, 2, 2, 1, 1.10],
    [4, date(2026, 9, 3), "MATEHUALA", 1, 63, "No sé", 99, 3, 2, 3, 3, 99, 5, 4, 0.92],
    [5, date(2026, 9, 4), "RIOVERDE", 2, 45, "Inseguridad", 1, 2, 1, 2, 1, 1, 3, 2, 1.01],
]
for i, r in enumerate(BASE_ROWS, 2):
    for j, v in enumerate(r, 1):
        c = ws.cell(row=i, column=j, value=v); c.fill = INPUT
        if isinstance(v, date): c.number_format = "dd/mm/yyyy"
style(ws, [8, 12, 18, 7, 7, 22, 9, 6, 6, 6, 6, 6, 5, 5, 8])
ws.freeze_panes = "A2"
save(wb, "src/assets/templates/plantilla-base-de-entrevistas.xlsx")

if "--fixtures" not in sys.argv:
    sys.exit(0)

# 3) Fixture: full Sonora poll in the aggregated format (misprint kept on purpose)
wb = Workbook(); instrucciones(wb, "resultados"); ficha(wb); resultados(wb, SONORA)
save(wb, "test/fixtures/prueba-resultados-sonora.xlsx")

# 4) Fixture: synthetic microdata, 1,200 interviews, clearly labelled PRUEBA
rng = random.Random(42)
wb = Workbook(); instrucciones(wb, "datos")
ficha(wb, {"Título": "PRUEBA · Datos sintéticos", "Estado": "Prueba", "Tema": "Electoral", "Fecha de publicación": "15/09/2026",
           "Titular": "Archivo de prueba generado para verificar el importador.", "Fuente": "Olivares Plata Consultores",
           "Tamaño de muestra": 1200, "Margen de error": 0.028, "Nivel de confianza": 0.95, "Método": "Vivienda (datos sintéticos)"})
ws = wb.create_sheet("Datos")
header(ws, 1, ["Folio", "Ponderador", "Sexo", "Edad", "P1_partido", "P2_aprobacion", "P3_programa", "P4_continuidad"])


def pick(opts):
    x, acc = rng.random(), 0
    for o, p in opts:
        acc += p
        if x < acc:
            return o
    return opts[-1][0]


for i in range(1200):
    ws.append([i + 1, round(rng.uniform(0.6, 1.5), 3), rng.choice(["Mujer", "Hombre"]), rng.randint(18, 85),
               pick([("Morena", .33), ("PAN", .12), ("MC", .11), ("PRI", .07), ("PVEM", .03), ("PT", .03), ("Otro", .03), ("No sabe", .28)]),
               pick([("Aprueba", .52), ("Desaprueba", .38), ("No sabe", .10)]),
               pick([("Sí", .58), ("No", .42)]),
               "" if rng.random() < .02 else pick([("Que siga el mismo partido", .41), ("Que gobierne otro partido", .46), ("No sabe", .13)])])
ws = wb.create_sheet("Preguntas"); header(ws, 1, ["Columna", "Pregunta", "Sección", "Tipo"])
for r in [["P1_partido", "Si hoy hubiera elecciones para gobernador, ¿por cuál partido votaría usted?", "Preferencia electoral", "partidos"],
          ["P2_aprobacion", "¿Usted aprueba o desaprueba la forma de gobernar del gobernador?", "Gobierno y contexto", ""],
          ["P3_programa", "¿Usted o algún familiar recibe algún programa social?", "Gobierno y contexto", ""],
          ["P4_continuidad", "¿Qué prefiere: que siga el mismo partido o que gobierne otro?", "Gobierno y contexto", ""]]:
    ws.append(r)
save(wb, "test/fixtures/prueba-microdatos.xlsx")

# 5) Fixture: broken file (missing Estado, bad date, text in %, unknown party)
wb = Workbook(); instrucciones(wb, "resultados")
ficha(wb, {"Estado": "", "Fecha de publicación": "julio 2026"})
resultados(wb, [["Preferencia", "p1", "¿Por quién votaría?", "", "", "", "PAN", "PAN", "ocho"],
                [None, "p1", None, None, None, None, "Partido Nuevo", "PNX", 20]])
save(wb, "test/fixtures/prueba-errores.xlsx")
