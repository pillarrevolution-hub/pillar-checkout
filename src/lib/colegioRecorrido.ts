// Recorrido de las camionetas del Colegio de Farmacéuticos de Córdoba (CFC).
// Fuente: planilla "RECORRIDO CAMIONETAS CFC.xlsx" que pasó Tomi (02-dic-2026),
// con los nombres abreviados del Excel ya expandidos.
//
// Cada camioneta reparte en 3 días: "día N" = N-ésimo día HÁBIL después del
// viaje del Colegio (viaje jue 10/12 → día 1 vie 11/12, día 2 lun 14/12, día 3
// mar 15/12). Si una localidad figura en dos días (o dos camionetas), vale el
// día MÁS TARDÍO: es la promesa segura. Si no figura en ningún lado, se promete
// el día 3 ("a más tardar"), como antes de tener el recorrido.
//
// Para actualizarlo: editar RECORRIDO_COLEGIO. Si el paciente puede elegir la
// localidad con un nombre distinto al del recorrido (la lista del autocompletar
// sale de georef, ver LOCALIDADES_CORDOBA en Malvinas), agregar un alias en
// ALIAS_RECORRIDO.
import { normalizarLocalidad } from './envios.ts';
import {
  FERIADOS_COLEGIO,
  DIAS_HABILES_ENTREGA_COLEGIO,
  esViajeEstimado,
  fechaRepartoTexto,
  sumarDiasHabilesColegio,
} from './colegioFechas.ts';

export type DiaRecorrido = 1 | 2 | 3;
export type Camioneta = 'Cristian' | 'Dante' | 'Héctor' | 'Hugo' | 'Luciano';

export const RECORRIDO_COLEGIO: Readonly<Record<Camioneta, Readonly<Record<DiaRecorrido, readonly string[]>>>> = {
  Cristian: {
    1: [
      'Villa María', 'Idiazábal', 'Ordóñez', 'Justiniano Posse', 'Monte Buey', 'Inriville', 'General Baldissera',
      'Isla Verde', 'Monte Maíz', 'Wenceslao Escalante', 'Laborde', 'Canals', 'La Cesira', 'Pueblo Italiano',
      'Viamonte', 'Alejo Ledesma', 'Arias', 'Guatimozín', 'Cavanagh', 'Corral de Bustos', 'Camilo Aldao',
      'Los Surgentes', 'Cruz Alta', 'General Roca',
    ],
    2: [
      'Marcos Juárez', 'Saira', 'Noetinger', 'Leones', 'San Marcos Sud', 'Bell Ville', 'Ballesteros', 'Villa María',
      'James Craik', 'Oliva',
    ],
    3: ['Toledo', 'Lozada', 'Río Segundo', 'Pilar', 'Laguna Larga', 'Oncativo', 'Pampayasta Sud', 'Las Junturas', 'Matorrales'],
  },
  Dante: {
    1: [
      'Villa Carlos Paz', 'Tanti', 'Bialet Massé', 'Villa Caeiro', 'Santa María de Punilla', 'Cosquín', 'Valle Hermoso',
      'La Falda', 'Villa Giardino', 'La Cumbre', 'Los Cocos', 'Capilla del Monte', 'San Marcos Sierras', 'Cruz del Eje',
      'Villa de Soto', 'San Carlos Minas', 'Salsacate', 'Ambul', 'Villa Cura Brochero', 'Mina Clavero',
      'Arroyo de los Patos', 'Nono', 'Los Hornillos', 'Los Pozos', 'Villa de las Rosas', 'Villa Dolores', 'La Paz',
      'San Javier',
    ],
    2: [
      'Costa Sacate', 'Villa del Rosario', 'Luque', 'Calchín', 'Sacanta', 'El Arañado', 'El Fortín', 'Alicia',
      'Las Varas', 'Saturnino María Laspiur', 'Las Varillas', 'Pozo del Molle', 'Carrilobo', 'Calchín Oeste',
    ],
    3: ['Icho Cruz', 'San Antonio de Arredondo', 'Villa Carlos Paz', 'San Nicolás', 'Malagueño'],
  },
  Héctor: {
    1: [
      'Santa Rosa de Río Primero', 'La Puerta', 'Villa Fontana', 'Marull', 'Balnearia', 'Miramar', 'Altos de Chipión',
      'La Paquita', 'Morteros', 'Brinkmann', 'Porteña', 'Freyre', 'San Francisco', 'Devoto', 'La Francia',
      'Colonia San Bartolomé', 'El Tío', 'Villa Concepción del Tío', 'Arroyito', 'Tránsito', 'Santiago Temple',
      'Río Primero', 'Piquillín', 'Monte Cristo', 'Malvinas Argentinas',
    ],
    2: [
      'La Calera', 'Saldán', 'Unquillo', 'Salsipuedes', 'Agua de Oro', 'La Granja', 'Jesús María', 'Villa del Totoral',
      'Las Peñas', 'Rayo Cortado', 'Villa de María', 'San José de la Dormida', 'Tulumba', 'Deán Funes', 'Quilino',
      'Sinsacate', 'Colonia Caroya', 'Colonia Tirolesa',
    ],
    3: ['Villa Allende', 'Mendiolaza', 'Unquillo', 'Río Ceballos', 'Salsipuedes'],
  },
  Hugo: {
    1: [
      'Río Segundo', 'Hernando', 'Pasco', 'Etruria', 'Santa Eufemia', 'Alejandro Roca', 'La Carlota', 'Huanchilla',
      'Monte de los Gauchos', 'Adelia María', 'San Basilio', 'La Cautiva', 'General Levalle', 'Serrano', 'Buchardo',
      'Melo', 'Laboulaye',
    ],
    2: [
      'Pascanas', 'Chazón', 'Ucacha', 'Bengolea', 'Olaeta', 'Charras', 'Carnerillo', 'General Cabrera',
      'General Deheza', 'Las Perdices', 'Dalmacio Vélez', 'Hernando', 'Tancacha', 'Río Tercero',
    ],
    3: ['Despeñaderos', 'Almafuerte', 'San Agustín'],
  },
  Luciano: {
    1: [
      'Los Cóndores', 'Las Vertientes', 'Sampacho', 'Chaján', 'Bulnes', 'Coronel Moldes', 'Vicuña Mackenna',
      'Del Campillo', 'Villa Valeria', 'Villa Huidobro', 'Huinca Renancó', 'Italó', 'Jovita', 'Mattaldi',
    ],
    2: [
      'Río Cuarto', 'Coronel Baigorria', 'Alcira Gigena', 'Elena', 'Berrotarán', 'La Cruz', 'Embalse',
      'Villa del Dique', 'Villa Rumipal', 'Santa Rosa de Calamuchita', 'Villa General Belgrano', 'Alta Gracia',
      'Villa Parque Santa Ana',
    ],
    3: ['Anizacate', 'La Bolsa', 'Los Aromos', 'Potrero de Garay', 'Los Reartes', 'Amboy'],
  },
};

