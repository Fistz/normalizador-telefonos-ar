/**
 * Números de servicio de 3 dígitos que existen en Argentina: emergencias, servicios a la
 * comunidad y atención de los prestadores. Se marcan así, sin característica.
 *
 * Fuente: la tabla "Códigos de servicios especiales" de ENACOM
 * (https://www.enacom.gob.ar/codigos-de-servicios-especiales_p1573), más el 911, que la
 * Secretaría de Comunicaciones asignó para emergencias en todo el país en enero de 2005.
 * Si ENACOM asigna un código nuevo o da de baja uno (como el 132, reemplazado por el 141),
 * hay que cambiarlo acá.
 */
export const NUMEROS_DE_SERVICIO: ReadonlySet<string> = new Set([
  // Emergencias y atención del prestador
  '100', // Bomberos
  '101', // Policía
  '102', // Niñez y adolescencia
  '103', // Defensa Civil
  '105', // Emergencias ambientales
  '106', // Emergencias náuticas
  '107', // Emergencias médicas
  '108', // Emergencia social
  '109', // Centralizado
  '110', // Información de guía
  '112', // Atención a clientes del prestador local
  '113', // Hora oficial
  '114', // Reparaciones
  '115', // Prueba de campanilla
  '120', // Ministerio de Salud
  '121', // Consumo de la línea
  '125', // Llamadas a personas con hipoacusia o impedimentos del habla
  '126', // Llamadas de personas con hipoacusia o impedimentos del habla
  '128', // Emergencias del MERCOSUR
  // Servicios a la comunidad
  '130', // ANSES
  '131', // Policía Federal, consultas no urgentes
  '133', // Atención sacerdotal de urgencia
  '134', // Denuncias sobre fuerzas federales de seguridad
  '135', // Asistencia ante crisis suicida
  '136', // Servicios sociales de salud
  '137', // Víctimas de violencia familiar
  '138', // PAMI
  '139', // Emergencias médicas de PAMI
  '140', // Usuarios de la red vial
  '141', // SEDRONAR
  '142', // Chicos perdidos
  '143', // Ministerio del Interior
  '144', // Violencia de género
  '145', // Trata de personas
  '146', // Registro "No llame"
  '147', // Atención ciudadana municipal
  '148', // Información de gobiernos provinciales
  '149', // Ministerio de Justicia
  '160', // Poderes Judiciales provinciales
  '167', // Comunidades indígenas
  '168', // Discriminación, xenofobia y racismo
  // Emergencias en todo el país
  '911',
])
