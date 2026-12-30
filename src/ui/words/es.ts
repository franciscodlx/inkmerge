import type { Words } from './en';

const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

export const es: Words = {
  title: 'Inkmerge: tu portapapeles es una rama',
  language: 'Idioma',
  hero: {
    heading: 'Tu portapapeles es una rama.',
    lead: 'El voluntariado escribe en papel. La oficina sigue cambiando los registros. Fotografía la hoja cuando regrese e Inkmerge combina ambos sin perder ningún cambio.',
    printed: 'Llave bajo la maceta azul',
    pen: 'Tocar en la ventana',
    record: 'La llave está con el vecino',
  },
  sides: { printed: 'La hoja decía', pen: 'La pluma escribió', record: 'El registro dice ahora' },
  unreachable: 'No se pudo acceder a los registros. Revisa tu conexión e inténtalo de nuevo.',

  lost: {
    heading: 'Esta página no está aquí.',
    lead: 'Puede que la dirección esté incompleta.',
    home: 'Ir a Inkmerge',
  },
  failed: {
    heading: 'Algo salió mal.',
    lead: 'Lo que ya habías guardado sigue ahí.',
    again: 'Intentar de nuevo',
  },

  account: {
    label: 'Cuenta',
    checking: 'Revisando si ya iniciaste sesión. La demo de abajo está lista.',
    unavailable:
      'Esta es la demo y se queda en tu navegador. El acceso para equipos no está disponible por ahora.',
    demo: 'Esta es la demo y se queda en tu navegador. Inicia sesión para compartir registros con tu equipo.',
    invitedOut: 'Te invitaron a un equipo. Inicia sesión o crea una cuenta para unirte.',
    invited: 'Te invitaron a un equipo.',
    signIn: 'Iniciar sesión',
    signUp: 'Crear una cuenta',
    signOut: 'Cerrar sesión',
    join: 'Unirme al equipo',
    notNow: 'Ahora no',
    badInvitation: 'Esta invitación no corresponde a ningún equipo. Pide un enlace nuevo.',
    teamLimit: 'Ya estás en 5 equipos, que es el límite.',
    teamUnreachable:
      'No se pudo acceder a los registros del equipo. Revisa tu conexión e inténtalo de nuevo.',
    nameTeam: 'Nombre de tu equipo',
    createTeam: 'Crear el equipo',
    createTeamHelp: 'Empieza con la ruta de ejemplo, y puedes invitar a otras personas con un enlace.',
    team: 'Equipo',
    shared: 'Todo el equipo ve estos registros.',
    invite: 'Invitar a alguien',
    inviteLink: (team) => `Cualquiera con este enlace puede unirse a ${team}`,
    copy: 'Copiar el enlace',
    copied: 'Copiado',
  },

  lists: {
    pick: 'Lista',
    demoEffect: 'Reemplaza la lista de este navegador; si la necesitas, descárgala antes.',
    teamEffect: 'Se agrega junto a las otras listas de tu equipo.',
    ready: (title) => `${title} está lista.`,
    readyForTeam: (title) => `${title} está lista y el equipo ya puede verla.`,
    exampleBack: 'El ejemplo está de vuelta.',
    noRoom: 'Este navegador ya no tiene espacio para la lista.',
    limit: 'Tu equipo ya tiene 20 listas, que es el límite.',
    notSaved: 'Tu lista no se guardó. Revisa tu conexión e inténtalo de nuevo.',
    opening: 'Abriendo tu lista…',
  },

  records: {
    label: 'Registros',
    heading: '1. Imprime los registros',
    loading: 'Cargando los registros…',
    tryAgain: 'Intentar de nuevo',
    exampleLead:
      'Esta es la ruta de entregas de hoy. Cambia lo que quieras y después crea una hoja para quien reparte.',
    lead: 'Cambia lo que quieras y después crea las hojas para llevar.',
    make: (pages) => (pages === 1 ? 'Crear la hoja' : `Crear ${pages} hojas`),
    print: (pages, id) => (pages === 1 ? `Imprimir la hoja ${id}` : `Imprimir ${pages} hojas`),
    ready: (pages, id) => (pages === 1 ? `La hoja ${id} está lista.` : `${pages} hojas están listas.`),
    download: 'Descargar como CSV',
    startOver: 'Reiniciar la demo',
    saved: 'Guardado.',
    movedFirst:
      'Alguien más cambió eso primero, así que lo tuyo no se guardó. La tabla muestra lo que dice ahora.',
    notSaved: 'Tu cambio no se guardó. Revisa tu conexión e inténtalo de nuevo.',
  },

  ownList: {
    summary: 'Usar tu propia lista',
    choose: 'Elige un archivo CSV, guardado desde cualquier hoja de cálculo',
    help: 'El archivo se lee en este dispositivo. Su primera línea nombra las columnas y su primera columna nombra cada fila.',
    name: 'Nombre de la lista',
    unnamed: 'Mi lista',
    columns: '¿Para qué es cada columna?',
    sample: (value) => `Por ejemplo: ${value}`,
    empty: 'Vacía en todas las filas',
    first: 'Se imprime. Nombra cada fila.',
    uses: { context: 'Solo imprimir', check: 'Casilla', text: 'Nota escrita', 'left-out': 'Dejar fuera' },
    use: 'Usar esta lista',
    size: (rows, pages) => `${plural(rows, 'fila')}, ${plural(pages, 'hoja')}.`,
    row: (number) => `Fila ${number}`,
    column: (number) => `Columna ${number}`,
    tooWide: 'Estas columnas no caben a lo ancho de una hoja. Deja algunas fuera.',
    nothingToWrite: 'Elige al menos una casilla o una nota escrita, para que haya algo que llenar a mano.',
    notText:
      'Ese archivo no es CSV. En tu hoja de cálculo, elige «Guardar como» o «Descargar» y selecciona CSV.',
    noRows:
      'Ese archivo necesita una primera línea con los nombres de las columnas y al menos una fila debajo.',
    tooManyRows: (rows, most) =>
      `Ese archivo tiene ${rows} filas. Una lista admite hasta ${most}; divídelo primero.`,
    longRow: (row) =>
      `La fila ${row} tiene demasiado texto para una hoja impresa. Acórtala y vuelve a elegir el archivo.`,
    yes: 'sí',
    no: 'no',
  },

  back: {
    heading: '2. Trae la hoja de vuelta',
    lead: 'Sigue editando la tabla de arriba mientras el papel está fuera. Al volver se comparan ambos lados.',
    exampleLead:
      'La hoja va en camino y suena el teléfono. Edita la tabla de arriba, o deja que hagamos dos cambios que quien reparte no puede saber.',
    office: 'Hacer dos cambios de oficina',
    officeDone: 'Cambiaron la nota de Ines Carvalho y la comida de Joan Petrie.',
    photo: 'Fotografía la hoja impresa, o elige fotos de una o varias hojas',
    noPrinter: '¿Sin impresora? Escribe en la hoja aquí. Pasa por el mismo lector que una foto.',
    pickPage: 'Hoja en la que vas a escribir',
    pageOf: (number, of) => `Hoja ${number} de ${of}`,
    fillIn: 'Llenar un ejemplo y leerlo',
    readMine: 'Leer lo que escribí',
    clear: 'Borrar la pluma',
    canvas: (id) => `Hoja ${id}. Dibuja con el ratón, el dedo o un lápiz, o usa los botones de arriba.`,
    reading: (pictures) => (pictures === 1 ? 'Leyendo la hoja…' : `Leyendo ${pictures} fotos…`),
    read: (id) => `Se leyó la hoja ${id}.`,
    readMany: (pages) => (pages === 1 ? 'Se leyó 1 hoja.' : `Se leyeron ${pages} hojas.`),
    unusable: (bad, all) => `${bad} de ${all} fotos no se pudieron usar.`,
    notAPicture: 'Ese archivo no se pudo abrir como imagen. Usa una foto JPEG o PNG de la hoja.',
    noMarkers:
      'No hay una hoja de Inkmerge en esta foto. Encuadra la hoja completa, con los códigos cuadrados de las esquinas.',
    corners: {
      A: 'superior izquierda',
      B: 'superior derecha',
      C: 'inferior derecha',
      D: 'inferior izquierda',
    },
    missing: (corners) => `Toma otra foto en la que se vean estas esquinas: ${corners}.`,
    several: 'Hay más de una hoja en esta foto. Fotografíalas una por una.',
    unknown: (id) => `La hoja ${id} no salió de esta lista. Abre la lista, o el equipo, que la imprimió.`,
    notFlat:
      'La hoja está doblada y una marca podría caer en la persona equivocada. Extiéndela y toma otra foto.',
  },

  phone: {
    open: 'Continuar en tu celular',
    help: 'Escanea esto con tu celular y fotografía la hoja desde ahí. El celular recibe su propia copia de esta hoja. Nada se envía a un servidor.',
    stays:
      'Lo que combines en el celular se queda en el celular. Para compartir registros en vivo, crea un equipo.',
    code: (id) => `Código que abre la hoja ${id} en un celular`,
    tooLong:
      'Esta hoja tiene demasiado texto para un código. Para usar un celular, inicia sesión y crea un equipo.',
    arrived: (id) => `La hoja ${id} está lista en este dispositivo. Fotografíala abajo.`,
    asks: (title) =>
      `Este enlace trae una hoja impresa de «${title}». Al abrirla se reemplaza la lista de este navegador.`,
    openPage: 'Abrir la hoja',
    signedIn: 'Este enlace trae una hoja de la demo. Cierra sesión para abrirla.',
    broken: 'Este enlace no contiene una hoja. Crea un código nuevo y vuelve a escanearlo.',
  },

  review: {
    heading: '3. Combina la tinta',
    place: (number, of, left) =>
      `Hoja ${number} de ${of}${left > 0 ? `; después de esta ${left === 1 ? 'queda 1' : `quedan ${left}`} por revisar` : ''}.`,
    nothing: 'Nadie escribió en esta hoja, así que no hay nada que combinar.',
    marks: (count) => `La pluma dejó ${plural(count, 'marca')}. Compara cada una con su imagen.`,
    readInk: 'Leer la letra',
    readInkHelp: 'Solo envía las imágenes de las notas.',
    readingNotes: (count) => `Leyendo ${plural(count, 'nota')}…`,
    usedUp: 'Se agotaron las lecturas de hoy. Escribe las notas que faltan.',
    cannotRead: 'No se pudo leer la letra en este momento. Escribe las notas que faltan.',
    notesRead: (read, all) => `Se leyeron ${read} de ${plural(all, 'nota')}. Compara cada una con su imagen.`,
    stale: (printed, column, now) => `La hoja decía «${printed}» en ${column}. Ahora dice «${now}».`,
    ticked: 'Marcada',
    unticked: 'Casilla vacía',
    blank: 'Nada',
    merge: 'Combinar con los registros',
    keepsInk: 'El equipo guarda una imagen de cada marca, no de la hoja.',
    typeNotes: (count) =>
      count === 1
        ? 'Escribe lo que dice 1 nota a mano para continuar.'
        : `Escribe lo que dicen ${count} notas a mano para continuar.`,
    checkNotes: (count) =>
      `Revisa ${count} ${count === 1 ? 'nota sugerida' : 'notas sugeridas'} para continuar.`,
    chooseSides: (count) => `Elige un lado en ${plural(count, 'conflicto')} para continuar.`,
    changesReady: (count) => (count === 1 ? '1 cambio listo.' : `${count} cambios listos.`),
    picture: (column, name) => `Imagen de ${column}, ${name}`,
    faint: '(marca tenue, revísala)',
    whatDoesItSay: (column) => `${column}: ¿qué dice?`,
    suggested: 'Es una sugerencia. Compárala con la imagen.',
    unclear: 'No se pudo leer. Escribe lo que dice.',
    looksRight: 'Está bien',
    looksRightFor: (column, name) => `Está bien: ${column}, ${name}`,
    conflict: 'Ambos lados cambiaron esto. ¿Cuál es correcto?',
    outcome: {
      apply: 'Nadie cambió esto desde que se imprimió, así que gana la pluma.',
      already: 'El registro ya dice esto.',
      'row-gone': 'Esta persona se quitó mientras la hoja estaba fuera. No se escribirá nada.',
    },
    movedMeanwhile: 'Los registros cambiaron mientras revisabas. Aún no se escribió nada: vuelve a revisar.',
    merged: (changes, left) =>
      `Listo. ${changes === 1 ? 'Se escribió 1 cambio' : `Se escribieron ${changes} cambios`} en los registros.${left > 0 ? ` ${left === 1 ? 'Queda 1' : `Quedan ${left}`} por revisar.` : ''}`,
  },

  history: {
    summary: 'Lo que se combinó',
    help: 'Cada hoja que regresó, con la tinta detrás de cada cambio.',
    loading: 'Cargando el historial…',
    empty: 'Todavía nada. Aquí aparecerán las hojas que combines.',
    page: (id) => `Hoja ${id}`,
    by: (name) => `por ${name}`,
    you: 'ti',
    someone: 'alguien del equipo',
    before: 'Antes',
    now: 'Pluma',
    ink: (column, name) => `Tinta de ${column}, ${name}`,
    changes: (count) => `${plural(count, 'cambio')}.`,
    undo: 'Deshacer esta combinación',
    undone: (done, all) => `Se deshicieron ${done} de ${plural(all, 'cambio')}.`,
    undoneBy: (name, when) => `Deshecha por ${name}, ${when}.`,
    kept: (cells, count) =>
      `${count === 1 ? 'Cambió después, así que se queda' : 'Cambiaron después, así que se quedan'} como ${count === 1 ? 'está' : 'están'}: ${cells}.`,
    already: 'Alguien ya había deshecho esta combinación.',
    older: 'Ver anteriores',
  },

  paper: {
    locale: 'es-MX',
    page: 'Hoja',
    of: 'de',
    code: 'código',
    printed: 'impresa',
    instruction: 'Marca una casilla o escribe bajo la línea punteada. Deja lo demás en blanco.',
  },
};
