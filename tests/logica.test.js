// Pruebas unitarias de las reglas de negocio y del repositorio de datos.
// Ejecutar con: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../js/logica.js');
const S = require('../js/semilla.js');
const D = require('../js/datos.js');

const MAYRA = 'mayra.roa@ibero.edu.co';

function repoA(hhmm) {
  const st = D.memoria();
  const r = D.crearRepositorio(st);
  if (hhmm) r.fijarHoraPrueba(hhmm);
  return r;
}

test('hora límite = último servicio - caminata - margen (RQF005)', () => {
  assert.equal(L.horaLimite('22:20', 9, 5), L.aMin('22:06'));
  assert.equal(L.formato12(L.aMin('22:06')), '10:06 p. m.');
  assert.equal(L.formato12(L.aMin('12:30')), '12:30 p. m.');
});

test('estado de la ruta: a tiempo, pronto, sin servicio y por verificar', () => {
  const hoy = '2026-12-13';
  assert.equal(L.estadoRuta(L.aMin('22:06'), L.aMin('21:00'), hoy, hoy).clave, 'ok');
  assert.equal(L.estadoRuta(L.aMin('22:06'), L.aMin('21:55'), hoy, hoy).clave, 'pronto');
  assert.equal(L.estadoRuta(L.aMin('22:06'), L.aMin('22:10'), hoy, hoy).clave, 'off');
  assert.equal(L.estadoRuta(L.aMin('22:06'), L.aMin('21:00'), '2026-08-20', hoy).clave, 'verificar');
  // Sin servicio tiene prioridad sobre por verificar.
  assert.equal(L.estadoRuta(L.aMin('22:06'), L.aMin('22:30'), '2026-08-20', hoy).clave, 'off');
});

test('las rutas sin servicio van al final', () => {
  const lista = [{ limite: 100, estado: { clave: 'off' } }, { limite: 300, estado: { clave: 'ok' } }, { limite: 200, estado: { clave: 'pronto' } }];
  assert.deepEqual(L.ordenarRutas(lista).map(x => x.limite), [200, 300, 100]);
});

test('solo correos institucionales', () => {
  assert.ok(L.esCorreoInstitucional('ana@ibero.edu.co'));
  assert.ok(!L.esCorreoInstitucional('ana@gmail.com'));
  assert.ok(!L.esCorreoInstitucional('ana@ibero.edu.co.mx'));
});

test('validación del grupo: hora antes del límite y cupo de 2 a 8', () => {
  const lim = L.aMin('22:06');
  assert.deepEqual(L.validarGrupo({ punto: 'Portería principal', hora: '21:50', cupo: 4 }, lim), {});
  assert.match(L.validarGrupo({ punto: 'Portería principal', hora: '22:15', cupo: 4 }, lim).hora, /antes de 10:06 p\. m\./);
  assert.ok(L.validarGrupo({ punto: 'Portería principal', hora: '21:50', cupo: 9 }, lim).cupo);
  assert.ok(L.validarGrupo({ punto: 'Portería principal', hora: '21:50', cupo: 1 }, lim).cupo);
});

test('una calificación por paradero por semana', () => {
  const cals = [{ paraderoId: 'p1', autor: MAYRA, fecha: '2026-12-14' }];
  assert.equal(L.puedeCalificar(cals, 'p1', MAYRA, '2026-12-16'), false);
  assert.equal(L.puedeCalificar(cals, 'p1', MAYRA, '2026-12-21'), true);
  assert.equal(L.puedeCalificar(cals, 'p2', MAYRA, '2026-12-16'), true);
});

test('la semilla reproduce los promedios de la Actividad 2', () => {
  const d = S.crear();
  const p1 = L.resumenParadero(d.calificaciones, 'p1');
  assert.equal(p1.total, 24);
  assert.equal(p1.seguridad, 3.8);
  const p2 = L.resumenParadero(d.calificaciones, 'p2');
  assert.equal(p2.seguridad, 2.1);
});

