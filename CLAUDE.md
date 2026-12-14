# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Lectura obligatoria

Antes de escribir, modificar o revisar código **lee completos y en este orden**:

1. `ESTANDARES.md` — cómo se codifica, seguridad, variables, errores, pruebas y git.
2. `diseno/` (`kit.css`, `prototipo.html`, `prototipo.js`) — diseño visual y de interacción aprobado.
3. `CHECKLIST.md` — módulos, herramientas y decisiones tomadas.

Al retomar el trabajo, lee además `PENDIENTE.md` (dónde vamos y qué sigue) y actualízalo al cerrar la sesión.

Los tres van juntos: no se hace ninguna tarea habiendo leído solo uno. Si algo del pedido contradice alguno, se avisa y se pregunta antes de seguir.

## Qué es

ABC Desktop: app de escritorio para Windows 11 Home (Tauri 2 + Rust + SQLite + TypeScript sin framework) para programar entrenamientos y partidos. Funciona 100% offline en un equipo de pocos recursos. La app original en Laravel está en `../ABC` solo como referencia de lógica.
