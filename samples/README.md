# samples/

Aquí van **capturas reales de comprobantes** (Bancolombia, Nequi) para diseñar y probar la extracción.

- Todo lo que pongas aquí está en `.gitignore`: **nunca se sube a GitHub**. Solo se versiona este README.
- Antes de ponerlas, tapa números de cuenta completos, cédulas y nombres de terceros.
- Organízalas así:

```
samples/
├── bancolombia/
│   ├── transferencia-01.jpg
│   └── pago-pse-01.jpg
└── nequi/
    ├── envio-01.jpg
    └── pago-qr-01.jpg
```

Para las pruebas automáticas se crearán **fixtures anonimizados** (datos inventados con el mismo formato) en `tests/fixtures/`, que sí se pueden versionar.
