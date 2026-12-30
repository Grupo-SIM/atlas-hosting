/**
 * O que as pessoas mais buscam para um site, em português, com os termos em inglês que acham boas fotos (as bibliotecas
 * livres são descritas em inglês). Só entra aqui o que a tradução automática erra ("reunião" vira a ilha, "academia"
 * vira escola) ou o que fica melhor com mais de um termo. O primeiro termo é o principal.
 */
const TERMS: Record<string, string> = {
  academia: "gym, fitness",
  acougue: "butcher, raw meat",
  advocacia: "law books, gavel",
  advogado: "lawyer, gavel",
  alimento: "food",
  amigo: "friends",
  aniversario: "birthday, birthday cake",
  apartamento: "apartment, living room",
  arquitetura: "architecture, modern building",
  atendimento: "customer service, call center",
  autoescola: "driving car, steering wheel",
  bairro: "neighborhood, street houses",
  banda: "band concert, guitar",
  barbearia: "barber, beard",
  bebe: "baby",
  bebida: "drink, cocktail",
  beleza: "makeup, beauty",
  bolo: "cake",
  cabeleireiro: "hairdresser, hair salon",
  cabelo: "hair, hairdresser",
  cachorro: "dog",
  cafe: "coffee",
  cafeteria: "coffee shop, coffee",
  caminhao: "truck",
  carne: "meat, steak",
  carro: "car",
  casa: "house, home interior",
  casal: "couple",
  casamento: "wedding, wedding rings",
  celular: "smartphone",
  churrasco: "barbecue, grill",
  cidade: "city, skyline",
  clinica: "clinic, medical",
  comida: "food, meal",
  compra: "shopping, shopping bag",
  computador: "computer, laptop",
  confeitaria: "pastry, cake",
  construcao: "construction, construction worker",
  "construcao civil": "construction, construction worker",
  consultorio: "medical office, clinic",
  contabilidade: "calculator, accounting",
  contador: "calculator, accounting",
  corrida: "running, runner",
  costura: "sewing, fabric",
  cozinha: "kitchen, cooking",
  crianca: "child, children playing",
  culto: "worship, church",
  danca: "dance, dancer",
  decoracao: "interior design, home decor",
  dentista: "dentist, teeth",
  dinheiro: "money, coins",
  doce: "candy, dessert",
  educacao: "classroom, books",
  empreendedor: "entrepreneur, businessman",
  empresa: "office, business",
  encanador: "plumbing, pipes",
  energia: "energy, power lines",
  "energia solar": "solar panel",
  enfermeira: "nurse",
  engenharia: "engineering, construction",
  equipe: "teamwork, team meeting",
  escola: "school, classroom",
  escritorio: "office desk, office",
  esporte: "sport, athlete",
  estetica: "skin care, spa",
  estudo: "studying, books",
  evento: "conference, event",
  faculdade: "university, students",
  familia: "family, parents child",
  farmacia: "pharmacy, pills",
  fazenda: "farm, field",
  ferramenta: "tools",
  festa: "party, celebration",
  filho: "child, parents child",
  financa: "finance, calculator",
  fisioterapia: "physiotherapy, massage",
  flor: "flowers",
  floricultura: "flower shop, bouquet",
  fotografo: "photographer, camera",
  fundo: "background texture, pattern",
  futebol: "soccer",
  gestante: "pregnant woman",
  hamburguer: "burger",
  homem: "man, man portrait",
  idoso: "elderly, grandparents",
  igreja: "church",
  imobiliaria: "house, apartment",
  imovel: "house, apartment",
  industria: "factory, industry",
  informatica: "computer, circuit board",
  internet: "laptop, network cable",
  investimento: "stock market, finance",
  jardim: "garden",
  jardinagem: "gardening, garden",
  joia: "jewelry, ring",
  lanche: "sandwich, burger",
  lanchonete: "burger, diner",
  livraria: "bookshop, books",
  livro: "books",
  logistica: "warehouse, truck",
  loja: "shop, store",
  mae: "mother, mother child",
  manicure: "nails, manicure",
  maquiagem: "makeup",
  marcenaria: "carpentry, woodworking",
  marketing: "marketing, social media",
  massagem: "massage, spa",
  mecanico: "mechanic, engine",
  medicina: "medical, stethoscope",
  medico: "medical, doctor",
  mercado: "supermarket, fruit market",
  mesa: "desk, table",
  moda: "fashion, clothes",
  moto: "motorcycle",
  mudanca: "moving boxes, truck",
  mulher: "woman, woman portrait",
  musica: "music, guitar",
  natal: "christmas",
  natureza: "nature, forest",
  negocio: "business, businessman",
  noiva: "bride",
  nutricionista: "healthy food, salad",
  obra: "construction, construction worker",
  oficina: "mechanic, car repair",
  otica: "eyeglasses",
  padaria: "bakery, bread",
  pai: "father, father child",
  paisagem: "landscape, mountains",
  pao: "bread",
  parque: "park",
  pessoa: "people, portrait",
  "pet shop": "dog, cat",
  pintor: "painting wall, paint roller",
  piscina: "swimming pool",
  pousada: "hotel room, hotel",
  praia: "beach",
  predio: "building, skyscraper",
  presente: "gift",
  professor: "teacher, classroom",
  psicologia: "therapy, conversation",
  psicologo: "therapy, conversation",
  restaurante: "restaurant, dinner table",
  reuniao: "meeting room, business meeting",
  roupa: "clothes, fashion",
  salao: "hair salon, hairdresser",
  "salao de beleza": "hair salon, hairdresser",
  salgado: "snack, pastry",
  saude: "healthcare, medical",
  seguranca: "security camera, lock",
  sorriso: "smile",
  sorvete: "ice cream",
  sucesso: "success, celebration",
  tecnologia: "technology, computer",
  terreno: "field, land",
  trabalho: "working laptop, workspace",
  transporte: "transport, truck",
  treino: "workout, gym",
  vela: "candle",
  vendas: "shopping, handshake",
  veterinario: "veterinarian, dog",
  viagem: "travel, airplane",
  vinho: "wine",
};

