/** Mirrors the seed in supabase/migrations/20261130000002_telegram_transactions.sql. */
export type Kind = "expense" | "income";

export type Category = { id: string; kind: Kind; name: string; emoji: string };

export const CATEGORIES: Category[] = [
  { id: "food", kind: "expense", name: "Alimentación", emoji: "🍽️" },
  { id: "transport", kind: "expense", name: "Transporte", emoji: "🚌" },
  { id: "housing", kind: "expense", name: "Vivienda", emoji: "🏠" },
  { id: "utilities", kind: "expense", name: "Servicios", emoji: "💡" },
  { id: "health", kind: "expense", name: "Salud", emoji: "🩺" },
  { id: "education", kind: "expense", name: "Educación", emoji: "📚" },
  { id: "entertainment", kind: "expense", name: "Entretenimiento", emoji: "🎉" },
  { id: "shopping", kind: "expense", name: "Compras", emoji: "🛍️" },
  { id: "debt", kind: "expense", name: "Deudas", emoji: "💳" },
  { id: "pets", kind: "expense", name: "Mascotas", emoji: "🐾" },
  { id: "other_expense", kind: "expense", name: "Otros", emoji: "📦" },
  { id: "salary", kind: "income", name: "Salario", emoji: "💼" },
  { id: "sales", kind: "income", name: "Ventas", emoji: "🧾" },
  { id: "transfers_in", kind: "income", name: "Transferencias recibidas", emoji: "🔁" },
  { id: "other_income", kind: "income", name: "Otros ingresos", emoji: "➕" },
];

export const DEFAULT_CATEGORY: Record<Kind, string> = {
  expense: "other_expense",
  income: "other_income",
};

export function categoryById(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES.find((c) => c.id === "other_expense")!;
}

export function categoriesOf(kind: Kind): Category[] {
  return CATEGORIES.filter((c) => c.kind === kind);
}

/** Keywords (accent-free, lowercase). Order matters: first match wins. */
const KEYWORDS: Record<string, string[]> = {
  // income
  salary: ["salario", "sueldo", "nomina", "quincena", "prima", "pago de nomina"],
  sales: ["vendi", "venta", "ventas", "vendimos"],
  transfers_in: ["transfirieron", "consignaron", "enviaron", "giraron", "transferencia", "consignacion", "recibi"],
  // expense
  food: [
    "almuerzo", "desayuno", "cena", "comida", "restaurante", "mercado", "supermercado", "exito", "d1", "ara",
    "jumbo", "carulla", "olimpica", "panaderia", "pan", "cafe", "tinto", "rappi", "domicilio", "pizza",
    "hamburguesa", "frutas", "onces", "empanada", "empanadas", "corrientazo", "pollo", "helado", "snack", "mecato",
    "arepa", "arepas", "fruver",
  ],
  transport: [
    "uber", "didi", "taxi", "bus", "buseta", "transmilenio", "sitp", "metro", "gasolina", "tanqueo", "tanqueada",
    "peaje", "parqueadero", "cabify", "indriver", "indrive", "pasaje", "pasajes", "mio", "soat", "picap", "moto",
  ],
  housing: ["arriendo", "alquiler", "administracion", "hipoteca", "renta"],
  utilities: [
    "luz", "agua", "gas", "internet", "celular", "plan", "claro", "movistar", "tigo", "wom", "epm", "enel",
    "codensa", "recarga", "servicios", "factura",
  ],
  health: [
    "farmacia", "drogueria", "medico", "cita", "eps", "medicamento", "medicamentos", "odontologo", "examen",
    "examenes", "gimnasio", "gym", "pastillas", "consulta",
  ],
  education: ["universidad", "colegio", "curso", "matricula", "libro", "libros", "udemy", "platzi", "pension", "semestre"],
  entertainment: [
    "cine", "netflix", "spotify", "disney", "hbo", "max", "prime", "fiesta", "bar", "trago", "tragos",
    "concierto", "cerveza", "cervezas", "juego", "steam", "playstation", "xbox", "rumba", "boletas", "youtube",
  ],
  shopping: ["ropa", "zapatos", "tenis", "camisa", "pantalon", "amazon", "mercadolibre", "falabella", "temu", "shein", "regalo"],
  debt: ["tarjeta", "credito", "cuota", "prestamo", "deuda", "abono", "intereses"],
  pets: ["perro", "gato", "veterinario", "concentrado", "mascota", "purina"],
};

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

/** Suggests a category for a description (HU-4.4). */
export function categorize(description: string, kind: Kind): string {
  const normalized = normalize(description);
  const words = new Set(normalized.split(/[^a-z0-9ñ]+/).filter(Boolean));
  for (const category of categoriesOf(kind)) {
    for (const keyword of KEYWORDS[category.id] ?? []) {
      const hit = keyword.includes(" ") ? normalized.includes(keyword) : words.has(keyword);
      if (hit) return category.id;
    }
  }
  return DEFAULT_CATEGORY[kind];
}
