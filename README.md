# Tareas Reparación Maquinaria — Grúas Terex (App + Google Sheets)

Equipos: 10113119 · RT780 (serie 15757) · 10113298 · RT775 (serie 14800) · 10113118 · RT670 (serie 160116)

## 1. La hoja de Google
Ya está en su Drive: **Reparación maquinaria industrial / Seguimiento Reparación Grúas Terex**.
(`Seguimiento_Reparacion_Gruas_Terex.xlsx` es solo una copia de respaldo.)
La hoja tiene 3 pestañas: **AVANCE** (porcentajes por grúa y sistema), **TAREAS** (una fila por tarea; aquí la app escribe el estado, la fecha, el mecánico y los enlaces de las fotos) e **HISTORIAL** (cada registro con fecha y hora).

## 2. Conectar la hoja (Apps Script)
1. En la hoja de Google: **Extensiones → Apps Script**.
2. Borre lo que aparece y pegue todo el contenido de `Codigo.gs`. Guarde (💾).
3. Arriba, elija la función **configurar** y presione **▶ Ejecutar**. Acepte los permisos con su cuenta (si aparece "Google no verificó esta app": Configuración avanzada → Ir al proyecto). Esto agrega la columna TIPO_EQUIPO ("Grúas Terex") y prepara la carpeta de fotos.
4. **Implementar → Nueva implementación → ⚙ Tipo: Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
   - Implementar → copie la **URL de la aplicación web** (termina en `/exec`).
5. Abra `config.js` y pegue la URL entre las comillas: `const API_URL='https://script.google.com/macros/s/.../exec';`

Si después cambia `Codigo.gs`: Implementar → Administrar implementaciones → ✏ → Versión: Nueva versión (así la URL no cambia).

## 3. Publicar la app en GitHub Pages
1. Cree un repositorio y suba: `index.html`, `config.js`, `data.js`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`.
2. Settings → Pages → Deploy from a branch → `main` / `(root)` → Save.
3. Abra el enlace en el celular e instale: Android (Chrome) botón **Instalar**; iPhone (Safari) Compartir → **Agregar a pantalla de inicio**.

## Cómo funciona
- Cada registro se guarda primero en el teléfono y se sube a la hoja. Las fotos van a **Reparación maquinaria industrial / Grúas Terex / RT780 - 10113119** (una carpeta por equipo).
- Para otro tipo de equipo: agregue sus tareas en TAREAS con su TIPO_EQUIPO (por ejemplo "Cosechadoras"); su carpeta se crea sola con la primera foto.
- Todos los teléfonos leen la misma hoja: al abrir la app, cada minuto y al tocar el indicador de arriba (✓ En línea / ⟳ por subir).
- Sin señal, los registros quedan "por subir" y se envían solos al volver la conexión.
- Las fotos quedan con permiso "cualquiera con el enlace puede ver" para que se muestren en la app.

## Actualizar las tareas
`data.js` y la pestaña TAREAS salen de `TAREAS_REPARACION_GRUAS_TEREX-OFICIAL.xlsx` y deben tener los mismos ID_TAREA. Si cambian las tareas, cambie también la versión en `sw.js` (`gruas-terex-v3`).

## Fotos obligatorias
Toda tarea exige foto (Todo bien, Requiere corrección y No aplica). Las correcciones exigen además la foto de corregido para cerrarse. La ficha del equipo exige IMAGEN_MAQUINARIA. Todas se guardan en Drive: Reparación maquinaria industrial / Grúas Terex / <modelo - equipo>.
La hoja crea sola la pestaña INFORMES (horómetro, estatus, técnico CCAM) la primera vez.