const STOP = new Set(
  "a ao aos as com da das de do dos e em na nas no nos o os ou para por pra sem um uma uns umas".split(
    " "
  )
);

/** Minúsculas, sem acento e só com letras e números (tira também os comandos da busca, como `-` e `:`). */
export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** O singular mais provável, do mais certo para o menos. */
const singulars = (w: string) => [
  w,
  ...(/oes$|aes$/.test(w) ? [w.replace(/[oa]es$/, "ao")] : []),
  ...(/eis$/.test(w) ? [w.replace(/eis$/, "el")] : []),
  ...(/ais$/.test(w) ? [w.replace(/ais$/, "al")] : []),
  ...(/ns$/.test(w) ? [w.replace(/ns$/, "m")] : []),
  ...(/es$/.test(w) ? [w.slice(0, -2)] : []),
  ...(/s$/.test(w) ? [w.slice(0, -1)] : []),
];

const feminine = (w: string) => (/a$/.test(w) ? [`${w.slice(0, -1)}o`] : []);

/** Os termos em inglês do que está no dicionário; `null` se não está. */
export function knownTerms(query: string): string[] | null {
  const words = plain(query).split(" ");
  const last = words.pop() ?? "";
  const first = words.map(w => `${w} `).join("");
  const forms = singulars(last).flatMap(w => [w, ...feminine(w)]);
  // "médicas" → "medica" → "medico": a palavra como veio vale antes das deduzidas.
  const hit = [...singulars(last), ...forms]
    .map(w => `${first}${w}`)
    .find(w => Object.hasOwn(TERMS, w));
  return hit ? (TERMS[hit] ?? "").split(", ") : null;
}

/** As palavras que contam numa frase ("mulher no computador" → mulher, computador). */
export const mainWords = (query: string) =>
  query
    .trim()
    .split(/\s+/)
    .filter(w => plain(w) && !STOP.has(plain(w)))
    .slice(0, 3);
