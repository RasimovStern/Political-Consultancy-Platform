# Generates test/fixtures/prueba-cuestionario.docx: a synthetic questionnaire in the layout the
# firm uses, matching test/fixtures/prueba-BASE_TEL_SLP_SEP2026.xlsx (scripts/make-base-cruda.mjs).
# Word list numbering for questions, options «1. Aprueba  2. Desaprueba», legend codes «(4=Otro; 99=NS/NC)»
# (4 collides with an option on purpose), a battery as «a. …» lines and one as a Word list with
# answer boxes, lettered filter/classification questions, and fieldwork items after «MUCHAS GRACIAS».
# Run: python3 scripts/make-cuestionario.py   (standard library only)
import zipfile
from xml.sax.saxutils import escape

Q, ITEMS = 1, 2          # numId for questions, numId for a battery listed with Word numbering


def para(text, num=None):
    runs = []
    for i, part in enumerate(text.split("\t")):
        if i:
            runs.append("<w:r><w:tab/></w:r>")
        if part:
            runs.append(f'<w:r><w:t xml:space="preserve">{escape(part)}</w:t></w:r>')
    ppr = f'<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="{num}"/></w:numPr></w:pPr>' if num else ""
    return f"<w:p>{ppr}{''.join(runs)}</w:p>"


body = [
    para("ESTUDIO DE OPINIÓN, SLP, SEPT 2026"),
    para("Tipo: Telefónica I__2__I\tFolio:______"),
    para("Hola, estamos haciendo una encuesta para el periódico EL SOL DE PRUEBA sobre diversos temas del Estado."),
    para("A. Hora de inicio de la entrevista:  I___I___I"),
    para("B. FILTRO ¿Tiene credencial para votar vigente en el estado?"),
    para("\t1. Sí tiene >>> CONTINUAR"),
    para("\t2. No tiene >>> SUSPENDER"),
    para("C. ¿Qué edad tiene usted? (ANOTAR DIRECTO):  I___I___I"),
    para("D. SEXO (ANOTAR SIN PREGUNTAR)"),
    para("\t1) Masculino\t2) Femenino\t\tI___I"),
    para("En su opinión, ¿cuál es el principal problema del estado hoy en día? (ANOTAR) ________________", Q),
    para("¿Usted aprueba o desaprueba la forma de gobernar del gobernador?", Q),
    para("   1. Aprueba\t2. Desaprueba\t3. NS/NC\tI___I"),
    para("¿La situación del estado es mejor o peor que hace un año?", Q),
    para("   1. Mucho mejor\t2. Mejor\t3. Peor\t4. Mucho peor\tI___I"),
    para("¿Qué tanto confía usted en…? (1=Mucho; 2=Poco; 3=Nada)", Q),
    para("a. El gobernador\t\tI___I"),
    para("b. Los diputados locales\t\tI___I"),
    para("c. La policía estatal\t\tI___I"),
    para("Si hoy fueran las elecciones, ¿por quién votaría usted? (LEER Y ROTAR) (4=Otro; 99=NS/NC)", Q),
    para("1. Ana López, PAN"),
    para("2. Luis Pérez, Morena"),
    para("3. Rosa Díaz, MC"),
    para("4. Juan Soto, Partido Verde\tI___I"),
    para("¿Cuál es su opinión de las siguientes personas, positiva o negativa? (1=Positiva; 2=Negativa; 3=NS/NC)", Q),
    para("Ana López\t\tI___I", ITEMS),
    para("Luis Pérez\t\tI___I", ITEMS),
    para("Rosa Díaz\t\tI___I", ITEMS),
    para("Juan Soto\t\tI___I", ITEMS),
    para("¿Usted aprueba o desaprueba la forma de gobernar de la presidenta?", Q),
    para("   1. Aprueba\t2. Desaprueba\t3. NS/NC\tI___I"),
    para("E. ¿Hasta qué grado de educación estudió? (LEER)"),
    para("1. Ninguno\t\t4. Preparatoria"),
    para("2. Primaria\t5. Universidad"),
    para("3. Secundaria\t6. Posgrado\tI___I"),
    para("F. ¿Se describiría como perteneciendo a la clase...? (LEER)"),
    para("1. Alta\t\t3. Media\t5. Baja"),
    para("2. Media alta\t4. Media baja\tI___I"),
    para("MUCHAS GRACIAS, ESO ES TODO"),
    para("INTENTREV: ¿Qué tan interesada estuvo la persona durante la entrevista?"),
    para("1. Muy interesada\t2. Algo interesada\tI___I"),
]

W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
document = f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document {W}><w:body>{"".join(body)}</w:body></w:document>'
numbering = (f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:numbering {W}>'
             '<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl></w:abstractNum>'
             '<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%1)"/></w:lvl></w:abstractNum>'
             '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num></w:numbering>')
ct = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
      '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>')
rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
doc_rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>')

with zipfile.ZipFile("test/fixtures/prueba-cuestionario.docx", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", ct)
    z.writestr("_rels/.rels", rels)
    z.writestr("word/_rels/document.xml.rels", doc_rels)
    z.writestr("word/document.xml", document)
    z.writestr("word/numbering.xml", numbering)
print("test/fixtures/prueba-cuestionario.docx")
