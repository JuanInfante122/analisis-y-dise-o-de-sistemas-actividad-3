# ÚltimaRuta: MVP funcional

Producto mínimo viable de ÚltimaRuta, una plataforma web de movilidad para estudiantes de la jornada nocturna. Integra la interfaz y la guía de estilos de la Actividad 2 y agrega la lógica del sistema, el manejo de datos y la persistencia. Corresponde a la Actividad 3 del curso Análisis y Diseño de Sistemas, Corporación Universitaria Iberoamericana.

- **Equipo:** Eduardo Lozada Ducuara, Juan Manuel Infante Quiroga y David Leonardo Eslava Rincón
- **Demo en línea:** https://juaninfante122.github.io/analisis-y-dise-o-de-sistemas-actividad-3/
- **Maquetación anterior (Actividad 2):** https://github.com/JuanInfante122/analisis-y-dise-o-de-sistemas-actividad-2
- **Diseño en Figma:** https://www.figma.com/design/Dl60f4LmIzRhTKkToksaER

## Qué hace

| Módulo | Funcionalidad implementada | Historias |
|---|---|---|
| Movilidad interna | El docente publica un cambio de salón o una cancelación; el estudiante lo ve en su inicio (se actualiza cada 30 s) y su hora de salida se recalcula desde el bloque del salón nuevo o desde su otra clase. | HU-09, HU-10 |
| Movilidad externa | Rutas ordenadas por la hora a la que hay que salir ("Sal antes de" = último servicio − caminata − margen), estados a tiempo, pronto, sin servicio y por verificar. Grupos de salida: unirse, crear, editar, salir y cancelar, con avisos a los integrantes. | HU-01 a HU-06 |
| Movilidad segura | Calificación de seguridad e iluminación del paradero (una por semana), reporte de zona y comentario anónimo. Bienestar ve el reporte de paraderos peor calificados, lo descarga en CSV y lo envía a Vigilancia. | HU-11, HU-12, HU-08 |
| Administración | Bienestar crea, edita, desactiva y verifica rutas y horarios. | HU-08 |

### Mejoras de la iteración 2 (resultado de las pruebas de la Actividad 2)

1. "Unirme a este grupo" es la acción principal y "Crear mi propio grupo" queda como acción secundaria, separada y con otro nombre (la tarea T2 falló en 2 de 5 participantes por confundirlas).
2. El inicio sugiere el grupo que mejor encaja con la hora de salida y permite unirse con un solo toque.
3. Cada campo de "Crear grupo" tiene texto de ayuda con un ejemplo.
4. Después de unirse, publicar, calificar, salir o cancelar aparece un mensaje que dice qué pasó y qué sigue.
5. El botón de ingreso es más visible y el aviso de clase es lo primero que se ve en el inicio.

## Arquitectura

Aplicación web estática sin servidor: HTML, CSS (Bootstrap 5.3 y los tokens del UI Kit) y JavaScript sin dependencias.

```
js/logica.js     Reglas de negocio puras (hora límite, estados, validaciones, sugerencias)
js/semilla.js    Datos simulados en formato JSON (usuarios, salones, cursos, paraderos, rutas, grupos, calificaciones)
js/datos.js      Capa de datos: repositorio con persistencia en localStorage
js/app.js        Íconos, tema claro u oscuro y utilidades de interfaz
js/pantallas.js  Controlador de cada pantalla (body[data-pagina])
tests/           Pruebas unitarias con node:test
```

La persistencia usa el almacenamiento local del navegador: lo que se crea (cuentas, grupos, avisos, calificaciones, rutas) se conserva al recargar o cerrar el navegador, pero no se comparte entre dispositivos. La capa `datos.js` concentra todo el acceso a datos para reemplazarla por una API en una versión posterior sin cambiar las pantallas.

## Cuentas de demostración

| Rol | Correo |
|---|---|
| Estudiante (cambio de salón hoy) | mayra.roa@ibero.edu.co |
| Estudiante (zona Kennedy) | julian.mora@ibero.edu.co |
| Docente | docente.demo@ibero.edu.co |
| Bienestar Universitario | bienestar.demo@ibero.edu.co |

No hay contraseña: es un prototipo y la autenticación institucional queda fuera del alcance del MVP. También se puede crear una cuenta nueva con cualquier correo @ibero.edu.co.

**Hora de prueba.** Como los cálculos dependen de la hora, en Perfil se puede fijar una hora de prueba (por ejemplo 9:12 p. m.) para las sesiones de usabilidad. Perfil incluye "Restablecer datos de demostración" para volver al estado inicial.

## Cómo ejecutarlo

En línea: abrir la demo. Localmente:

```bash
git clone https://github.com/JuanInfante122/analisis-y-dise-o-de-sistemas-actividad-3.git
cd analisis-y-dise-o-de-sistemas-actividad-3
python3 -m http.server 8080
# abrir http://localhost:8080
```

También funciona abriendo `index.html` directamente en el navegador.

## Pruebas

```bash
npm test    # equivale a: node --test tests/*.test.js
```

Las pruebas cubren el cálculo de la hora límite, los estados de la ruta, el orden de la lista, el dominio del correo, las validaciones de grupo y calificación, el recálculo tras un cambio o una cancelación de clase, las notificaciones de grupo, la gestión de rutas y la persistencia.

## Accesibilidad

Contraste AA en tema claro y oscuro, áreas táctiles de 44 px o más, errores escritos junto a cada campo, foco visible, etiquetas en todos los controles y regiones que anuncian los cambios a lectores de pantalla.

## Créditos

Íconos Lucide (licencia ISC). Bootstrap 5.3 (licencia MIT). Tipografía Roboto (licencia OFL).
