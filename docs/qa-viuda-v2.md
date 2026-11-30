# Viuda de Carbón V2

Los sprites se precargan desde assets/bosses/. Idle tiene 6 fotogramas en
768 × 512 píxeles. Mordida y Telaraña tienen 7 y 8, respectivamente, en
1024 × 512 píxeles. Las celdas de 256 × 256 se dibujan en proporción 1:1,
con un anclaje inferior común. Si una imagen no carga o sus dimensiones
no coinciden, el juego usa el dibujo anterior.

La mordida entra en el cuadro de contacto a los 650 ms. La seda sale a
los 550 ms y llega al personaje a los 650 ms. Ambas completan sus cuadros
dentro de la ventana de 830 ms. La resolución del turno conserva los
tiempos y las reglas existentes.

## QA en una partida de prueba

- widowSpriteStatus() confirma loaded: true para las tres hojas.
- beginBattle() abre el combate existente.
- previewWidowAnimation('idle'), previewWidowAnimation('mordida') y
  previewWidowAnimation('telarana') reproducen las variantes visuales.
- Las funciones están en window.__FRAGUA_ALPHA2_DEBUG__.
- Comprobar también un turno real, porque la previsualización cosmética
  no inflige daño.