test('panel de Mayra: cambio de salón al bloque C, T21 y salir antes de las 10:06 p. m.', () => {
  const r = repoA('21:12');
  r.ingresar(MAYRA);
  const p = r.panel(r.sesion());
  const bd = p.clases.find(c => c.curso.id === 'BD-N2');
  assert.equal(bd.salon.id, 'C-304');
  assert.equal(p.origen.bloque, 'C');
  assert.equal(p.sugerida.ruta.codigo, 'T21');
  assert.equal(L.formato12(p.sugerida.limite), '10:06 p. m.');
  assert.equal(p.sugerida.estado.faltan, 54);
  // El grupo lleno no se sugiere; se sugiere el de las 9:50 p. m.
  assert.equal(p.grupoSugerido.hora, '21:50');
});

test('si se cancela la última clase, la salida se calcula con la clase anterior', () => {
  const r = repoA('19:00');
  const doc = r.ingresar('docente.demo@ibero.edu.co');
  r.publicarNovedad(doc, { cursoId: 'BD-N2', tipo: 'cancelada', fecha: r.ahora().hoy });
  const u = r.usuario(MAYRA);
  const p = r.panel(u);
  assert.equal(p.ultima.curso.id, 'PW-N1');
  assert.equal(p.origen.bloque, 'A');
  assert.ok(p.clases.find(c => c.curso.id === 'BD-N2').cancelada);
});

test('unirse, salir y cancelar un grupo genera notificaciones', () => {
  const r = repoA('21:00');
  const u = r.ingresar(MAYRA);
  r.unirse(u, 'g1');
  assert.ok(r.grupo('g1').integrantes.includes(MAYRA));
  assert.throws(() => r.unirse(u, 'g2'), /lleno/);
  r.salirDeGrupo(u, 'g1');
  assert.equal(r.notificacionesDe('andres.pinto@ibero.edu.co').length, 1);
  const g = r.crearGrupo(u, { rutaId: 'r1', punto: 'Plazoleta central', hora: '22:00', cupo: 3 });
  const camila = r.usuario('camila.rios@ibero.edu.co');
  r.unirse(camila, g.id);
  r.cancelarGrupo(u, g.id);
  assert.match(r.notificacionesDe(camila.correo)[0].texto, /canceló/);
  assert.throws(() => r.crearGrupo(u, { rutaId: 'r1', punto: 'Plazoleta central', hora: '22:30', cupo: 3 }), e => !!e.campos.hora);
});

test('calificar dos veces el mismo paradero en la semana no se permite', () => {
  const r = repoA('21:00');
  const u = r.ingresar('julian.mora@ibero.edu.co');
  const res = r.calificar(u, 'p4', { seguridad: 2, iluminacion: 3, comentario: 'Poca luz', reporteZona: true });
  assert.equal(res.total, 16);
  assert.throws(() => r.calificar(u, 'p4', { seguridad: 5, iluminacion: 5 }), /Ya calificaste/);
});

test('Bienestar crea, edita, desactiva y verifica rutas', () => {
  const r = repoA('21:00');
  assert.throws(() => r.guardarRuta({ codigo: 'T21', destino: 'X', zona: 'Bosa', paraderoId: 'p1', ultimoServicio: '22:00' }), e => !!e.campos.codigo);
  const n = r.guardarRuta({ codigo: 'b99', destino: 'Bosa Centro', zona: 'Bosa', paraderoId: 'p3', ultimoServicio: '22:40' });
  assert.equal(n.codigo, 'B99');
  r.alternarRuta(n.id);
  const u = r.usuario(MAYRA);
  assert.ok(!r.rutasPara(u, 'Bosa').rutas.some(x => x.ruta.id === n.id));
  assert.ok(r.rutasBienestar().find(x => x.ruta.id === 'r3').verificar);
  r.verificarRuta('r3');
  assert.ok(!r.rutasBienestar().find(x => x.ruta.id === 'r3').verificar);
});

test('los datos persisten entre sesiones del mismo almacenamiento', () => {
  const st = D.memoria();
  const a = D.crearRepositorio(st);
  a.registrar({ nombre: 'Sofía Peña', correo: 'sofia.pena@ibero.edu.co', zona: 'Suba', margen: 10, cursos: ['PW-N1'] });
  const b = D.crearRepositorio(st);
  assert.equal(b.usuario('sofia.pena@ibero.edu.co').zona, 'Suba');
  assert.equal(b.sesion().correo, 'sofia.pena@ibero.edu.co');
});
