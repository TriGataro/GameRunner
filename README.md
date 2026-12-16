# Neon Runner — Trigataro Arcade

Endless Runner desarrollado en Phaser 4 con soporte para computadora, celular y tablet (vertical y horizontal con rotación libre), mando físico, rampas ascendentes hacia una ruta elevada y una ciudad futurista original con cuadrículas y luces neón cian y magenta. Los obstáculos y drones aparecen en los dos niveles, manteniendo distancia entre peligros del mismo carril y evitando las rampas y los premios. Se redujo la aparición de monedas y se mantienen raros los premios de vida extra. La partida comienza con 3 vidas y se gana una vida cada 100 monedas.

El código JavaScript está organizado en módulos para configuración, audio, escenas y arranque de la aplicación dentro de `js/`.

- Demo / Proyecto: https://trigataro.github.io/GameRunner/

## Novedades agregadas
- **Nuevos obstáculos:** `LASER_GATE` (compuerta láser doble) y `SHOCK_PYLON` (pilón eléctrico alto).
- **Nuevos enemigos activos:** `SKITTER_BOT` (robot terrestre veloz), `WAVE_DRONE` (dron con vuelo sinusoidal) y `JUMPER_MECH` (mecha saltador).
