import json
import uuid
from datetime import datetime
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parents[2]
f = ROOT / "202605_Oporto" / "Vacaciones_Oporto.xlsx"
out = Path(__file__).resolve().parents[1] / "js" / "demo-oporto.json"

wb = openpyxl.load_workbook(f, data_only=True)


def d(v):
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%d")
    return None


fi, ff = d(wb["Consolidado"]["C2"].value), d(wb["Consolidado"]["C3"].value)
etapa_id = "oporto"
etapas = [
    {
        "id": etapa_id,
        "nombre": "Oporto y alrededores",
        "fechaInicio": fi,
        "fechaFin": ff,
        "color": "#2563eb",
        "resumen": "Fin de semana: centro, Gaia y Foz",
    }
]
fr_map = {"Mañana": "mañana", "Mediodía": "mediodía", "Tarde": "tarde", "Noche": "noche"}
elementos = []
ws = wb["Actividades"]
for r in range(5, 35):
    fecha = d(ws.cell(r, 2).value)
    tit = ws.cell(r, 3).value
    if not (fecha and tit):
        continue
    fr = fr_map.get(ws.cell(r, 8).value, "tarde")
    enlaces = []
    for u in [ws.cell(r, 6).value, ws.cell(r, 7).value]:
        if isinstance(u, str) and u.startswith("http"):
            enlaces.append(
                {
                    "etiqueta": "Enlace",
                    "url": u,
                    "clase": "mapa" if "maps" in u else "web",
                }
            )
    elementos.append(
        {
            "id": str(uuid.uuid4()),
            "tipo": "comida" if str(tit) in ("Comida", "Cena") or "Cena" in str(tit) else "actividad",
            "estado": "planificado",
            "etapaId": etapa_id,
            "fecha": fecha,
            "franja": fr,
            "titulo": str(tit),
            "descripcion": ws.cell(r, 4).value or None,
            "ubicacion": ws.cell(r, 5).value,
            "coste": float(ws.cell(r, 9).value or 0),
            "unidadCoste": "pp",
            "notas": ws.cell(r, 11).value,
            "enlaces": enlaces,
        }
    )
for r in range(5, 12):
    t = ws.cell(r, 14).value
    if t:
        elementos.append(
            {
                "id": str(uuid.uuid4()),
                "tipo": "actividad",
                "estado": "idea",
                "etapaId": etapa_id,
                "titulo": str(t),
                "descripcion": ws.cell(r, 15).value,
                "ubicacion": ws.cell(r, 16).value,
                "notas": ws.cell(r, 19).value,
                "coste": 0,
                "unidadCoste": "pp",
                "enlaces": [],
            }
        )
wt = wb["Transporte"]
for r in (5, 6):
    fecha = d(wt.cell(r, 2).value)
    if fecha:
        e, lleg = wt.cell(r, 5).value, wt.cell(r, 6).value
        elementos.append(
            {
                "id": str(uuid.uuid4()),
                "tipo": "transporte",
                "estado": "reservado",
                "etapaId": etapa_id,
                "fecha": fecha,
                "titulo": f"{wt.cell(r, 3).value} → {wt.cell(r, 4).value}",
                "origen": wt.cell(r, 3).value,
                "destino": wt.cell(r, 4).value,
                "medio": wt.cell(r, 7).value,
                "hora": e.strftime("%H:%M") if isinstance(e, datetime) else None,
                "horaFin": lleg.strftime("%H:%M") if isinstance(lleg, datetime) else None,
                "coste": float(wt.cell(r, 8).value or 0),
                "unidadCoste": "pp",
                "enlaces": [],
            }
        )
wa = wb["Alojamiento"]
if wa["D3"].value:
    elementos.append(
        {
            "id": str(uuid.uuid4()),
            "tipo": "alojamiento",
            "estado": "reservado",
            "etapaId": etapa_id,
            "fecha": d(wa["B3"].value),
            "fechaFin": d(wa["C3"].value),
            "titulo": wa["D3"].value,
            "ubicacion": "Porto",
            "coste": float(wa["H3"].value or 0),
            "unidadCoste": "total",
            "enlaces": [],
        }
    )
viaje = {
    "id": "demo-oporto",
    "nombre": "Oporto 2026",
    "fechaInicio": fi,
    "fechaFin": ff,
    "viajeros": 2,
    "moneda": "EUR",
    "portada": "#1d4ed8",
    "estado": "planificando",
    "etapas": etapas,
    "notasDia": {},
}
out.write_text(json.dumps({"viaje": viaje, "elementos": elementos}, ensure_ascii=False, indent=2), encoding="utf-8")
print(len(elementos))