# ADR 0001 — Groq como proveedor de lectura de comprobantes

**Fecha:** 2026-11-29 · **Estado:** Aceptada

## Contexto
Hay que extraer monto, fecha, comercio y tipo de movimiento de capturas de comprobantes de Bancolombia y Nequi, sin costo y sin exponer datos financieros.

## Opciones evaluadas
| Opción | Ventajas | Desventajas |
|---|---|---|
| Gemini (plan gratuito) | Muy buena visión | En el plan gratuito Google puede usar los datos para mejorar sus productos, y sus términos piden no enviar información personal o sensible. |
| **Groq (plan gratuito)** | Según sus términos, no retiene ni entrena con los datos por defecto y permite Zero Data Retention | Los modelos de visión están en preview y pueden cambiar; los límites por modelo hay que verificarlos en la consola. |
| Solo OCR local | 100 % privado, sin cuotas | Menos preciso con fotos borrosas o formatos nuevos. |

## Decisión
- **Principal:** Groq con un modelo de visión, salida JSON validada con Zod y Zero Data Retention activado.
- **Respaldo:** OCR local (Tesseract) con reglas por banco.
- **Último recurso:** registro manual guiado desde el bot.
- Todo va detrás de una interfaz `ReceiptExtractor` para poder cambiar de proveedor.

## Consecuencias
- Antes de implementar la spec del bot hay que confirmar en la consola de Groq el modelo de visión disponible y sus límites.
- Si Groq cambia sus términos o elimina el modelo, se cambia el adaptador sin tocar el dominio.
