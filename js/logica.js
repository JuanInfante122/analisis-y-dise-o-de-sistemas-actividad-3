/* ÚltimaRuta: reglas del negocio (funciones puras, sin acceso al DOM ni al almacenamiento).
   Se usan en el navegador (window.URLogica) y en las pruebas con Node (module.exports). */
(function (global) {
  'use strict';

  var DOMINIO = 'ibero.edu.co';
  var MARGEN_DEFECTO = 5;        // RQF005: 5 minutos de margen
  var MIN_PRONTO = 15;           // RQF006: "¡pronto!" con 15 min o menos
  var DIAS_POR_VERIFICAR = 60;   // RQNF008
  var CUPO_MIN = 2, CUPO_MAX = 8; // RQF009
  var MAX_COMENTARIO = 200;      // RQF018
  var MAX_REFERENCIA = 80;

  // ---------- Horas ----------
  /** "22:20" -> 1340 minutos desde la medianoche. */
  function aMin(hhmm) {
    if (typeof hhmm !== 'string' || !/^\d{1,2}:\d{2}$/.test(hhmm)) return NaN;
    var p = hhmm.split(':').map(Number);
    if (p[0] > 23 || p[1] > 59) return NaN;
    return p[0] * 60 + p[1];
  }
  /** 1326 -> "22:06" */
  function aHHMM(min) {
    var m = ((min % 1440) + 1440) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  /** 1326 -> "10:06 p. m." (RQNF011) */
  function formato12(min) {
    var m = ((min % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    var suf = h >= 12 ? 'p. m.' : 'a. m.';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + String(mm).padStart(2, '0') + ' ' + suf;
  }
  /** 54 -> "54 min"; 125 -> "2 h 5 min" */
  function duracion(min) {
    if (min < 60) return min + ' min';
    var h = Math.floor(min / 60), m = min % 60;
    return h + ' h' + (m ? ' ' + m + ' min' : '');
  }

  // ---------- Hora límite y estado de la ruta ----------
  /** RQF005: último servicio menos la caminata desde el bloque menos el margen. */
  function horaLimite(ultimoServicio, caminataMin, margen) {
    var u = typeof ultimoServicio === 'number' ? ultimoServicio : aMin(ultimoServicio);
    var mg = margen == null ? MARGEN_DEFECTO : margen;
    return u - caminataMin - mg;
  }

  function diasEntre(desdeISO, hastaISO) {
    return Math.floor((Date.parse(hastaISO) - Date.parse(desdeISO)) / 86400000);
  }

  /** RQNF008: más de 60 días sin actualizar. */
  function porVerificar(actualizadaISO, hoyISO) {
    return diasEntre(actualizadaISO, hoyISO) > DIAS_POR_VERIFICAR;
  }

  /**
   * RQF006: estado de una ruta según la hora actual.
   * Devuelve {clave: 'ok'|'pronto'|'off'|'verificar', texto, faltan}.
   * "Sin servicio" manda sobre "por verificar"; "por verificar" manda sobre "a tiempo" y "¡pronto!".
   */
  function estadoRuta(limiteMin, ahoraMin, actualizadaISO, hoyISO) {
    var faltan = limiteMin - ahoraMin;
    if (faltan < 0) return { clave: 'off', texto: 'Sin servicio', faltan: faltan };
    if (actualizadaISO && hoyISO && porVerificar(actualizadaISO, hoyISO)) return { clave: 'verificar', texto: 'Por verificar', faltan: faltan };
    if (faltan <= MIN_PRONTO) return { clave: 'pronto', texto: '¡Pronto!', faltan: faltan };
    return { clave: 'ok', texto: 'A tiempo', faltan: faltan };
  }

  /** Ordena por hora límite; las rutas sin servicio van al final (HU-02). */
  function ordenarRutas(lista) {
    return lista.slice().sort(function (a, b) {
      var offA = a.estado.clave === 'off' ? 1 : 0, offB = b.estado.clave === 'off' ? 1 : 0;
      if (offA !== offB) return offA - offB;
      return a.limite - b.limite;
    });
  }

  // ---------- Clases del día ----------
  /** Aplica las novedades de hoy a las clases del estudiante (HU-09). */
  function clasesDelDia(cursos, salones, novedades, hoyISO) {
    return cursos.map(function (c) {
      var nov = novedades.filter(function (n) { return n.cursoId === c.id && n.fecha === hoyISO && n.activa !== false; })
        .sort(function (a, b) { return a.creado < b.creado ? 1 : -1; })[0];
      var salonId = nov && nov.tipo === 'cambio' ? nov.salonNuevo : c.salon;
      return {
        curso: c,
        novedad: nov || null,
        cancelada: !!(nov && nov.tipo === 'cancelada'),
        salon: salones.find(function (s) { return s.id === salonId; }) || null,
        inicio: aMin(c.inicio),
        fin: aMin(c.fin)
      };
    });
  }

  /** Última clase que sí se dicta. Si todas se cancelaron, devuelve null. */
  function ultimaClase(clases) {
    var vig = clases.filter(function (x) { return !x.cancelada; });
    if (!vig.length) return null;
    return vig.sort(function (a, b) { return b.fin - a.fin; })[0];
  }

  /**
   * Elige la ruta que se muestra en el inicio.
   * Con clase vigente: la primera ruta confiable que permite quedarse hasta el final;
   * si ninguna alcanza, la que permite quedarse más tiempo.
   * Sin clases (canceladas): la primera que todavía tiene servicio.
   */
  function rutaSugerida(rutasCalc, finClase) {
    var vivas = rutasCalc.filter(function (r) { return r.estado.clave !== 'off'; });
    if (!vivas.length) return null;
    var orden = vivas.slice().sort(function (a, b) { return a.limite - b.limite; });
    if (finClase == null) return orden[0];
    var confiables = orden.filter(function (r) { return r.estado.clave !== 'verificar'; });
    var base = confiables.length ? confiables : orden;
    var alcanzan = base.filter(function (r) { return r.limite >= finClase; });
    return alcanzan.length ? alcanzan[0] : base[base.length - 1];
  }

  // ---------- Correo ----------
  function esCorreoInstitucional(correo) {
    if (typeof correo !== 'string') return false;
    var m = correo.trim().toLowerCase().match(/^[a-z0-9._%+-]+@([a-z0-9.-]+)$/);
    return !!m && m[1] === DOMINIO;
  }

  // ---------- Grupos ----------
  /** RQF009 y criterios de HU-04. Devuelve un objeto con los errores por campo. */
  function validarGrupo(g, limiteMin, integrantesActuales) {
    var e = {};
    if (!g.punto) e.punto = 'Elige un punto de encuentro dentro del campus.';
    var h = aMin(g.hora);
    if (isNaN(h)) e.hora = 'Escribe la hora a la que van a salir.';
    else if (h > limiteMin) e.hora = 'La hora debe ser antes de ' + formato12(limiteMin) + '';
    var c = Number(g.cupo);
    if (!Number.isInteger(c) || c < CUPO_MIN || c > CUPO_MAX) e.cupo = 'El cupo debe estar entre 2 y 8 personas.';
    else if (integrantesActuales && c < integrantesActuales) e.cupo = 'Ya hay ' + integrantesActuales + ' personas en el grupo.';
    return e;
  }

  /** HU-05: reglas para unirse. */
  function puedeUnirse(grupo, correo) {
    if (grupo.estado !== 'activo') return { ok: false, motivo: 'Este grupo ya no está activo.' };
    if (grupo.integrantes.indexOf(correo) >= 0) return { ok: false, motivo: 'Ya estás en este grupo.' };
    if (grupo.integrantes.length >= grupo.cupo) return { ok: false, motivo: 'Grupo lleno' };
    return { ok: true };
  }

  /** Grupo que mejor encaja con la salida: activo, con cupo, antes de la hora límite y lo más cerca del fin de la clase. */
  function grupoSugerido(grupos, correo, limiteMin, finClase, ahoraMin) {
    var desde = Math.max(finClase == null ? ahoraMin : finClase, ahoraMin);
    var cand = grupos.filter(function (g) {
      var h = aMin(g.hora);
      return puedeUnirse(g, correo).ok && h <= limiteMin && h >= ahoraMin;
    });
    cand.sort(function (a, b) { return Math.abs(aMin(a.hora) - desde) - Math.abs(aMin(b.hora) - desde); });
    return cand[0] || null;
  }

  // ---------- Calificaciones ----------
  function semanaISO(fechaISO) {
    var d = new Date(fechaISO + 'T12:00:00Z');
    var dia = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dia);
    var inicio = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    var sem = Math.ceil(((d - inicio) / 86400000 + 1) / 7);
    return d.getUTCFullYear() + '-W' + String(sem).padStart(2, '0');
  }

  /** RQF018: una calificación por paradero por semana. */
  function puedeCalificar(cals, paraderoId, correo, hoyISO) {
    var s = semanaISO(hoyISO);
    return !cals.some(function (c) { return c.paraderoId === paraderoId && c.autor === correo && semanaISO(c.fecha) === s; });
  }

  function validarCalificacion(c) {
    var e = {};
    [['seguridad', 'seguridad'], ['iluminacion', 'iluminación']].forEach(function (p) {
      var v = Number(c[p[0]]);
      if (!Number.isInteger(v) || v < 1 || v > 5) e[p[0]] = 'Elige de 1 a 5 estrellas en ' + p[1] + '.';
    });
    if ((c.comentario || '').length > MAX_COMENTARIO) e.comentario = 'El comentario tiene más de 200 caracteres.';
    return e;
  }

  function promedio(nums) {
    if (!nums.length) return null;
    return Math.round(nums.reduce(function (s, n) { return s + n; }, 0) / nums.length * 10) / 10;
  }

  /** Resumen de un paradero (HU-11 y reporte de Bienestar). Nunca incluye a los autores (RQNF013). */
  function resumenParadero(cals, paraderoId) {
    var de = cals.filter(function (c) { return c.paraderoId === paraderoId; });
    var recientes = de.filter(function (c) { return c.comentario; })
      .sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; }).slice(0, 2)
      .map(function (c) { return c.comentario; });
    return {
      total: de.length,
      seguridad: promedio(de.map(function (c) { return c.seguridad; })),
      iluminacion: promedio(de.map(function (c) { return c.iluminacion; })),
      reportes: de.filter(function (c) { return c.reporteZona; }).length,
      comentarios: recientes
    };
  }

  // ---------- Novedades ----------
  function validarNovedad(n, salonHabitual) {
    var e = {};
    if (!n.cursoId) e.curso = 'Elige la clase.';
    if (n.tipo !== 'cambio' && n.tipo !== 'cancelada') e.tipo = 'Indica qué pasó con la clase.';
    if (n.tipo === 'cambio') {
      if (!n.salonNuevo) e.salon = 'Indica el salón nuevo.';
      else if (n.salonNuevo === salonHabitual) e.salon = 'Ese es el salón de siempre. Elige el salón nuevo.';
    }
    if ((n.referencia || '').length > MAX_REFERENCIA) e.referencia = 'Máximo 80 caracteres.';
    return e;
  }

  // ---------- Rutas (Bienestar) ----------
  function validarRuta(r) {
    var e = {};
    if (!r.codigo || !/^[A-Z0-9]{2,4}$/.test(r.codigo)) e.codigo = 'Usa de 2 a 4 letras o números, por ejemplo T21.';
    if (!r.destino || !r.destino.trim()) e.destino = 'Escribe el destino.';
    if (!r.zona) e.zona = 'Elige la zona.';
    if (!r.paraderoId) e.paradero = 'Elige el paradero.';
    if (isNaN(aMin(r.ultimoServicio))) e.ultimo = 'Escribe la hora del último servicio.';
    return e;
  }

  var api = {
    DOMINIO: DOMINIO, MARGEN_DEFECTO: MARGEN_DEFECTO, MIN_PRONTO: MIN_PRONTO, DIAS_POR_VERIFICAR: DIAS_POR_VERIFICAR,
    CUPO_MIN: CUPO_MIN, CUPO_MAX: CUPO_MAX, MAX_COMENTARIO: MAX_COMENTARIO, MAX_REFERENCIA: MAX_REFERENCIA,
    aMin: aMin, aHHMM: aHHMM, formato12: formato12, duracion: duracion,
    horaLimite: horaLimite, diasEntre: diasEntre, porVerificar: porVerificar, estadoRuta: estadoRuta, ordenarRutas: ordenarRutas,
    clasesDelDia: clasesDelDia, ultimaClase: ultimaClase, rutaSugerida: rutaSugerida,
    esCorreoInstitucional: esCorreoInstitucional,
    validarGrupo: validarGrupo, puedeUnirse: puedeUnirse, grupoSugerido: grupoSugerido,
    semanaISO: semanaISO, puedeCalificar: puedeCalificar, validarCalificacion: validarCalificacion, promedio: promedio, resumenParadero: resumenParadero,
    validarNovedad: validarNovedad, validarRuta: validarRuta
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else global.URLogica = api;
})(this);
