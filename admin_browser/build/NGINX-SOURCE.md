# Fuentes de nginx 1.30.9

- Origen: https://nginx.org/download/nginx-1.30.9.tar.gz (descarga HTTPS oficial, 14-12-2026).
- Publicación oficial: 09-12-2026; notas: https://nginx.org/en/CHANGES-1.30
- Avisos: https://nginx.org/en/security_advisories.html (CVE-2026-137663, CVE-2026-141128, CVE-2026-141132, CVE-2026-141133, CVE-2026-141135 y CVE-2026-141138).
- SHA-512: `f628b23c97bc1ded073721db7c9d544dfd76046cd732a4b33386e378c62bbe9cc4b658be8af5f791324605663c61698ca924d683dcd13cb93e52aa6cb694973f`.
- Objeto Git del archivo: `45af60b736c992273a94d464de9456e216b9c7dd`.
- Archivo original completo, sin modificar; conserva LICENSE y los avisos originales.
- La construcción comprueba SHA-512 antes de extraerlo.
- No se ha realizado verificación independiente de la firma PGP en esta revisión.

Se conservan los módulos, opciones de compilación y protecciones del complemento. HTTP/3, MP4, FastCGI, SCGI y uwsgi no se compilan en nuestra configuración; la inclusión de un CVE en las notas no demuestra que sea explotable en este complemento. No se han realizado pruebas de explotación.

La actualización requiere CI y revisión antes de integrarse; no cambia la versión publicada del add-on ni modifica Home Assistant.
