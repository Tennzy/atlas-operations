ATLAS Operations · Carpeta de datos
==========================================

Esta carpeta contiene la base de datos de tu instalación de
ATLAS Operations.

Archivos principales:
  · atlas.db                 SQLite, datos de la aplicación
  · atlas.config.json        Configuración (ruta de la BD si se ha movido)
  · backups/                 Copias de seguridad automáticas (.json)

Si quieres mover la base de datos a un servidor o a otra ruta:

  1. Cierra ATLAS Operations.
  2. Copia la carpeta 'data/' completa al destino (ej. \\servidor\atlas\data).
  3. Abre Ajustes > Base de datos > "Cambiar ruta…" y selecciona el nuevo
     'atlas.db'. La aplicación recordará la nueva ubicación al reiniciarse.

Compartir entre varios PCs (red):
  · Si varios usuarios van a acceder al mismo atlas.db a través de un
    recurso de red, asegúrate de que tienen permisos de lectura/escritura.
  · SQLite soporta accesos concurrentes pero los escritores se serializan.
    Para >5 usuarios concurrentes con muchas escrituras, considera migrar
    a PostgreSQL (planificado para v2).

Backup manual:
  · Cierra ATLAS Operations.
  · Copia 'atlas.db' a otra ubicación.
  · La app también guarda copias diarias en 'backups/' automáticamente.

© 2026 RG Labs · Tarragona
