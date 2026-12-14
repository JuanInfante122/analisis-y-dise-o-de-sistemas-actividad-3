/* ÚltimaRuta: controladores de cada pantalla del MVP.
   Cada página declara <body data-pagina="..."> y aquí se pinta con los datos del repositorio. */
(function () {
  'use strict';
  var U = window.URUI, L = U.L, repo = U.repo, esc = U.esc, ic = U.ic;
  var main = document.querySelector('main');

  function grupoTarjeta(g, u, opciones) {
    var o = opciones || {};
    var r = repo.ruta(g.rutaId);
    var lleno = g.integrantes.length >= g.cupo;
    var estoy = g.integrantes.indexOf(u.correo) >= 0;
    var nombres = g.integrantes.map(function (c) { return c === u.correo ? 'Tú' : repo.primerNombre(c); });
    var accion = '';
    if (o.accion !== false) {
      if (estoy) accion = '<p class="t-pequeno text-secondary-ur m-0">' + ic('check', 'ic-16') + ' Ya estás en este grupo. <a href="mis-grupos.html">Ver en Mis grupos</a></p>';
      else if (lleno) accion = '<button class="btn btn-secundario w-100" type="button" disabled>Grupo lleno</button>';
      else accion = '<button class="btn ' + (o.primario ? 'btn-primary' : 'btn-secundario') + ' w-100" type="button" data-unirse="' + esc(g.id) + '">Unirme a este grupo</button>';
    }
    return '<article class="tarjeta-borde grupo' + (o.primario ? ' tarjeta-marca' : '') + '">' +
      (o.etiqueta ? '<span class="t-etiqueta text-brand-ur">' + esc(o.etiqueta) + '</span>' : '') +
      '<div class="d-flex align-items-center gap-2">' + (o.conRuta ? U.codigoRuta(r) : '') + '<span class="t-fuerte flex-grow-1">Salen a las ' + U.hora(L.aMin(g.hora)) + '</span>' +
      '<span class="t-etiqueta text-secondary-ur">' + g.integrantes.length + ' de ' + g.cupo + '</span></div>' +
      '<div class="dato">' + ic('paradero', 'ic-16') + '<span>Se encuentran en: ' + esc(g.punto) + '</span></div>' +
      '<div class="dato">' + ic('grupo', 'ic-16') + '<span>' + esc(nombres.join(', ')) + '</span></div>' + accion + '</article>';
  }

  function enlazarUnirse(u, destino) {
    main.addEventListener('click', function (e) {
      var b = e.target.closest('[data-unirse]'); if (!b) return;
      try {
        var g = repo.unirse(u, b.getAttribute('data-unirse'));
        U.flash('Te uniste al grupo de las ' + U.hora(L.aMin(g.hora)) + '', 'Encuéntrense en ' + g.punto.toLowerCase() + '. Lo tienes guardado en Mis grupos.');
        U.ir(destino || 'mis-grupos.html');
      } catch (err) { window.urToast(err.message); }
    });
  }

  // ---------- P01 Ingreso ----------
  function ingreso() {
    var u = repo.sesion(); if (u) { U.ir(U.INICIO_ROL[u.rol]); return; }
    var f = document.getElementById('form-ingreso');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); U.limpiarErrores(f);
      try { var x = repo.ingresar(f.correo.value); U.ir(U.INICIO_ROL[x.rol]); }
      catch (err) { U.mostrarErrores(f, err.campos || { correo: err.message }); }
    });
    document.querySelectorAll('[data-demo]').forEach(function (b) {
      b.addEventListener('click', function () { f.correo.value = b.getAttribute('data-demo'); f.requestSubmit(); });
    });
  }

  // ---------- P02 Registro ----------
  function registro() {
    var d = repo.datos(), f = document.getElementById('form-registro');
    f.zona.innerHTML = '<option value="">Elige tu zona</option>' + d.zonas.map(function (z) { return '<option>' + esc(z) + '</option>'; }).join('');
    document.getElementById('lista-cursos').innerHTML = d.cursos.map(function (c) {
      return '<div class="form-check"><input class="form-check-input" type="checkbox" name="cursos" value="' + esc(c.id) + '" id="c-' + esc(c.id) + '">' +
        '<label class="form-check-label" for="c-' + esc(c.id) + '">' + esc(c.nombre) + ', ' + U.hora(L.aMin(c.inicio)) + ' a ' + U.hora(L.aMin(c.fin)) + '</label></div>';
    }).join('');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); U.limpiarErrores(f);
      try {
        var u = repo.registrar({ nombre: f.nombre.value, correo: f.correo.value, zona: f.zona.value, margen: f.margen.value,
          cursos: Array.prototype.map.call(f.querySelectorAll('[name=cursos]:checked'), function (x) { return x.value; }) });
        U.flash('Bienvenida o bienvenido, ' + u.nombre.split(' ')[0] + '.', 'Aquí verás si tu clase cambió y a qué hora debes salir.');
        U.ir('inicio.html');
      } catch (err) { U.mostrarErrores(f, err.campos); }
    });
  }

  // ---------- P03 Inicio (panel principal) ----------
  function inicio() {
    var u = U.requerir('estudiante'); if (!u) return;
    document.getElementById('saludo').textContent = 'Buenas noches, ' + u.nombre.split(' ')[0];
    function pintar() {
      var p = repo.panel(u), h = '';
      p.notificaciones.forEach(function (n) {
        h += '<div class="aviso aviso-info" role="status">' + ic('aviso') + '<div class="flex-grow-1"><p class="t-pequeno">' + esc(n.texto) + '</p></div>' +
          '<button class="btn-icono" type="button" data-leida="' + esc(n.id) + '" aria-label="Marcar como leído">' + ic('x') + '</button></div>';
      });
      // Avisos de clase (HU-09): lo primero que se ve.
      p.clases.filter(function (c) { return c.novedad; }).forEach(function (c) {
        if (c.cancelada) {
          h += '<div class="aviso aviso-cancelada" role="status">' + ic('x') + '<div><p class="t-fuerte">' + esc(c.curso.nombre) + ' se canceló hoy</p>' +
            '<p class="t-pequeno">' + (p.ultima ? 'Tu salida se calcula con tu otra clase.' : 'Ya no tienes más clases. Te mostramos la ruta y los grupos que salen más temprano.') + '</p></div></div>';
        } else {
          var s = c.salon;
          h += '<div class="aviso aviso-cambio" role="status">' + ic('salon') + '<div><p class="t-fuerte">' + esc(c.curso.nombre) + ' cambió de salón</p>' +
            '<p class="t-pequeno">Hoy es en el ' + esc(s.id) + ', bloque ' + esc(s.bloque) + ', piso ' + s.piso + '. ' + esc(c.novedad.referencia || s.referencia) + '</p></div></div>';
        }
      });
      if (!p.clases.some(function (c) { return c.novedad; }) && p.clases.length) {
        h += '<div class="aviso aviso-ok-suave">' + ic('check') + '<div><p class="t-fuerte">Tus clases de hoy siguen igual</p><p class="t-pequeno">' +
          esc(p.clases.map(function (c) { return c.curso.nombre + ' en el ' + c.salon.id; }).join(' y ')) + '.</p></div></div>';
      }
      var s = p.sugerida;
      if (!s) {
        // RQF008: sin servicio.
        h += '<section class="tarjeta d-flex flex-column gap-2"><span class="estado estado-off">' + ic('x') + 'Sin servicio</span>' +
          '<p class="t-fuerte m-0">Ya pasaron las rutas hacia ' + esc(u.zona) + '.</p>' +
          '<p class="m-0">Puedes revisar rutas de otras zonas o comunicarte con Bienestar Universitario en la extensión 1234 (dato simulado).</p>' +
          '<a class="btn btn-secundario w-100" href="rutas.html">Ver otras rutas</a></section>';
      } else {
        var fin = p.fin, msg;
        if (fin == null) msg = p.ultima ? 'Tus clases de hoy ya terminaron. Si sales ahora alcanzas esta ruta.' : 'Hoy no tienes más clases. Si sales ahora alcanzas esta ruta.';
        else if (s.limite >= fin) msg = 'Tu clase termina a las ' + U.hora(fin) + ', así que alcanzas a quedarte hasta el final.';
        else msg = 'Tu clase termina a las ' + U.hora(fin) + ' Tendrías que salir ' + (fin - s.limite) + ' min antes del final.';
        var faltan = s.estado.faltan >= 0 ? 'Faltan ' + L.duracion(s.estado.faltan) + '. ' : '';
        var origen = p.origen.bloque === 'P' ? 'la portería principal' : 'el bloque ' + p.origen.bloque;
        h += '<section class="tarjeta d-flex flex-column gap-2" aria-labelledby="salida"><h2 class="visually-hidden" id="salida">Tu salida de hoy</h2>' +
          '<div class="d-flex align-items-center gap-2 flex-wrap">' + U.codigoRuta(s.ruta) + '<span class="t-fuerte flex-grow-1">Hacia ' + esc(s.ruta.destino) + '</span>' + U.estado(s.estado) + '</div>' +
          '<div><div class="t-etiqueta text-secondary-ur">Sal antes de</div><div class="t-hora num">' + U.hora(s.limite) + '</div></div>' +
          '<p class="m-0">' + faltan + esc(msg) + '</p><hr class="divisor">' +
          '<div class="dato">' + ic('caminata') + '<span>' + s.caminata + ' min a pie desde ' + origen + '</span></div>' +
          '<div class="dato">' + ic('paradero') + '<span>Paradero ' + esc(s.paradero.nombre) + ', ' + esc(s.paradero.lado) + '</span></div>' +
          '<div class="dato">' + ic('seguridad') + '<span>' + (p.resumen.total ? 'Seguridad ' + U.decimal(p.resumen.seguridad) + ' de 5 (' + p.resumen.total + ' calificaciones)' : 'Aún sin calificaciones') + '</span></div>' +
          '<a class="btn btn-secundario w-100 mt-1" href="ruta.html?id=' + esc(s.ruta.id) + '">Ver detalle de la ruta</a></section>';
        // Grupos (HU-04 y HU-05) con una sola acción principal (iteración 2).
        h += '<h2 class="t-seccion m-0">Salir acompañado</h2>';
        if (p.misGrupos.length) {
          h += p.misGrupos.map(function (g) { return grupoTarjeta(g, u, { etiqueta: 'Tu grupo de hoy', primario: true }); }).join('');
        } else if (p.grupoSugerido) {
          h += grupoTarjeta(p.grupoSugerido, u, { etiqueta: 'Te sugerimos este grupo: sale cerca de tu hora', primario: true });
          if (p.otrosGrupos > 1) h += '<a class="btn btn-texto align-self-start px-0" href="ruta.html?id=' + esc(s.ruta.id) + '#grupos">Ver los ' + p.otrosGrupos + ' grupos de esta ruta</a>';
        } else {
          h += '<p class="text-secondary-ur m-0">Aún no hay grupos con cupo hacia este paradero antes de tu hora de salida.</p>';
        }
        if (!p.misGrupos.length) h += '<div class="crear-propio"><p class="t-pequeno text-secondary-ur m-0">¿Ningún grupo te sirve? Crea el tuyo y otros estudiantes podrán unirse.</p>' +
          '<a class="btn btn-texto px-0" href="crear-grupo.html?ruta=' + esc(s.ruta.id) + '">' + ic('mas') + 'Crear mi propio grupo</a></div>';
      }
      main.innerHTML = h;
      U.mostrarFlash(main);
    }
    pintar();
    main.addEventListener('click', function (e) {
      var b = e.target.closest('[data-leida]'); if (b) { repo.marcarLeida(b.getAttribute('data-leida')); pintar(); }
    });
    enlazarUnirse(u, 'mis-grupos.html');
    setInterval(pintar, 30000); // RQNF012: se actualiza sola cada 30 s
  }

  // ---------- P04 Rutas ----------
  function rutas() {
    var u = U.requerir('estudiante'); if (!u) return;
    var d = repo.datos();
    var zona = U.param('zona') || u.zona;
    var chips = document.getElementById('zonas');
    chips.innerHTML = d.zonas.map(function (z) {
      return '<input type="radio" class="btn-check" name="zona" id="z-' + esc(z) + '" value="' + esc(z) + '"' + (z === zona ? ' checked' : '') + '><label class="btn" for="z-' + esc(z) + '">' + esc(z) + '</label>';
    }).join('');
    var lista = document.getElementById('lista-rutas'), nota = document.getElementById('nota-origen');
    function pintar() {
      var res = repo.rutasPara(u, zona);
      nota.textContent = 'Ordenadas por la hora a la que debes salir. Caminata medida desde ' + (res.origen.bloque === 'P' ? 'la portería principal' : 'el bloque ' + res.origen.bloque + ', donde termina tu última clase') + '.';
      if (!res.rutas.length) { lista.innerHTML = '<p class="text-secondary-ur">No encontramos rutas activas hacia ' + esc(zona) + '. Prueba con otra zona.</p>'; return; }
      lista.innerHTML = res.rutas.map(function (x) {
        var off = x.estado.clave === 'off';
        return '<a class="fila-ruta' + (off ? ' sin-servicio' : '') + '" href="ruta.html?id=' + esc(x.ruta.id) + '"><div class="info">' +
          '<div class="d-flex gap-2 align-items-start">' + U.codigoRuta(x.ruta) + '<span class="t-fuerte">Hacia ' + esc(x.ruta.destino) + '</span></div>' +
          '<div class="dato">' + ic('caminata', 'ic-16') + '<span>' + x.caminata + ' min a pie, ' + esc(x.paradero.nombre) + '</span></div>' +
          '<div class="d-flex gap-2 flex-wrap align-items-center">' + U.estado(x.estado) + (x.grupos ? '<span class="t-pequeno text-secondary-ur">' + ic('grupo', 'ic-16') + ' ' + x.grupos + (x.grupos === 1 ? ' grupo' : ' grupos') + '</span>' : '') + '</div></div>' +
          '<div class="limite"><span class="t-pequeno text-secondary-ur">' + (off ? 'Ya pasó' : 'Sal antes de') + '</span><strong class="num">' + (off ? 'Sin servicio' : U.hora(x.limite)) + '</strong></div>' +
          ic('flecha-der', 'text-secondary-ur') + '</a>';
      }).join('');
    }
    chips.addEventListener('change', function (e) { zona = e.target.value; history.replaceState(null, '', '?zona=' + encodeURIComponent(zona)); pintar(); });
    pintar();
  }

  // ---------- P05 Detalle de ruta ----------
  function detalle() {
    var u = U.requerir('estudiante'); if (!u) return;
    var x = repo.detalleRuta(u, U.param('id'));
    if (!x) { main.innerHTML = '<p>No encontramos esa ruta. <a href="rutas.html">Volver a las rutas</a></p>'; return; }
    var r = x.ruta, res = x.resumen, h = '';
    var sug = L.grupoSugerido(x.listaGrupos, u.correo, x.limite, null, x.ahora.min);
    h += '<div class="d-flex align-items-center gap-2">' + U.codigoRuta(r) + '<span class="t-seccion">Hacia ' + esc(r.destino) + '</span></div>' +
      '<section class="tarjeta d-flex flex-column gap-1"><div class="d-flex align-items-center gap-2"><span class="t-etiqueta text-secondary-ur flex-grow-1">' + (x.estado.clave === 'off' ? 'Ya pasó la hora de salida' : 'Sal antes de') + '</span>' + U.estado(x.estado) + '</div>' +
      '<div class="t-hora num">' + U.hora(x.limite) + '</div>' +
      '<p class="t-pequeno text-secondary-ur m-0">Último bus a las ' + U.hora(L.aMin(r.ultimoServicio)) + ' menos ' + x.caminata + ' min de caminata y ' + u.margen + ' de margen.</p></section>' +
      '<div class="d-flex flex-column gap-2">' +
      '<div class="dato dato-cuerpo">' + ic('paradero') + '<span>Paradero ' + esc(x.paradero.nombre) + ', ' + esc(x.paradero.lado) + '</span></div>' +
      '<div class="dato dato-cuerpo">' + ic('caminata') + '<span>' + esc(x.paradero.indicacion) + ' Son ' + x.caminata + ' min desde ' + (x.origen.bloque === 'P' ? 'la portería' : 'el bloque ' + x.origen.bloque) + '.</span></div>' +
      '<div class="dato dato-cuerpo">' + ic('reloj') + '<span>Horario actualizado por Bienestar el ' + U.fechaLarga(r.actualizada) + (x.estado.clave === 'verificar' ? '. Este horario lleva más de 60 días sin verificarse: confírmalo antes de salir.' : '') + '</span></div></div>' +
      '<section class="tarjeta-borde d-flex flex-column gap-2" aria-labelledby="seg"><h2 class="t-fuerte m-0" id="seg">Así califican este paradero</h2>' +
      (res.total ? '<div class="d-flex align-items-center gap-3"><span class="t-pantalla num">' + U.decimal(res.seguridad) + '</span>' + U.estrellas(res.seguridad) + '</div>' +
        '<p class="t-pequeno text-secondary-ur m-0">Seguridad ' + U.decimal(res.seguridad) + ' e iluminación ' + U.decimal(res.iluminacion) + ', de ' + res.total + ' calificaciones.</p>' +
        res.comentarios.map(function (c) { return '<p class="t-pequeno m-0 cita-ur">"' + esc(c) + '"</p>'; }).join('')
        : '<p class="m-0 text-secondary-ur">Aún sin calificaciones.</p>') +
      (repo.puedeCalificar(u, r.paraderoId) ? '<a class="btn btn-texto align-self-start px-0" href="calificar.html?paradero=' + esc(r.paraderoId) + '&ruta=' + esc(r.id) + '">Calificar este paradero</a>'
        : '<p class="t-pequeno text-secondary-ur m-0">' + ic('check', 'ic-16') + ' Ya calificaste este paradero esta semana.</p>') + '</section>' +
      '<div class="d-flex align-items-center" id="grupos"><h2 class="t-seccion m-0 flex-grow-1">Grupos hacia este paradero</h2><span class="t-etiqueta text-secondary-ur">' + x.listaGrupos.length + (x.listaGrupos.length === 1 ? ' activo' : ' activos') + '</span></div>';
    if (!x.listaGrupos.length) h += '<p class="text-secondary-ur m-0">Aún no hay grupos.</p>';
    else h += x.listaGrupos.map(function (g) { return grupoTarjeta(g, u, { primario: sug && sug.id === g.id, etiqueta: sug && sug.id === g.id ? 'El que mejor encaja con tu hora' : '' }); }).join('');
    if (x.estado.clave !== 'off') h += '<div class="crear-propio"><p class="t-pequeno text-secondary-ur m-0">¿Ningún grupo te sirve? Crea el tuyo y otros estudiantes podrán unirse.</p>' +
      '<a class="btn btn-texto px-0" href="crear-grupo.html?ruta=' + esc(r.id) + '">' + ic('mas') + 'Crear mi propio grupo</a></div>';
    main.innerHTML = h;
    U.mostrarFlash(main);
    enlazarUnirse(u, 'mis-grupos.html');
  }

  // ---------- P06 Crear o editar grupo ----------
  function crearGrupo() {
    var u = U.requerir('estudiante'); if (!u) return;
    var gid = U.param('grupo'), g = gid ? repo.grupo(gid) : null;
    var rid = g ? g.rutaId : U.param('ruta');
    var x = repo.detalleRuta(u, rid);
    if (!x) { main.innerHTML = '<p>Elige primero una ruta. <a href="rutas.html">Ver rutas</a></p>'; return; }
    document.querySelector('.barra-superior h1').textContent = g ? 'Editar grupo' : 'Crear grupo de salida';
    document.querySelector('.barra-superior a.btn-icono').href = g ? 'mis-grupos.html' : 'ruta.html?id=' + rid;
    document.getElementById('contexto').innerHTML = U.codigoRuta(x.ruta) + '<span>Hacia ' + esc(x.ruta.destino) + '. Debes salir antes de las ' + U.hora(x.limite) + '</span>';
    var f = document.getElementById('form-grupo');
    f.punto.innerHTML = repo.datos().puntosEncuentro.map(function (p) { return '<option' + (g && g.punto === p ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('');
    var sugerida = Math.max(x.ahora.min, (repo.panel(u).ultima || { fin: x.limite - 10 }).fin);
    f.hora.value = g ? g.hora : L.aHHMM(Math.min(sugerida, x.limite));
    f.hora.max = L.aHHMM(x.limite);
    document.getElementById('ayuda-hora').textContent = 'A qué hora salen juntos desde el campus. Debe ser antes de las ' + U.hora(x.limite) + ', por ejemplo ' + U.hora(Math.min(sugerida, x.limite)) + '';
    f.cupo.value = g ? g.cupo : 4;
    document.getElementById('cupo-out').textContent = f.cupo.value + ' personas';
    document.getElementById('btn-publicar').textContent = g ? 'Guardar cambios' : 'Publicar grupo';
    f.hora.addEventListener('input', function () {
      var mal = f.hora.value && L.aMin(f.hora.value) > x.limite;
      f.hora.classList.toggle('is-invalid', !!mal);
      var m = f.querySelector('[data-error="hora"]'); m.hidden = !mal; m.textContent = mal ? 'La hora debe ser antes de ' + U.hora(x.limite) + '' : '';
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); U.limpiarErrores(f);
      var datos = { rutaId: rid, punto: f.punto.value, hora: f.hora.value, cupo: Number(f.cupo.value) };
      try {
        var res = g ? repo.editarGrupo(u, g.id, datos) : repo.crearGrupo(u, datos);
        U.flash(g ? 'Guardamos los cambios del grupo.' : 'Tu grupo quedó publicado para las ' + U.hora(L.aMin(res.hora)) + '',
          g ? 'Avisamos a los integrantes en su pantalla de inicio.' : 'Los estudiantes que van hacia ' + x.paradero.nombre + ' ya lo ven y pueden unirse. Encuéntrense en ' + res.punto.toLowerCase() + '.');
        U.ir('mis-grupos.html');
      } catch (err) { U.mostrarErrores(f, err.campos); if (!Object.keys(err.campos || {}).length) window.urToast(err.message); }
    });
  }

  // ---------- P07 Mis grupos ----------
  function misGrupos() {
    var u = U.requerir('estudiante'); if (!u) return;
    function pintar() {
      var m = repo.misGrupos(u.correo), h = '<h2 class="t-seccion m-0">Activos hoy</h2>';
      if (!m.activos.length) h += '<p class="text-secondary-ur m-0">No tienes grupos para hoy.</p><a class="btn btn-secundario" href="inicio.html">Buscar un grupo desde el inicio</a>';
      h += m.activos.map(function (g) {
        var r = repo.ruta(g.rutaId), creador = g.creador === u.correo;
        var nombres = g.integrantes.map(function (c) { return c === u.correo ? 'Tú' + (creador ? ' (creador)' : '') : repo.primerNombre(c); });
        return '<article class="tarjeta-borde tarjeta-marca d-flex flex-column gap-2">' +
          '<div class="d-flex align-items-center gap-2">' + U.codigoRuta(r) + '<span class="t-fuerte flex-grow-1">Salen a las ' + U.hora(L.aMin(g.hora)) + '</span><span class="t-etiqueta text-secondary-ur">' + g.integrantes.length + ' de ' + g.cupo + '</span></div>' +
          '<div class="dato">' + ic('paradero') + '<span>Se encuentran en: ' + esc(g.punto) + '. Van al paradero ' + esc(repo.paradero(r.paraderoId).nombre) + '.</span></div>' +
          '<div class="dato">' + ic('grupo') + '<span>' + esc(nombres.join(', ')) + '</span></div>' +
          '<div class="d-flex gap-2 mt-1">' + (creador
            ? '<a class="btn btn-secundario flex-fill" href="crear-grupo.html?grupo=' + esc(g.id) + '">Editar</a><button class="btn btn-peligro flex-fill" type="button" data-cancelar="' + esc(g.id) + '">Cancelar grupo</button>'
            : '<button class="btn btn-peligro flex-fill" type="button" data-salir="' + esc(g.id) + '">Salir del grupo</button>') + '</div></article>';
      }).join('');
      h += '<h2 class="t-seccion m-0 mt-2">Últimos 7 días</h2>';
      h += m.historial.length ? m.historial.map(function (g) {
        var r = repo.ruta(g.rutaId);
        return '<div class="dato dato-cuerpo text-secondary-ur py-2">' + ic(g.estado === 'activo' ? 'check' : 'x') + '<span>' + esc(U.fechaCorta(g.fecha)) + '. ' + esc(r.codigo) + ' desde ' + esc(g.punto.toLowerCase()) + ', ' + g.integrantes.length + ' personas' + (g.estado !== 'activo' ? ' (cancelado)' : '') + '</span></div>';
      }).join('') : '<p class="text-secondary-ur m-0">Sin grupos en los últimos días.</p>';
      main.innerHTML = h;
      U.mostrarFlash(main);
    }
    pintar();
    // Confirmación antes de salir o cancelar (control y libertad del usuario).
    var modal = new bootstrap.Modal(document.getElementById('confirmar'));
    var pendiente = null;
    main.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cancelar],[data-salir]'); if (!b) return;
      var cancelar = b.hasAttribute('data-cancelar');
      pendiente = { cancelar: cancelar, id: b.getAttribute(cancelar ? 'data-cancelar' : 'data-salir') };
      document.getElementById('confirmar-titulo').textContent = cancelar ? '¿Cancelar este grupo?' : '¿Salir de este grupo?';
      document.getElementById('confirmar-texto').textContent = cancelar ? 'Les avisaremos a los integrantes en su pantalla de inicio.' : 'Le avisaremos a quien creó el grupo.';
      document.getElementById('confirmar-si').textContent = cancelar ? 'Sí, cancelar grupo' : 'Sí, salir';
      modal.show();
    });
    document.getElementById('confirmar-si').addEventListener('click', function () {
      if (!pendiente) return;
      try {
        if (pendiente.cancelar) { repo.cancelarGrupo(u, pendiente.id); U.flash('Cancelaste el grupo.', 'Avisamos a los demás integrantes.'); }
        else { repo.salirDeGrupo(u, pendiente.id); U.flash('Saliste del grupo.', 'Puedes unirte a otro desde el inicio.'); }
      } catch (err) { window.urToast(err.message); }
      modal.hide(); pendiente = null; pintar();
    });
  }

  // ---------- P08 Calificar paradero ----------
  function calificar() {
    var u = U.requerir('estudiante'); if (!u) return;
    var p = repo.paradero(U.param('paradero')), rid = U.param('ruta');
    if (!p) { main.innerHTML = '<p>No encontramos el paradero. <a href="rutas.html">Volver</a></p>'; return; }
    var volver = rid ? 'ruta.html?id=' + rid : 'rutas.html';
    document.querySelector('.barra-superior a.btn-icono').href = volver;
    document.getElementById('nombre-paradero').textContent = 'Paradero ' + p.nombre + ', ' + p.lado;
    var f = document.getElementById('form-calificar');
    if (!repo.puedeCalificar(u, p.id)) {
      f.outerHTML = '<div class="aviso aviso-ok-suave">' + ic('check') + '<div><p class="t-fuerte">Ya calificaste este paradero esta semana</p><p class="t-pequeno">Podrás calificarlo de nuevo a partir del lunes.</p></div></div><a class="btn btn-secundario" href="' + volver + '">Volver a la ruta</a>';
      return;
    }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); U.limpiarErrores(f);
      var val = function (n) { var x = f.querySelector('[name=' + n + ']:checked'); return x ? x.value : null; };
      try {
        var r = repo.calificar(u, p.id, { seguridad: val('seg'), iluminacion: val('ilu'), comentario: f.comentario.value, reporteZona: f.reporte.checked });
        U.flash('Guardamos tu calificación. Gracias por cuidar a los demás.', 'El paradero ahora tiene ' + U.decimal(r.seguridad) + ' de 5 en seguridad, con ' + r.total + ' calificaciones.');
        U.ir(volver);
      } catch (err) { U.mostrarErrores(f, err.campos); if (!Object.keys(err.campos || {}).length) window.urToast(err.message); }
    });
  }

  // ---------- Perfil ----------
  function perfil() {
    var u = U.requerir(); if (!u) return;
    var d = repo.datos(), f = document.getElementById('form-perfil');
    document.getElementById('nombre').textContent = u.nombre;
    document.getElementById('correo').textContent = u.correo;
    if (u.rol !== 'estudiante') {
      f.hidden = true;
      document.querySelector('.barra-inferior').hidden = true;
      document.getElementById('volver-rol').innerHTML = '<a class="btn btn-secundario w-100" href="' + U.INICIO_ROL[u.rol] + '">Volver a mi panel</a>';
    } else {
      f.zona.innerHTML = d.zonas.map(function (z) { return '<option' + (z === u.zona ? ' selected' : '') + '>' + esc(z) + '</option>'; }).join('');
      f.margen.value = String(u.margen);
      document.getElementById('perfil-cursos').innerHTML = d.cursos.map(function (c) {
        return '<div class="form-check"><input class="form-check-input" type="checkbox" name="cursos" value="' + esc(c.id) + '" id="pc-' + esc(c.id) + '"' + (u.cursos.indexOf(c.id) >= 0 ? ' checked' : '') + '>' +
          '<label class="form-check-label" for="pc-' + esc(c.id) + '">' + esc(c.nombre) + ', ' + U.hora(L.aMin(c.inicio)) + ' a ' + U.hora(L.aMin(c.fin)) + '</label></div>';
      }).join('');
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var cursos = Array.prototype.map.call(f.querySelectorAll('[name=cursos]:checked'), function (x) { return x.value; });
        if (!cursos.length) { window.urToast('Elige al menos una clase.'); return; }
        repo.actualizarPerfil(u.correo, { zona: f.zona.value, margen: f.margen.value, cursos: cursos });
        window.urToast('Guardamos tus datos. Tu hora de salida ya se recalculó.');
      });
    }
    var fh = document.getElementById('form-hora'), t = repo.ahora();
    fh.hora.value = t.simulada ? L.aHHMM(t.min) : '';
    fh.addEventListener('submit', function (e) { e.preventDefault(); repo.fijarHoraPrueba(fh.hora.value); window.urToast(fh.hora.value ? 'Usaremos la hora de prueba ' + U.hora(L.aMin(fh.hora.value)) + '' : 'Usaremos la hora real.'); });
    document.getElementById('hora-real').addEventListener('click', function () { repo.fijarHoraPrueba(null); fh.hora.value = ''; window.urToast('Usaremos la hora real.'); });
    document.getElementById('reiniciar').addEventListener('click', function () {
      if (!window.confirm('¿Restablecer los datos de demostración? Se borran los grupos, calificaciones y avisos creados en este navegador.')) return;
      repo.reiniciar(); repo.salir(); U.ir('index.html');
    });
    document.getElementById('cerrar-sesion').addEventListener('click', function () { repo.salir(); U.ir('index.html'); });
  }

  // ---------- P09 Docente ----------
  function docente() {
    var u = U.requerir('docente'); if (!u) return;
    var f = document.getElementById('form-novedad'), d = repo.datos(), t = repo.ahora();
    var cursos = repo.cursosDeDocente(u);
    f.curso.innerHTML = cursos.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.nombre) + ', grupo ' + esc(c.grupo) + ', ' + U.hora(L.aMin(c.inicio)) + ' en el ' + esc(c.salon) + '</option>'; }).join('');
    f.salon.innerHTML = '<option value="">Elige el salón nuevo</option>' + d.salones.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.id) + ', bloque ' + esc(s.bloque) + ', piso ' + s.piso + '</option>'; }).join('');
    f.fecha.innerHTML = '<option value="' + t.hoy + '">Hoy, ' + esc(U.fechaCorta(t.hoy)) + '</option><option value="' + window.URSemilla.fecha(1) + '">Mañana, ' + esc(U.fechaCorta(window.URSemilla.fecha(1))) + '</option>';
    function sync() {
      var cambio = f.querySelector('[name=novedad]:checked').value === 'cambio';
      document.querySelectorAll('[data-solo-cambio]').forEach(function (el) { el.hidden = !cambio; });
    }
    f.querySelectorAll('[name=novedad]').forEach(function (r) { r.addEventListener('change', sync); }); sync();
    f.salon.addEventListener('change', function () { var s = repo.salon(f.salon.value); if (s && !f.ref.value) f.ref.placeholder = s.referencia; });
    function lista() {
      var ns = repo.novedadesDeDocente(u), el = document.getElementById('publicados');
      el.innerHTML = ns.length ? ns.map(function (n) {
        var c = repo.curso(n.cursoId), s = n.salonNuevo ? repo.salon(n.salonNuevo) : null;
        return '<article class="tarjeta-borde d-flex flex-column gap-1"><div class="d-flex align-items-center gap-2"><span class="t-fuerte flex-grow-1">' + esc(c.nombre) + '</span>' +
          '<span class="estado ' + (n.tipo === 'cambio' ? 'estado-pronto' : 'estado-off') + '">' + (n.tipo === 'cambio' ? 'Cambio de salón' : 'Cancelada') + '</span></div>' +
          '<p class="t-pequeno text-secondary-ur m-0">' + esc(U.fechaCorta(n.fecha)) + (s ? '. Nuevo salón ' + esc(s.id) + ', bloque ' + esc(s.bloque) + ', piso ' + s.piso : '') + '.</p>' +
          '<button class="btn btn-texto align-self-start px-0" type="button" data-retirar="' + esc(n.id) + '">Retirar aviso</button></article>';
      }).join('') : '<p class="text-secondary-ur m-0">Aún no has publicado avisos.</p>';
    }
    lista(); U.mostrarFlash(main);
    document.getElementById('publicados').addEventListener('click', function (e) {
      var b = e.target.closest('[data-retirar]'); if (!b) return;
      repo.retirarNovedad(u, b.getAttribute('data-retirar')); window.urToast('Retiraste el aviso.'); lista();
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); U.limpiarErrores(f);
      var tipo = f.querySelector('[name=novedad]:checked').value;
      try {
        var r = repo.publicarNovedad(u, { cursoId: f.curso.value, tipo: tipo, fecha: f.fecha.value, salonNuevo: tipo === 'cambio' ? f.salon.value : null, referencia: tipo === 'cambio' ? f.ref.value : '' });
        var c = repo.curso(r.novedad.cursoId);
        U.flash('Aviso publicado para ' + r.estudiantes + ' estudiantes de ' + c.nombre + '.', 'Lo verán en su pantalla de inicio en menos de un minuto.');
        U.ir('docente.html');
      } catch (err) { U.mostrarErrores(f, err.campos); }
    });
  }

  // ---------- P10 Bienestar: rutas y horarios ----------
  function bienestarRutas() {
    var u = U.requerir('bienestar'); if (!u) return;
    var d = repo.datos(), f = document.getElementById('form-ruta'), modal = new bootstrap.Modal(document.getElementById('modal-ruta'));
    var filtroZona = document.getElementById('filtro-zona'), buscar = document.getElementById('buscar');
    filtroZona.innerHTML = '<option value="">Todas las zonas</option>' + d.zonas.map(function (z) { return '<option>' + esc(z) + '</option>'; }).join('');
    f.zona.innerHTML = d.zonas.map(function (z) { return '<option>' + esc(z) + '</option>'; }).join('');
    f.paradero.innerHTML = d.paraderos.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + '</option>'; }).join('');
    function pintar() {
      var todas = repo.rutasBienestar(), q = buscar.value.trim().toLowerCase(), z = filtroZona.value;
      var ver = todas.filter(function (x) { return x.verificar && x.ruta.activa; });
      document.getElementById('aviso-verificar').innerHTML = ver.length ? '<div class="aviso aviso-cambio">' + ic('alerta') + '<div><p class="t-fuerte">' + ver.length + (ver.length === 1 ? ' ruta por verificar' : ' rutas por verificar') + '</p><p class="t-pequeno">' +
        esc(ver.map(function (x) { return x.ruta.codigo + ' hacia ' + x.ruta.destino + ' no se actualiza desde el ' + U.fechaLarga(x.ruta.actualizada); }).join('; ')) + '. Confirma su último servicio.</p></div></div>' : '';
      var filas = todas.filter(function (x) {
        return (!z || x.ruta.zona === z) && (!q || (x.ruta.codigo + ' ' + x.ruta.destino + ' ' + x.paradero.nombre).toLowerCase().indexOf(q) >= 0);
      });
      document.getElementById('tabla-rutas').innerHTML = filas.map(function (x) {
        var r = x.ruta, est = !r.activa ? '<span class="estado estado-off">' + ic('x') + 'Desactivada</span>' : x.verificar ? '<span class="estado estado-verificar">' + ic('alerta') + 'Por verificar</span>' : '<span class="estado estado-ok">' + ic('check') + 'Activa</span>';
        return '<tr' + (r.activa ? '' : ' class="inactiva"') + '><td>' + U.codigoRuta(r) + '</td><td>' + esc(r.destino) + '<div class="t-pequeno text-secondary-ur">' + esc(r.zona) + '</div></td><td>' + esc(x.paradero.nombre) + '</td>' +
          '<td class="num">' + U.hora(L.aMin(r.ultimoServicio)) + '</td><td class="num">' + esc(U.fechaMedia(r.actualizada)) + '</td><td class="text-nowrap">' + est + (x.verificar && r.activa ? '<div><button class="btn btn-texto px-0" type="button" data-verificar="' + esc(r.id) + '">Marcar verificada</button></div>' : '') + '</td>' +
          '<td class="text-end acciones">' +
          '<button class="btn btn-texto" type="button" data-editar="' + esc(r.id) + '">Editar</button><button class="btn btn-texto" type="button" data-activar="' + esc(r.id) + '">' + (r.activa ? 'Desactivar' : 'Activar') + '</button></td></tr>';
      }).join('') || '<tr><td colspan="7" class="text-secondary-ur">No hay rutas con ese filtro.</td></tr>';
    }
    function abrir(r) {
      U.limpiarErrores(f);
      document.getElementById('modal-ruta-titulo').textContent = r ? 'Editar ruta ' + r.codigo : 'Nueva ruta';
      f.rid.value = r ? r.id : ''; f.codigo.value = r ? r.codigo : ''; f.destino.value = r ? r.destino : '';
      f.zona.value = r ? r.zona : d.zonas[0]; f.paradero.value = r ? r.paraderoId : d.paraderos[0].id; f.ultimo.value = r ? r.ultimoServicio : '22:00';
      modal.show();
    }
    pintar();
    buscar.addEventListener('input', pintar); filtroZona.addEventListener('change', pintar);
    document.getElementById('nueva-ruta').addEventListener('click', function () { abrir(null); });
    document.getElementById('tabla-rutas').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.editar) abrir(repo.ruta(b.dataset.editar));
      if (b.dataset.activar) { var r = repo.alternarRuta(b.dataset.activar); window.urToast(r.activa ? 'La ruta ' + r.codigo + ' volvió a mostrarse a los estudiantes.' : 'La ruta ' + r.codigo + ' ya no se muestra a los estudiantes. Sigue en este panel.'); pintar(); }
      if (b.dataset.verificar) { var v = repo.verificarRuta(b.dataset.verificar); window.urToast('Marcaste ' + v.codigo + ' como verificada hoy.'); pintar(); }
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); U.limpiarErrores(f);
      try {
        var r = repo.guardarRuta({ id: f.rid.value || null, codigo: f.codigo.value, destino: f.destino.value, zona: f.zona.value, paraderoId: f.paradero.value, ultimoServicio: f.ultimo.value });
        modal.hide(); window.urToast('Guardamos la ruta ' + r.codigo + '. Los estudiantes de ' + r.zona + ' ya la ven con la fecha de hoy.'); pintar();
      } catch (err) { U.mostrarErrores(f, err.campos); }
    });
  }

  // ---------- P11 Bienestar: reporte de paraderos ----------
  function bienestarReportes() {
    var u = U.requerir('bienestar'); if (!u) return;
    function color(v) { return v == null ? 'var(--ur-status-off-text)' : v < 3 ? 'var(--ur-status-danger-text)' : v < 4 ? 'var(--ur-status-warn-text)' : 'var(--ur-status-ok-text)'; }
    function barra(v) { return '<div class="d-flex align-items-center gap-2"><span class="num" style="width:2.2em">' + U.decimal(v) + '</span><div class="barra-medida flex-grow-1"><span style="width:' + ((v || 0) * 20) + '%;background:' + color(v) + '"></span></div></div>'; }
    function pintar() {
      var rep = repo.reporteParaderos();
      document.getElementById('tabla-reporte').innerHTML = rep.map(function (r) {
        return '<tr><td class="t-fuerte">' + esc(r.paradero.nombre) + '</td><td>' + barra(r.seguridad) + '</td><td>' + barra(r.iluminacion) + '</td><td class="num">' + r.total + '</td><td class="num">' + r.reportes + '</td>' +
          '<td class="text-end text-nowrap">' + (r.envio ? '<span class="t-pequeno text-secondary-ur">Enviado a Vigilancia el ' + esc(U.fechaLarga(r.envio.fecha)) + '</span>' : '<button class="btn btn-texto" type="button" data-enviar="' + esc(r.paradero.id) + '">Enviar a Vigilancia</button>') + '</td></tr>';
      }).join('');
      return rep;
    }
    var rep = pintar();
    document.getElementById('tabla-reporte').addEventListener('click', function (e) {
      var b = e.target.closest('[data-enviar]'); if (!b) return;
      repo.enviarAVigilancia(b.dataset.enviar); window.urToast('Enviamos el paradero a Vigilancia, sin datos de quienes calificaron.'); rep = pintar();
    });
    document.getElementById('descargar').addEventListener('click', function () {
      var filas = [['Paradero', 'Seguridad', 'Iluminacion', 'Calificaciones', 'Zonas reportadas']].concat(rep.map(function (r) { return [r.paradero.nombre, r.seguridad, r.iluminacion, r.total, r.reportes]; }));
      var csv = filas.map(function (f) { return f.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'reporte-paraderos.csv'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
  }

  function salirEscritorio() {
    var b = document.querySelector('[data-salir-sesion]');
    if (b) b.addEventListener('click', function (e) { e.preventDefault(); repo.salir(); U.ir('index.html'); });
  }

  var PANTALLAS = { ingreso: ingreso, registro: registro, inicio: inicio, rutas: rutas, ruta: detalle, 'crear-grupo': crearGrupo, 'mis-grupos': misGrupos,
    calificar: calificar, perfil: perfil, docente: docente, 'bienestar-rutas': bienestarRutas, 'bienestar-reportes': bienestarReportes };
  var pag = document.body.getAttribute('data-pagina');
  if (PANTALLAS[pag]) PANTALLAS[pag]();
  salirEscritorio();
  U.chipHoraPrueba();
})();
