# CLAUDE.md — Guía para agentes de IA en este repositorio

1. Lee primero [.specify/memory/constitution.md](.specify/memory/constitution.md). Es obligatoria.
2. Trabaja con **Spec-Driven Development**. No escribas código sin una `spec.md` aprobada en `specs/NNN-*/`.
3. **No supongas nada.** Si hay dudas, márcalas como `[NEEDS CLARIFICATION]` y pregúntale al dueño del producto.
4. Usa las plantillas de `.specify/templates/`.
5. Git: rama por feature (`feat/NNN-*`), Conventional Commits en inglés y Pull Request hacia `main`.
6. Nunca subas `samples/`, archivos `.env` ni datos reales.
7. Costo cero: no agregues servicios que puedan generar cobros. Documenta los límites gratuitos en `docs/research/`.
8. Lee también [AGENTS.md](AGENTS.md): esta versión de Next.js (16) tiene cambios incompatibles con versiones anteriores. Consulta `node_modules/next/dist/docs/` antes de escribir código.
