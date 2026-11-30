import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Política de privacidad" };

const UPDATED_AT = "30 de noviembre de 2026";

export default function PrivacyPage() {
  const controller = publicEnv.NEXT_PUBLIC_PRIVACY_CONTROLLER_NAME ?? "[Responsable pendiente de configurar]";
  const contact = publicEnv.NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL ?? "[Correo de contacto pendiente de configurar]";

  return (
    <Card className="w-full max-w-3xl">
      <CardHeader>
        <CardTitle className="text-2xl">Política de tratamiento de datos personales</CardTitle>
        <p className="text-muted-foreground text-sm">Última actualización: {UPDATED_AT}</p>
      </CardHeader>
      <CardContent className="grid gap-6 text-sm leading-relaxed [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5">
        <p>
          Esta política explica cómo MyCash trata tus datos personales, en cumplimiento de la Ley 1581 de 2012 y
          el Decreto 1377 de 2013 de Colombia (Habeas Data).
        </p>
        <section className="grid gap-2">
          <h2>1. Responsable del tratamiento</h2>
          <p>
            {controller}. Contacto: {contact}.
          </p>
        </section>
        <section className="grid gap-2">
          <h2>2. Datos que tratamos</h2>
          <ul>
            <li>De identificación y acceso: nombre, correo electrónico y contraseña (guardada cifrada, nunca en texto plano).</li>
            <li>
              Financieros que tú registras: montos, fechas, comercios, categorías y medios de pago de tus movimientos.
            </li>
            <li>
              De los comprobantes: no guardamos las imágenes. Solo conservamos los datos extraídos y una referencia
              técnica de Telegram para poder volver a mostrarte el comprobante.
            </li>
            <li>Técnicos de seguridad: registros de intentos de inicio de sesión, guardados de forma cifrada (hash).</li>
          </ul>
        </section>
        <section className="grid gap-2">
          <h2>3. Finalidades</h2>
          <ul>
            <li>Crear y proteger tu cuenta.</li>
            <li>Registrar y mostrarte tus movimientos, presupuestos y metas.</li>
            <li>Enviarte, si lo pides, el enlace para recuperar tu contraseña.</li>
          </ul>
          <p>No vendemos ni compartimos tus datos con terceros con fines comerciales.</p>
        </section>
        <section className="grid gap-2">
          <h2>4. Encargados y proveedores</h2>
          <p>
            Para funcionar, MyCash usa proveedores de infraestructura que pueden procesar datos fuera de Colombia:
            Supabase (base de datos y autenticación), Vercel (alojamiento web), Telegram (mensajería) y Groq
            (lectura automática de comprobantes, configurado para no conservar los datos enviados).
          </p>
        </section>
        <section className="grid gap-2">
          <h2>5. Tus derechos</h2>
          <p>
            Puedes conocer, actualizar, rectificar y suprimir tus datos, y revocar esta autorización. Desde la página
            &quot;Mi cuenta&quot; puedes editar tu nombre y eliminar tu cuenta con todos tus datos de forma permanente.
            Para cualquier otra solicitud escribe a {contact}.
          </p>
        </section>
        <section className="grid gap-2">
          <h2>6. Seguridad</h2>
          <p>
            Cada cuenta está aislada: ninguna persona puede ver los datos de otra. Las conexiones van cifradas y el
            acceso a la base de datos está restringido por políticas de seguridad a nivel de fila.
          </p>
        </section>
        <section className="grid gap-2">
          <h2>7. Vigencia</h2>
          <p>Tus datos se conservan mientras tengas una cuenta activa. Al eliminarla se borran de forma definitiva.</p>
        </section>
      </CardContent>
    </Card>
  );
}
