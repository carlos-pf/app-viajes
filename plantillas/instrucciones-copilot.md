# Instrucciones para Copilot: generar un boceto de viaje

Responde **solo** con un bloque JSON válido (sin texto antes ni después), que la app "Viajes en pareja" pueda importar.

## Formato obligatorio

```json
{
  "formato": "boceto-viaje",
  "version": 1,
  "viaje": {
    "nombre": "Nombre del viaje",
    "fechaInicio": "AAAA-MM-DD",
    "fechaFin": "AAAA-MM-DD",
    "viajeros": 2,
    "moneda": "EUR",
    "pais": "ES",
    "notas": {
      "moneda": "Opcional", "enchufes": "Opcional", "documentacion": "Opcional",
      "clima": "Opcional", "idioma": "Opcional", "otros": "Opcional"
    }
  },
  "etapas": [
    {
      "clave": "id_corto_sin_espacios",
      "nombre": "Nombre visible",
      "pais": "ES",
      "ccaa": "ES-CN",
      "fechaInicio": "AAAA-MM-DD",
      "fechaFin": "AAAA-MM-DD",
      "resumen": "Opcional"
    }
  ],
  "elementos": [ ]
}
```

En etapas españolas, `ccaa` es opcional: usa el código ISO 3166-2 de la comunidad o ciudad autónoma (por ejemplo `ES-CN` Canarias, `ES-AR` Aragón). No lo incluyas para etapas de otros países ni si no conoces la región.

## Campos de cada elemento

| Campo | Valores |
|-------|---------|
| `tipo` | `actividad`, `comida`, `transporte`, `alojamiento`, `coche`, `otro` |
| `estado` | `idea` (sin fecha) o `planificado` (con fecha) |
| `etapa` | clave de una etapa de la lista |
| `fecha` | `AAAA-MM-DD` si está planificado |
| `franja` | `mañana`, `mediodía`, `tarde`, `noche` |
| `titulo` | obligatorio |
| `descripcion`, `notas`, `recomendadoPor`, `ubicacion`, `categoria` | opcionales |
| `lat`, `lng` | coordenadas numéricas opcionales; deben incluirse juntas y comprobar el punto exacto |
| `pais` | código de país de 2 letras (ISO): `ES`, `PT`, `MX`, `JP`... Si falta, se usa el de la etapa |
| `fechaFin` | solo para `alojamiento` (día de salida) y `coche` (día de devolución) |
| `hora` | `HH:MM` si hay hora exacta |
| `coste`, `unidadCoste` (`pp` o `total`) | coste estimado, solo si consta en las fuentes |
| `reserva` | `por-reservar` o `reservado` si se sabe |
| `localizador` | código de reserva, si consta |
| `condicional` | `true` si depende del tiempo u otra condición |
| `enlaces` | `[{ "etiqueta": "...", "url": "https://...", "clase": "web" \| "mapa" \| "reserva" }]` |

## Reglas importantes

1. No inventes coordenadas: incluye latitud y longitud juntas solo si están comprobadas en una fuente fiable. No inventes precios, horarios ni enlaces que no aparezcan en el material que te paso.
2. Si no hay fecha clara, usa `"estado": "idea"` y **no** pongas `fecha`.
3. Usa `planificado` solo cuando la recomendación o el calendario indiquen un día concreto.
4. `recomendadoPor`: nombre del amigo o fuente (por ejemplo "WhatsApp de Ana", "PDF guía").
5. Agrupa el viaje en etapas lógicas (ciudades, islas, zonas) con fechas aproximadas si las tengo.

## A continuación te paso

- Fechas del viaje y etapas aproximadas (si las sé)
- Recomendaciones (texto, listas, mensajes copiados, etc.)

Genera el JSON del boceto.