# Bingo Matemático 3D

## Ajuste v13

El reloj del dispositivo queda visible en todo momento: pantalla inicial, contraseña docente, bloqueo de seguridad, configuración e interfaz del juego.
 · Series de Potencias, Taylor y Aproximación

Proyecto listo para subir a GitHub Pages. Todo está en una sola carpeta.

## Cambios de esta versión

- Juego en pantalla completa desde la apertura inicial.
- Interfaz adaptable a la resolución del dispositivo.
- Cartón activo 3D con símbolos.
- Cada símbolo contiene 6 posibles respuestas.
- En cada balota brillan solo 5 símbolos candidatos.
- Botón **No está la pregunta en mi cartón**.
- Tiempo máximo total: 1 hora.
- Meta visual: completar 2 figuras objetivo, una de 8 balotas y una de 7 balotas, para sumar 15 balotas del cartón activo.
- Informe final con formato tipo dashboard: tarjetas por jugador, barras de nota, gráfica correctas/incorrectas, resumen, reglas, registro de seguridad, diagnóstico por tema y plan de mejora.
- El informe usa tablas y barras con ajuste automático para evitar solapamiento de textos.
- Responder en menos de 15 segundos no anula el quiz; el tiempo solo queda registrado en el detalle de respuestas.
- La nota se calcula como:

\[
\min\left(\frac{\text{número de aciertos}}{\text{número total de preguntas}}\cdot 5.0,\;5.0\right).
\]

## Contraseña docente

La interfaz del juego no muestra pistas sobre la clave docente. Los campos de clave aparecen enmascarados con `****` y los mensajes de error solo indican que la clave es incorrecta. La validación se conserva para el inicio y para los desbloqueos por intentos críticos.

## Publicación en GitHub Pages

1. Crea un repositorio nuevo.
2. Sube `index.html`, `styles.css`, `app.js`, `manifest.webmanifest`, `service-worker.js`, `README.md` y `.nojekyll` a la raíz del repositorio.
3. Activa GitHub Pages desde `Settings > Pages`.
4. Selecciona la rama `main` y carpeta `/root`.

## Nota técnica de seguridad

El modo seguro registra eventos observables desde el navegador. Ningún navegador puede garantizar detección perfecta de aplicaciones externas de captura o supervisión del sistema operativo.

## Corrección v9: bloqueo docente por seguridad

- El quiz solo se anula al tercer intento crítico: pantallazo/impresión, cambio de ventana, Escape, minimización o salida de pantalla completa.
- En el primer y segundo intento el juego se bloquea, pausa los temporizadores y exige contraseña docente para continuar. La interfaz no revela pistas sobre la clave.
- El desbloqueo solicita regresar a pantalla completa antes de reanudar la partida.
- Clic derecho e inspección se bloquean de forma preventiva, pero no cuentan como intento crítico de anulación.


## Corrección v10: contraseña docente única

- Se conserva una única validación docente para el inicio y los desbloqueos de seguridad.
- La interfaz no muestra pistas sobre la clave.

## Corrección v11: clave oculta en interfaz

- Los campos de contraseña muestran `****`.
- Se eliminaron mensajes visibles que explicaban la clave al estudiante.
- Los errores de clave ahora son genéricos.


## Corrección v12
- El campo de contraseña del desbloqueo ya no se borra automáticamente mientras el docente escribe.
- El reloj visible del juego se oculta para no dar pistas sobre la clave docente.
- La clave se valida al inicio y en desbloqueos sin mostrar indicaciones al estudiante.
