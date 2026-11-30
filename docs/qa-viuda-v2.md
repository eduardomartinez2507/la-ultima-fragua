# Viuda de Carbón V2 — integración y QA en desarrollo

Estado: cargador conectado al combate, **recursos PNG todavía no subidos al repositorio**, por lo que se muestra el dibujo anterior hasta que existan.

## Archivos pendientes
Extraer de `Viuda_Carbon_Animaciones_v2.zip` (entregado en el chat):
- `viuda_idle_spritesheet.png` → `assets/bosses/viuda_idle_spritesheet.png` (768×512; 6 frames, 3 columnas)
- `viuda_mordida_spritesheet.png` → `assets/bosses/viuda_mordida_spritesheet.png` (1024×512; 7 frames, 4 columnas)
- `viuda_telarana_spritesheet.png` → `assets/bosses/viuda_telarana_spritesheet.png` (1024×512; 8 frames, 4 columnas)
Cada celda: 256×256 píxeles, fondo transparente. No subir GIF al juego: son sólo vistas previas.

## Controles QA (preview)
Usar una partida de prueba y abrir DevTools:
- `window.__FRAGUA_ALPHA2_DEBUG__.widowSpriteStatus()` — las tres propiedades `loaded` deben ser `true` una vez cargados los archivos.
- `window.__FRAGUA_ALPHA2_DEBUG__.beginBattle()` — comienza el combate (en un mundo donde no haya derrotado a la Viuda).
- `window.__FRAGUA_ALPHA2_DEBUG__.previewWidowAnimation('idle')`
- `window.__FRAGUA_ALPHA2_DEBUG__.previewWidowAnimation('mordida')`
- `window.__FRAGUA_ALPHA2_DEBUG__.previewWidowAnimation('telarana')`
Las vistas de QA son cosméticas y no alteran los puntos de vida.

## Validaciones antes de fusionar
1. Las imágenes cargan sin errores (DevTools / Network); los tres `loaded` son `true`.
2. La Viuda hace idle sin saltos ni cortes visibles; no hay marco blanco alrededor.
3. Mordida y telaraña se ven durante su turno; daño real, veneno y enredo siguen iguales.
4. Verificar que el daño del jugador aparece aproximadamente a los 650 ms de la acción enemiga.
5. Guardar y recargar; comprobar vida, inventario, fases y progreso.
6. Probar iPhone y Android; revisar suavizado pixel art, escala y controles.
7. Verificar el resto del juego en exploración y sin regresiones.
No fusionar con `main` ni promocionar el deploy antes de aprobar todo lo anterior.

## Nota de sincronización
El código conserva la duración visual original de 830 ms. El fotograma cinco puede no coincidir exactamente con los 650 ms del golpe lógico; al añadir los PNG, revisar esto en la prueba y ajustar temporización sin mover la resolución de daño o alterar las reglas.
