/* ÚltimaRuta: datos simulados de la demostración (formato JSON).
   Ninguna ruta, horario, salón ni calificación es oficial. Las fechas relativas
   ("hoy", "hace 3 días") se calculan al cargar la semilla para que la demo siempre tenga datos del día. */
(function (global) {
  'use strict';

  function fecha(desplazamiento) {
    var d = new Date();
    d.setDate(d.getDate() + (desplazamiento || 0));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /** Reparte n calificaciones de 1 a 5 que suman 'suma' (para fijar un promedio). */
  function repartir(n, suma) {
    var base = Math.floor(suma / n), resto = suma - base * n, out = [];
    for (var i = 0; i < n; i++) out.push(base + (i < resto ? 1 : 0));
    // Variedad sin cambiar la suma: pares (+1, -1) dentro de 1..5
    for (var j = 0; j + 1 < n; j += 3) { if (out[j] < 5 && out[j + 1] > 1) { out[j]++; out[j + 1]--; } }
    return out;
  }

  function calificacionesDe(paraderoId, n, sumaSeg, sumaIlu, reportes, comentarios) {
    var seg = repartir(n, sumaSeg), ilu = repartir(n, sumaIlu), lista = [];
    for (var i = 0; i < n; i++) {
      lista.push({
        id: paraderoId + '-c' + i, paraderoId: paraderoId, autor: 'anonimo' + i + '.' + paraderoId + '@ibero.edu.co',
        seguridad: seg[i], iluminacion: ilu[i], comentario: '', reporteZona: i < reportes, fecha: fecha(-(i % 28) - 2)
      });
    }
    comentarios.forEach(function (t, k) { lista[k].comentario = t; lista[k].fecha = fecha(-k - 1); });
    return lista;
  }

  function crear() {
    var hoy = fecha(0);
    return {
      version: 3,
      creado: new Date().toISOString(),
      puntosEncuentro: ['Portería principal', 'Bloque A, primer piso', 'Plazoleta central'],
      zonas: ['Bosa', 'Kennedy', 'Soacha', 'Suba'],

      usuarios: [
        { correo: 'mayra.roa@ibero.edu.co', nombre: 'Mayra Catalina Roa', rol: 'estudiante', zona: 'Bosa', margen: 5, cursos: ['PW-N1', 'BD-N2'] },
        { correo: 'andres.pinto@ibero.edu.co', nombre: 'Andrés Pinto', rol: 'estudiante', zona: 'Bosa', margen: 5, cursos: ['BD-N2'] },
        { correo: 'camila.rios@ibero.edu.co', nombre: 'Camila Ríos', rol: 'estudiante', zona: 'Bosa', margen: 5, cursos: ['BD-N2'] },
        { correo: 'laura.gil@ibero.edu.co', nombre: 'Laura Gil', rol: 'estudiante', zona: 'Bosa', margen: 10, cursos: ['PW-N1'] },
        { correo: 'julian.mora@ibero.edu.co', nombre: 'Julián Mora', rol: 'estudiante', zona: 'Kennedy', margen: 5, cursos: ['PW-N1'] },
        { correo: 'docente.demo@ibero.edu.co', nombre: 'Hernán Vargas', rol: 'docente', cursos: ['PW-N1', 'BD-N2'] },
        { correo: 'bienestar.demo@ibero.edu.co', nombre: 'Bienestar Universitario', rol: 'bienestar' }
      ],

      salones: [
        { id: 'A-105', desdePorteria: 2, bloque: 'A', piso: 1, referencia: 'Entrando por la portería principal, a la derecha.' },
        { id: 'A-210', desdePorteria: 3, bloque: 'A', piso: 2, referencia: 'Escalera central, segunda puerta.' },
        { id: 'B-201', desdePorteria: 4, bloque: 'B', piso: 2, referencia: 'Frente a la sala de sistemas.' },
        { id: 'B-305', desdePorteria: 5, bloque: 'B', piso: 3, referencia: 'Al final del pasillo, junto al ascensor.' },
        { id: 'C-304', desdePorteria: 6, bloque: 'C', piso: 3, referencia: 'Sube por la escalera junto a la cafetería.' }
      ],

      cursos: [
        { id: 'PW-N1', nombre: 'Programación Web', grupo: 'N1', docente: 'docente.demo@ibero.edu.co', inicio: '18:30', fin: '20:00', salon: 'A-105' },
        { id: 'BD-N2', nombre: 'Bases de Datos', grupo: 'N2', docente: 'docente.demo@ibero.edu.co', inicio: '20:15', fin: '22:00', salon: 'B-201' }
      ],

      // Minutos a pie desde cada bloque (y desde la portería, P) hasta el paradero.
      paraderos: [
        { id: 'p1', nombre: 'Cra. 7 con Cl. 67', lado: 'costado oriental', indicacion: 'Sal por la portería principal y camina 2 cuadras al norte.', caminata: { P: 4, A: 5, B: 7, C: 9 } },
        { id: 'p2', nombre: 'Av. Caracas con Cl. 63', lado: 'costado occidental', indicacion: 'Sal por la portería de la Cl. 63 y camina 4 cuadras al occidente.', caminata: { P: 9, A: 10, B: 11, C: 12 } },
        { id: 'p3', nombre: 'Cra. 13 con Cl. 65', lado: 'frente al parque', indicacion: 'Sal por la portería principal, cruza la Cra. 7 y camina 3 cuadras.', caminata: { P: 6, A: 6, B: 7, C: 8 } },
        { id: 'p4', nombre: 'Cl. 72 con Cra. 11', lado: 'estación de la troncal', indicacion: 'Sal por la portería norte y camina 5 cuadras por la Cl. 72.', caminata: { P: 11, A: 12, B: 10, C: 9 } }
      ],

      rutas: [
        { id: 'r1', codigo: 'T21', color: 'verde', destino: 'Portal Américas', zona: 'Bosa', paraderoId: 'p1', ultimoServicio: '22:20', actualizada: fecha(-41), activa: true },
        { id: 'r2', codigo: 'Z12', color: 'ocre', destino: 'Bosa La Libertad', zona: 'Bosa', paraderoId: 'p1', ultimoServicio: '21:35', actualizada: fecha(-41), activa: true },
        { id: 'r3', codigo: 'Z45', color: 'azul', destino: 'Bosa San José', zona: 'Bosa', paraderoId: 'p2', ultimoServicio: '22:30', actualizada: fecha(-115), activa: true },
        { id: 'r4', codigo: 'A16', color: 'morado', destino: 'Bosa Recreo (alimentador)', zona: 'Bosa', paraderoId: 'p1', ultimoServicio: '21:15', actualizada: fecha(-46), activa: true },
        { id: 'r5', codigo: 'K07', color: 'rojo', destino: 'Kennedy Central', zona: 'Kennedy', paraderoId: 'p2', ultimoServicio: '22:45', actualizada: fecha(-44), activa: true },
        { id: 'r6', codigo: 'K23', color: 'ocre', destino: 'Patio Bonito', zona: 'Kennedy', paraderoId: 'p3', ultimoServicio: '22:25', actualizada: fecha(-23), activa: true },
        { id: 'r7', codigo: 'H75', color: 'verde', destino: 'Soacha San Mateo', zona: 'Soacha', paraderoId: 'p3', ultimoServicio: '22:05', actualizada: fecha(-28), activa: true },
        { id: 'r8', codigo: 'S33', color: 'rosa', destino: 'Suba Rincón', zona: 'Suba', paraderoId: 'p4', ultimoServicio: '22:10', actualizada: fecha(-42), activa: true }
      ],

      novedades: [
        { id: 'n1', cursoId: 'BD-N2', fecha: hoy, tipo: 'cambio', salonNuevo: 'C-304', referencia: 'Sube por la escalera junto a la cafetería.', autor: 'docente.demo@ibero.edu.co', creado: new Date(Date.now() - 2 * 3600e3).toISOString(), activa: true }
      ],

      grupos: [
        { id: 'g1', rutaId: 'r1', fecha: hoy, hora: '21:50', punto: 'Portería principal', cupo: 6, creador: 'andres.pinto@ibero.edu.co', integrantes: ['andres.pinto@ibero.edu.co', 'camila.rios@ibero.edu.co'], estado: 'activo' },
        { id: 'g2', rutaId: 'r1', fecha: hoy, hora: '22:00', punto: 'Bloque A, primer piso', cupo: 3, creador: 'laura.gil@ibero.edu.co', integrantes: ['laura.gil@ibero.edu.co', 'julian.mora@ibero.edu.co', 'camila.rios@ibero.edu.co'], estado: 'activo' },
        { id: 'g3', rutaId: 'r2', fecha: hoy, hora: '21:15', punto: 'Bloque A, primer piso', cupo: 5, creador: 'laura.gil@ibero.edu.co', integrantes: ['laura.gil@ibero.edu.co'], estado: 'activo' },
        { id: 'g4', rutaId: 'r1', fecha: fecha(-2), hora: '21:55', punto: 'Portería principal', cupo: 6, creador: 'mayra.roa@ibero.edu.co', integrantes: ['mayra.roa@ibero.edu.co', 'andres.pinto@ibero.edu.co', 'camila.rios@ibero.edu.co', 'laura.gil@ibero.edu.co'], estado: 'activo' },
        { id: 'g5', rutaId: 'r2', fecha: fecha(-4), hora: '21:10', punto: 'Bloque A, primer piso', cupo: 4, creador: 'laura.gil@ibero.edu.co', integrantes: ['laura.gil@ibero.edu.co', 'mayra.roa@ibero.edu.co'], estado: 'activo' }
      ],

      calificaciones: [].concat(
        calificacionesDe('p1', 24, 91, 74, 1, ['Bien iluminado hasta la esquina; después del puente se pone solo.', 'Hay vendedores hasta las 10 y eso da tranquilidad.']),
        calificacionesDe('p2', 31, 65, 56, 4, ['Muy oscuro después de las 9 p. m.', 'Poca gente esperando; mejor ir en grupo.']),
        calificacionesDe('p3', 18, 52, 43, 2, ['El parque queda solo después de las 9:30.']),
        calificacionesDe('p4', 15, 64, 60, 0, ['Paradero amplio y con buena luz.'])
      ),

      notificaciones: [],
      envios: []
    };
  }

  var api = { crear: crear, fecha: fecha };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else global.URSemilla = api;
})(this);
