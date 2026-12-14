/* ÚltimaRuta: manejo y persistencia de datos (capa de servicios).
   Guarda todo en el almacenamiento local del navegador (RQNF007). Recibe el almacenamiento
   por parámetro para poder probarse en Node con un almacenamiento en memoria. */
(function (global) {
  'use strict';
  var L = typeof module === 'object' && module.exports ? require('./logica.js') : global.URLogica;
  var Semilla = typeof module === 'object' && module.exports ? require('./semilla.js') : global.URSemilla;

  var CLAVE = 'ur-datos-v3', CLAVE_SESION = 'ur-sesion', CLAVE_HORA = 'ur-hora-demo';

  function memoria() {
    var m = {};
    return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } };
  }

  function Error_(mensaje, campos) { var e = new Error(mensaje); e.campos = campos || {}; e.esValidacion = true; return e; }
  function id(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function crearRepositorio(storage, reloj) {
    var st = storage || memoria();
    var ahoraReal = reloj || function () { return new Date(); };
    var d;

    function leer(k) { try { return st.getItem(k); } catch (e) { return null; } }
    function escribir(k, v) { try { st.setItem(k, v); } catch (e) { /* sin almacenamiento: queda en memoria */ } }
    function borrar(k) { try { st.removeItem(k); } catch (e) { /* nada */ } }

    function cargar() {
      try { d = JSON.parse(leer(CLAVE)); } catch (e) { d = null; }
      if (!d || d.version !== 3) { d = Semilla.crear(); guardar(); }
    }
    function guardar() { escribir(CLAVE, JSON.stringify(d)); }
    function reiniciar() { d = Semilla.crear(); guardar(); }
    cargar();

    // ---------- Reloj (permite fijar una hora de prueba para las sesiones de usabilidad) ----------
    function ahora() {
      var r = ahoraReal();
      var hoy = r.getFullYear() + '-' + String(r.getMonth() + 1).padStart(2, '0') + '-' + String(r.getDate()).padStart(2, '0');
      var demo = leer(CLAVE_HORA);
      var min = demo && !isNaN(L.aMin(demo)) ? L.aMin(demo) : r.getHours() * 60 + r.getMinutes();
      return { min: min, hoy: hoy, simulada: !!(demo && !isNaN(L.aMin(demo))) };
    }
    function fijarHoraPrueba(hhmm) { if (hhmm) escribir(CLAVE_HORA, hhmm); else borrar(CLAVE_HORA); }

    // ---------- Consultas básicas ----------
    function usuario(correo) { return d.usuarios.find(function (u) { return u.correo === correo; }) || null; }
    function ruta(rid) { return d.rutas.find(function (r) { return r.id === rid; }) || null; }
    function paradero(pid) { return d.paraderos.find(function (p) { return p.id === pid; }) || null; }
    function curso(cid) { return d.cursos.find(function (c) { return c.id === cid; }) || null; }
    function salon(sid) { return d.salones.find(function (s) { return s.id === sid; }) || null; }
    function grupo(gid) { return d.grupos.find(function (g) { return g.id === gid; }) || null; }
    function primerNombre(correo) { var u = usuario(correo); return u ? u.nombre.split(' ')[0] : correo.split('@')[0]; }

    // ---------- Sesión (HU-07) ----------
    function sesion() { var c = leer(CLAVE_SESION); return c ? usuario(c) : null; }
    function ingresar(correo) {
      var c = (correo || '').trim().toLowerCase();
      if (!L.esCorreoInstitucional(c)) throw Error_('Usa tu correo institucional (@ibero.edu.co).', { correo: 'Usa tu correo institucional (@ibero.edu.co).' });
      var u = usuario(c);
      if (!u) throw Error_('No encontramos una cuenta con ese correo.', { correo: 'No encontramos una cuenta con ese correo. Si es tu primera vez, crea tu cuenta.' });
      escribir(CLAVE_SESION, u.correo);
      return u;
    }
    function salir() { borrar(CLAVE_SESION); }

    function registrar(datos) {
      var e = {};
      var correo = (datos.correo || '').trim().toLowerCase();
      var nombre = (datos.nombre || '').trim();
      if (nombre.length < 3) e.nombre = 'Escribe tu nombre.';
      if (!L.esCorreoInstitucional(correo)) e.correo = 'Usa tu correo institucional (@ibero.edu.co).';
      else if (usuario(correo)) e.correo = 'Ya hay una cuenta con ese correo. Ingresa desde la pantalla anterior.';
      if (d.zonas.indexOf(datos.zona) < 0) e.zona = 'Elige tu zona de destino.';
      if (!datos.cursos || !datos.cursos.length) e.cursos = 'Elige al menos una clase.';
      if (Object.keys(e).length) throw Error_('Revisa los campos marcados.', e);
      var u = { correo: correo, nombre: nombre, rol: 'estudiante', zona: datos.zona, margen: Number(datos.margen) || L.MARGEN_DEFECTO, cursos: datos.cursos.slice() };
      d.usuarios.push(u); guardar(); escribir(CLAVE_SESION, correo);
      return u;
    }
    function actualizarPerfil(correo, cambios) {
      var u = usuario(correo);
      if (cambios.zona && d.zonas.indexOf(cambios.zona) >= 0) u.zona = cambios.zona;
      if (cambios.margen != null) u.margen = Number(cambios.margen);
      if (cambios.cursos && cambios.cursos.length) u.cursos = cambios.cursos.slice();
      guardar(); return u;
    }

    // ---------- Movilidad: clases, hora límite y rutas (HU-01, HU-02, HU-03, HU-09) ----------
    function clasesDe(u, hoy) {
      var cursos = (u.cursos || []).map(curso).filter(Boolean);
      return L.clasesDelDia(cursos, d.salones, d.novedades, hoy);
    }

    /** Bloque desde donde se mide la caminata: el de la última clase vigente o la portería. */
    function origen(u, hoy) {
      var ult = L.ultimaClase(clasesDe(u, hoy));
      return ult && ult.salon ? { bloque: ult.salon.bloque, clase: ult } : { bloque: 'P', clase: null };
    }

    function calcularRuta(r, u, o, t) {
      var p = paradero(r.paraderoId);
      var caminata = p.caminata[o.bloque] != null ? p.caminata[o.bloque] : p.caminata.P;
      var limite = L.horaLimite(r.ultimoServicio, caminata, u.margen != null ? u.margen : L.MARGEN_DEFECTO);
      var grupos = gruposDeRuta(r.id, t.hoy);
      return { ruta: r, paradero: p, caminata: caminata, limite: limite, estado: L.estadoRuta(limite, t.min, r.actualizada, t.hoy), grupos: grupos.length };
    }

    function rutasPara(u, zona) {
      var t = ahora(), o = origen(u, t.hoy);
      var lista = d.rutas.filter(function (r) { return r.activa && (!zona || r.zona === zona); })
        .map(function (r) { return calcularRuta(r, u, o, t); });
      return { origen: o, rutas: L.ordenarRutas(lista), ahora: t };
    }

    function detalleRuta(u, rid) {
      var r = ruta(rid); if (!r) return null;
      var t = ahora(), o = origen(u, t.hoy);
      var c = calcularRuta(r, u, o, t);
      c.origen = o; c.ahora = t;
      c.resumen = L.resumenParadero(d.calificaciones, r.paraderoId);
      c.listaGrupos = gruposDeRuta(r.id, t.hoy);
      return c;
    }

    /** Todo lo que necesita el panel principal. */
    function panel(u) {
      var t = ahora();
      var clases = clasesDe(u, t.hoy);
      var ult = L.ultimaClase(clases);
      var datos = rutasPara(u, u.zona);
      var fin = ult && ult.fin > t.min ? ult.fin : null; // si la clase ya terminó, cuenta desde ahora
      var sug = L.rutaSugerida(datos.rutas, fin);
      var res = { ahora: t, fin: fin, clases: clases, ultima: ult, origen: datos.origen, rutas: datos.rutas, sugerida: sug, notificaciones: notificacionesDe(u.correo) };
      if (sug) {
        var gs = gruposDeRuta(sug.ruta.id, t.hoy);
        res.misGrupos = gs.filter(function (g) { return g.integrantes.indexOf(u.correo) >= 0; });
        res.grupoSugerido = res.misGrupos.length ? null : L.grupoSugerido(gs, u.correo, sug.limite, fin, t.min);
        res.otrosGrupos = gs.length;
        res.resumen = L.resumenParadero(d.calificaciones, sug.ruta.paraderoId);
      }
      return res;
    }

    // ---------- Grupos de salida (HU-04, HU-05, HU-06) ----------
    function gruposDeRuta(rid, hoy) {
      return d.grupos.filter(function (g) { return g.rutaId === rid && g.fecha === hoy && g.estado === 'activo'; })
        .sort(function (a, b) { return L.aMin(a.hora) - L.aMin(b.hora); });
    }
    function misGrupos(correo) {
      var t = ahora();
      var mios = d.grupos.filter(function (g) { return g.integrantes.indexOf(correo) >= 0 || g.creador === correo; });
      var hace7 = Semilla.fecha(-7);
      return {
        activos: mios.filter(function (g) { return g.fecha === t.hoy && g.estado === 'activo'; }).sort(function (a, b) { return L.aMin(a.hora) - L.aMin(b.hora); }),
        historial: mios.filter(function (g) { return g.fecha < t.hoy && g.fecha >= hace7 || (g.fecha === t.hoy && g.estado !== 'activo'); })
          .sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; })
      };
    }
    function limiteDe(u, rid) { return detalleRuta(u, rid).limite; }

    function crearGrupo(u, datos) {
      var r = ruta(datos.rutaId); if (!r || !r.activa) throw Error_('La ruta no está disponible.');
      var e = L.validarGrupo(datos, limiteDe(u, r.id));
      if (d.puntosEncuentro.indexOf(datos.punto) < 0) e.punto = 'Elige un punto de encuentro dentro del campus.';
      if (Object.keys(e).length) throw Error_('Revisa los campos marcados.', e);
      var g = { id: id('g'), rutaId: r.id, fecha: ahora().hoy, hora: datos.hora, punto: datos.punto, cupo: Number(datos.cupo), creador: u.correo, integrantes: [u.correo], estado: 'activo' };
      d.grupos.push(g); guardar(); return g;
    }
    function editarGrupo(u, gid, datos) {
      var g = grupo(gid); if (!g) throw Error_('El grupo no existe.');
      if (g.creador !== u.correo) throw Error_('Solo quien creó el grupo puede editarlo.');
      var e = L.validarGrupo(datos, limiteDe(u, g.rutaId), g.integrantes.length);
      if (d.puntosEncuentro.indexOf(datos.punto) < 0) e.punto = 'Elige un punto de encuentro dentro del campus.';
      if (Object.keys(e).length) throw Error_('Revisa los campos marcados.', e);
      g.hora = datos.hora; g.punto = datos.punto; g.cupo = Number(datos.cupo);
      notificar(g.integrantes.filter(function (c) { return c !== u.correo; }), 'El grupo de ' + primerNombre(u.correo) + ' cambió: ahora salen a las ' + L.formato12(L.aMin(g.hora)) + ' desde ' + g.punto.toLowerCase() + '.');
      guardar(); return g;
    }
    function unirse(u, gid) {
      var g = grupo(gid); if (!g) throw Error_('El grupo no existe.');
      var v = L.puedeUnirse(g, u.correo);
      if (!v.ok) throw Error_(v.motivo === 'Grupo lleno' ? 'Este grupo ya está lleno. Puedes crear el tuyo.' : v.motivo);
      g.integrantes.push(u.correo); guardar(); return g;
    }
    function salirDeGrupo(u, gid) {
      var g = grupo(gid); if (!g) throw Error_('El grupo no existe.');
      if (g.creador === u.correo) throw Error_('Creaste este grupo: puedes cancelarlo, pero no salir de él.');
      g.integrantes = g.integrantes.filter(function (c) { return c !== u.correo; });
      notificar([g.creador], primerNombre(u.correo) + ' salió de tu grupo de las ' + L.formato12(L.aMin(g.hora)) + '.');
      guardar(); return g;
    }
    function cancelarGrupo(u, gid) {
      var g = grupo(gid); if (!g) throw Error_('El grupo no existe.');
      if (g.creador !== u.correo) throw Error_('Solo quien creó el grupo puede cancelarlo.');
      g.estado = 'cancelado';
      notificar(g.integrantes.filter(function (c) { return c !== u.correo; }), primerNombre(u.correo) + ' canceló el grupo de las ' + L.formato12(L.aMin(g.hora)) + '. Busca otro grupo o crea el tuyo.');
      guardar(); return g;
    }

    // ---------- Notificaciones en pantalla (RQF011) ----------
    function notificar(correos, texto) {
      correos.forEach(function (c) { d.notificaciones.push({ id: id('m'), para: c, texto: texto, creado: new Date().toISOString(), leida: false }); });
    }
    function notificacionesDe(correo) { return d.notificaciones.filter(function (n) { return n.para === correo && !n.leida; }); }
    function marcarLeida(nid) { var n = d.notificaciones.find(function (x) { return x.id === nid; }); if (n) { n.leida = true; guardar(); } }

    // ---------- Calificaciones (HU-11, HU-12) ----------
    function puedeCalificar(u, pid) { return L.puedeCalificar(d.calificaciones, pid, u.correo, ahora().hoy); }
    function calificar(u, pid, datos) {
      if (!paradero(pid)) throw Error_('El paradero no existe.');
      if (!puedeCalificar(u, pid)) throw Error_('Ya calificaste este paradero esta semana. Podrás hacerlo de nuevo el lunes.');
      var c = { seguridad: Number(datos.seguridad), iluminacion: Number(datos.iluminacion), comentario: (datos.comentario || '').trim(), reporteZona: !!datos.reporteZona };
      var e = L.validarCalificacion(c);
      if (Object.keys(e).length) throw Error_('Revisa los campos marcados.', e);
      c.id = id('c'); c.paraderoId = pid; c.autor = u.correo; c.fecha = ahora().hoy;
      d.calificaciones.push(c); guardar();
      return L.resumenParadero(d.calificaciones, pid);
    }
    function reporteParaderos() {
      return d.paraderos.map(function (p) {
        var r = L.resumenParadero(d.calificaciones, p.id);
        r.paradero = p;
        r.envio = d.envios.filter(function (e) { return e.paraderoId === p.id; }).slice(-1)[0] || null;
        return r;
      }).sort(function (a, b) { return (a.seguridad == null ? 9 : a.seguridad) - (b.seguridad == null ? 9 : b.seguridad); });
    }
    function enviarAVigilancia(pid) { d.envios.push({ paraderoId: pid, fecha: ahora().hoy }); guardar(); }

    // ---------- Novedades de clase (HU-10) ----------
    function cursosDeDocente(u) { return d.cursos.filter(function (c) { return c.docente === u.correo; }); }
    function publicarNovedad(u, datos) {
      var c = curso(datos.cursoId);
      if (!c || c.docente !== u.correo) throw Error_('Solo puedes registrar novedades de tus clases.', { curso: 'Elige una de tus clases.' });
      var e = L.validarNovedad(datos, c.salon);
      if (datos.tipo === 'cambio' && datos.salonNuevo && !salon(datos.salonNuevo)) e.salon = 'Ese salón no existe.';
      if (Object.keys(e).length) throw Error_('Revisa los campos marcados.', e);
      d.novedades.forEach(function (n) { if (n.cursoId === c.id && n.fecha === datos.fecha) n.activa = false; });
      var n = { id: id('n'), cursoId: c.id, fecha: datos.fecha, tipo: datos.tipo, salonNuevo: datos.tipo === 'cambio' ? datos.salonNuevo : null,
        referencia: (datos.referencia || '').trim(), autor: u.correo, creado: new Date().toISOString(), activa: true };
      d.novedades.push(n); guardar();
      return { novedad: n, estudiantes: d.usuarios.filter(function (x) { return x.rol === 'estudiante' && (x.cursos || []).indexOf(c.id) >= 0; }).length };
    }
    function novedadesDeDocente(u) {
      return d.novedades.filter(function (n) { return n.autor === u.correo && n.activa; }).sort(function (a, b) { return a.creado < b.creado ? 1 : -1; });
    }
    function retirarNovedad(u, nid) {
      var n = d.novedades.find(function (x) { return x.id === nid; });
      if (!n || n.autor !== u.correo) throw Error_('Solo puedes retirar tus avisos.');
      n.activa = false; guardar();
    }

    // ---------- Rutas (HU-08, Bienestar) ----------
    function rutasBienestar() {
      var t = ahora();
      return d.rutas.map(function (r) { return { ruta: r, paradero: paradero(r.paraderoId), verificar: L.porVerificar(r.actualizada, t.hoy) }; });
    }
    function guardarRuta(datos) {
      var r = {
        codigo: (datos.codigo || '').trim().toUpperCase(), destino: (datos.destino || '').trim(), zona: datos.zona,
        paraderoId: datos.paraderoId, ultimoServicio: datos.ultimoServicio
      };
      var e = L.validarRuta(r);
      var repetida = d.rutas.find(function (x) { return x.codigo === r.codigo && x.id !== datos.id; });
      if (repetida) e.codigo = 'Ya existe una ruta con ese código.';
      if (Object.keys(e).length) throw Error_('Revisa los campos marcados.', e);
      var hoy = ahora().hoy;
      if (datos.id) { var x = ruta(datos.id); Object.assign(x, r, { actualizada: hoy }); guardar(); return x; }
      var colores = ['verde', 'ocre', 'azul', 'morado', 'rojo', 'rosa'];
      var nueva = Object.assign({ id: id('r'), color: colores[d.rutas.length % colores.length], actualizada: hoy, activa: true }, r);
      d.rutas.push(nueva); guardar(); return nueva;
    }
    function alternarRuta(rid) { var r = ruta(rid); r.activa = !r.activa; guardar(); return r; }
    function verificarRuta(rid) { var r = ruta(rid); r.actualizada = ahora().hoy; guardar(); return r; }

    return {
      datos: function () { return d; }, guardar: guardar, reiniciar: reiniciar, ahora: ahora, fijarHoraPrueba: fijarHoraPrueba,
      usuario: usuario, ruta: ruta, paradero: paradero, curso: curso, salon: salon, grupo: grupo, primerNombre: primerNombre,
      sesion: sesion, ingresar: ingresar, salir: salir, registrar: registrar, actualizarPerfil: actualizarPerfil,
      clasesDe: clasesDe, rutasPara: rutasPara, detalleRuta: detalleRuta, panel: panel,
      gruposDeRuta: gruposDeRuta, misGrupos: misGrupos, crearGrupo: crearGrupo, editarGrupo: editarGrupo, unirse: unirse, salirDeGrupo: salirDeGrupo, cancelarGrupo: cancelarGrupo,
      notificacionesDe: notificacionesDe, marcarLeida: marcarLeida,
      puedeCalificar: puedeCalificar, calificar: calificar, reporteParaderos: reporteParaderos, enviarAVigilancia: enviarAVigilancia,
      cursosDeDocente: cursosDeDocente, publicarNovedad: publicarNovedad, novedadesDeDocente: novedadesDeDocente, retirarNovedad: retirarNovedad,
      rutasBienestar: rutasBienestar, guardarRuta: guardarRuta, alternarRuta: alternarRuta, verificarRuta: verificarRuta
    };
  }

  var api = { crearRepositorio: crearRepositorio, memoria: memoria };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else global.URDatos = api;
})(this);