// Nombre como lo puede elegir/escribir el paciente → nombre del recorrido.
// La mayoría son los nombres oficiales de la lista del autocompletar (georef)
// que no coinciden letra por letra con el Excel; el resto, formas comunes de
// escribirlos.
export const ALIAS_RECORRIDO: Readonly<Record<string, string>> = {
  // Nombre oficial de la lista del autocompletar (georef) → recorrido
  'San Marcos': 'San Marcos Sud',
  'San Marcos Sierra': 'San Marcos Sierras',
  'Arroyo Los Patos': 'Arroyo de los Patos',
  'San Javier y Yacanto': 'San Javier',
  Costasacate: 'Costa Sacate',
  'Villa Río Icho Cruz': 'Icho Cruz',
  'Olivares de San Nicolás': 'San Nicolás',
  Montecristo: 'Monte Cristo',
  'Villa Tulumba': 'Tulumba',
  Huanchillas: 'Huanchilla',
  'Hipólito Bouchard': 'Buchardo',
  Anisacate: 'Anizacate',
  'Villa La Bolsa': 'La Bolsa',
  'Villa Los Aromos': 'Los Aromos',
  // Formas comunes de escribirlos (si la lista no cargó, el paciente escribe libre)
  'Carlos Paz': 'Villa Carlos Paz',
  'Corral de Bustos Ifflinger': 'Corral de Bustos',
  'Dalmacio Vélez Sarsfield': 'Dalmacio Vélez',
  Laspiur: 'Saturnino María Laspiur',
  'Villa de María de Río Seco': 'Villa de María',
  'Cura Brochero': 'Villa Cura Brochero',
  Mackenna: 'Vicuña Mackenna',
  Huinca: 'Huinca Renancó',
  Huidobro: 'Villa Huidobro',
  Bouchard: 'Buchardo',
  'San Antonio': 'San Antonio de Arredondo',
  'General Belgrano': 'Villa General Belgrano',
};

export type ParadaRecorrido = { camioneta: Camioneta; dia: DiaRecorrido };

