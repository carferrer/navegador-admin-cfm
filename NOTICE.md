# Componentes de terceros

Este proyecto utiliza la imagen de [jlesage/docker-firefox](https://github.com/jlesage/docker-firefox)
y componentes de [jlesage/docker-baseimage-gui](https://github.com/jlesage/docker-baseimage-gui).
Las fuentes de los servicios web copiadas en `admin_browser/build/` incluyen
sus archivos LICENSE, que deben conservarse.

`admin_browser/build/novnc/` conserva las fuentes completas de los archivos
noVNC modificados, los parches originales de jlesage, su procedencia y licencias.
Se verifican los hashes antes de instalarlos sobre la imagen base.

Los archivos fuente comprimidos de nginx y websockify-nginx-module incluyen
sus avisos y licencias originales. La construcción verifica sus hashes.
Las imágenes de construcción y los paquetes descargados mantienen las licencias
de sus respectivos proyectos.

Esta nota identifica dependencias; no concede una licencia distinta a las que
acompañan los componentes de terceros.
