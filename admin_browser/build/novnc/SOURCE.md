# noVNC 1.7.0: correcciones de recuperación y dibujo

Fuentes completas de los tres archivos modificados, sin minificar. Los demás
archivos de noVNC siguen procediendo de la imagen Firefox fijada por SHA-256.

## Procedencia

- noVNC oficial: https://github.com/novnc/noVNC/tree/63107bd06d9e1f6136ff21aeda8cd62cbf0d433e (etiqueta v1.7.0).
- Parches oficiales de jlesage: https://github.com/jlesage/docker-baseimage-gui/tree/a92495ad4d878d16b19f54a80e276d96186a2008/src/novnc (v4.15.2).
- Base heredada: jlesage/firefox v26.11.3, SHA-256 c1f2a060722946329871aa2811bd0a56a97de3d5ea149089dd5a823f0800ce65; utiliza baseimage-gui v4.15.1 y Alpine 3.24.
- Correcciones: recuperación del decodificador H.264 reclamado por el cliente,
  liberación de contextos antiguos al redimensionar y selección del fotograma
  completo más reciente que ya está decodificado.

## Reproducir

Partir de las fuentes oficiales de noVNC indicadas. Aplicar con `git apply`,
en este orden, los parches completos incluidos en `patches/`:

1. auto-clipboard-sync.patch
2. mac-key-remap.patch
3. viewer-cursor.patch
4. jpeg-bitmap-decode.patch
5. latest-frame.patch
6. h264-avcc.patch
7. h264-probe.patch
8. h264-recover.patch

Los seis parches distintos de latest-frame/h264-recover no han cambiado entre
v4.15.1 y v4.15.2 (comparados sus objetos Git). Para reproducir la base anterior,
usar latest-frame-v4.15.1.patch en el paso 5 y omitir el paso 8.

`manifest.json` registra los SHA-256 de los archivos heredados y de los nuevos.
`install.mjs` comprueba todos antes de copiar ninguno; una nueva imagen base
con fuentes diferentes exige revisión y no sobrescribe cambios silenciosamente.
`SHA256SUMS` permite comprobar los archivos y parches de este directorio.
Los archivos usan finales de línea LF.
Los tres originales se han extraído también de la imagen fijada, sin ejecutar
el contenedor: coinciden byte a byte con la reconstrucción en LF. Al reproducir
en Windows, desactivar core.autocrlf durante git apply o normalizar a LF antes
de calcular los hashes.

Se mantienen los avisos originales, AUTHORS, LICENSE.txt, MPL-2.0 y la licencia
MIT de jlesage. No se ha verificado una firma criptográfica independiente de
las etiquetas; se han fijado los commits oficiales y calculado los hashes.

Las pruebas Docker incluyen regresiones simuladas del decodificador y de la
cola de dibujo, además de navegación y zoom Chromium/WebKit. No equivalen a
provocar la reclamación real de un decodificador de hardware en un iPhone.