// Índice normalizado: localidad → parada con el día MÁS TARDÍO.
const INDICE: ReadonlyMap<string, ParadaRecorrido> = (() => {
  const m = new Map<string, ParadaRecorrido>();
  for (const camioneta of Object.keys(RECORRIDO_COLEGIO) as Camioneta[]) {
    for (const dia of [1, 2, 3] as const) {
      for (const loc of RECORRIDO_COLEGIO[camioneta][dia]) {
        const k = normalizarLocalidad(loc);
        const previa = m.get(k);
        if (!previa || dia > previa.dia) m.set(k, { camioneta, dia });
      }
    }
  }
  return m;
})();

const ALIAS_NORM: ReadonlyMap<string, string> = new Map(
  Object.entries(ALIAS_RECORRIDO).map(([a, r]) => [normalizarLocalidad(a), normalizarLocalidad(r)]),
);

// En qué camioneta y qué día del recorrido llega a `localidad` (null si no figura).
export function paradaRecorrido(localidad: string): ParadaRecorrido | null {
  const k = normalizarLocalidad(localidad);
  if (!k) return null;
  return INDICE.get(k) ?? INDICE.get(ALIAS_NORM.get(k) ?? '') ?? null;
}

export type LlegadaColegio = {
  viaje: string; // "jueves 10 de diciembre"
  entrega: string; // "lunes 14 de diciembre" (+ " (fecha estimada)" si el viaje es estimado)
  entregaIso: string;
  estimada: boolean;
  parada: ParadaRecorrido | null;
  titulo: string; // frase grande de la caja del paso Colegio
  nota: string; // nota interna para Atención ("Llega por Colegio: …")
};

// Llegada a la farmacia de `localidad` con el viaje `viaje` (medianoche UTC).
export function llegadaColegio(
  viaje: Date,
  localidad: string,
  feriados: readonly string[] = FERIADOS_COLEGIO,
): LlegadaColegio {
  const parada = paradaRecorrido(localidad);
  const dia = parada?.dia ?? DIAS_HABILES_ENTREGA_COLEGIO;
  const viajeIso = viaje.toISOString().slice(0, 10);
  const entregaIso = sumarDiasHabilesColegio(viajeIso, dia, feriados);
  const estimada = esViajeEstimado(viajeIso);
  const v = fechaRepartoTexto(viaje);
  const e = fechaRepartoTexto(new Date(`${entregaIso}T00:00:00Z`));
  const sufijo = estimada ? ' (fecha estimada)' : '';
  const cuando = parada ? `el ${e}` : `a más tardar el ${e}`;
  const titulo = `Llega a la farmacia de tu localidad ${cuando}${sufijo}.`;
  const nota = [
    `Llega por Colegio: sale con el reparto del ${v}${sufijo}`,
    parada ? `camioneta ${parada.camioneta}, día ${parada.dia}` : 'localidad fuera del recorrido',
    `llega a la farmacia ${cuando}`,
  ].join(' · ');
  return { viaje: v, entrega: `${e}${sufijo}`, entregaIso, estimada, parada, titulo, nota };
}

// Autocompletar del Colegio: si el paciente escribe el nombre como figura en
// el recorrido ("San Marcos Sud", "Buchardo") y la lista oficial lo tiene con
// otro nombre ("San Marcos", "Hipólito Bouchard"), devuelve el nombre oficial.
// Solo usa ALIAS_RECORRIDO, así que "San Marcos Sud" nunca cae en "San Marcos
// Sierra" ni al revés. null si no hay alias para ese texto.
export function oficialDesdeRecorrido(texto: string, localidades: readonly string[]): string | null {
  const k = normalizarLocalidad(texto);
  if (!k) return null;
  for (const [oficial, recorrido] of Object.entries(ALIAS_RECORRIDO)) {
    if (normalizarLocalidad(recorrido) !== k) continue;
    const enLista = localidades.find((l) => normalizarLocalidad(l) === normalizarLocalidad(oficial));
    if (enLista) return enLista;
  }
  return null;
}

// true si lo que va escribiendo el paciente es el comienzo de un nombre del
// recorrido que en la lista oficial se llama distinto ("San Marcos S…" puede
// terminar en "San Marcos Sud" o en "San Marcos Sierras"): ahí el
// autocompletar NO debe adivinar todavía.
export function esComienzoDeNombreRecorrido(texto: string): boolean {
  const k = normalizarLocalidad(texto);
  if (!k) return false;
  return Object.values(ALIAS_RECORRIDO).some((r) => {
    const n = normalizarLocalidad(r);
    return n !== k && n.startsWith(k);
  });
}
