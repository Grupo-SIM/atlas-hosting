/**
 * Os 30 projetos da demo, na ordem do poço (de cima para baixo), copiados do `projetos.js` do pacote original.
 * **Clientes fictícios, feitos para a demo**: num portfólio de verdade saem todos antes de publicar. As imagens de cada
 * um ficam em `frontend/public/magma/projetos/<id>/` (capa 1600, card 1024, card-p 512, 1 e 2), e a ordem da lista é a
 * ordem no poço e nos "Próximos projetos".
 */
export interface DemoProject {
  id: string;
  name: string;
  role: string;
  /** Dois parágrafos: o pedido e a solução. */
  text: string[];
  type: string;
  year: string;
}

export const PROJECTS: DemoProject[] = [
  {
    id: "sopro",
    name: "Sopro",
    role: "Site, motion e WebGL",
    text: [
      "Um estúdio de marca e campanha que queria um site com a mão deles: nada de grade de cases e frase de efeito.",
      "O mouse pinta uma tinta pesada sobre a página e, por dentro dela, aparece o nome em letras infladas. O resto do site segue a mesma regra: tudo se descobre mexendo.",
    ],
    type: "Estúdio criativo",
    year: "2026",
  },
  {
    id: "lastro",
    name: "Lastro",
    role: "Site, 3D e direção de arte",
    text: [
      "Conta PJ para quem precisa de um banco que pareça sólido desde a primeira tela.",
      "O cartão de titânio é 3D ao vivo: inclina com o cursor e, na rolagem, vira e encaixa no app. A página é toda em preto e prata, sem um ícone de cofrinho.",
    ],
    type: "Banco digital para empresas",
    year: "2025",
  },
  {
    id: "drip",
    name: "Drip",
    role: "Site e agendamento",
    text: [
      "Uma esmalteria de bairro com agenda cheia no Instagram e nenhum site.",
      "Oito cartas de unhas atravessam a página em leque, escada e pilha até cada uma pousar no seu serviço. O agendamento fecha em quatro toques.",
    ],
    type: "Esmalteria",
    year: "2026",
  },
  {
    id: "sumico",
    name: "Sumiço",
    role: "Site e ilustração",
    text: [
      "Chá gelado em lata para quem some no fim de semana: a marca precisava de um site com cheiro de mato.",
      "A lata entra no meio de folhas, frutas e bichos ilustrados, e cada sabor troca a mata inteira em volta dela.",
    ],
    type: "Chá gelado",
    year: "2025",
  },
  {
    id: "alisio",
    name: "Alísio",
    role: "Site, 3D e roteiro de rolagem",
    text: [
      "Viagens sob medida montadas por um especialista no WhatsApp. O site tinha que vender a sensação de embarcar.",
      "As persianas de três janelas de avião sobem e a câmera atravessa a do meio, desce pelas nuvens até o destino e volta para o cartão de embarque.",
    ],
    type: "Agência de viagens",
    year: "2025",
  },
  {
    id: "sinal",
    name: "Sinal",
    role: "Site e WebGL",
    text: [
      "Um estúdio que faz imagem, vídeo e marca com IA, e não queria parecer mais um gerador de imagem.",
      "Tudo em 1 bit: a esfera explode em pontos que formam o título e descem a página como uma chuva de sinal.",
    ],
    type: "Estúdio de IA",
    year: "2026",
  },
  {
    id: "scoopie",
    name: "Scoopie",
    role: "Site, 3D e embalagem digital",
    text: [
      "Sorvete de pote com fila na porta. O pedido foi um site tão divertido quanto a embalagem.",
      "O pote em 3D desce a página rolando e o rótulo descola, virando a faixa que abre os sabores.",
    ],
    type: "Sorveteria artesanal",
    year: "2025",
  },
  {
    id: "torra",
    name: "Torra",
    role: "Site e filme",
    text: [
      "Uma cafeteria que torra o próprio grão toda terça e vende o café no balcão e na loja online.",
      "A miniatura entre as duas palavras do nome cresce até a tela cheia e vira o filme da torra, do grão cru à xícara.",
    ],
    type: "Cafeteria com torra própria",
    year: "2025",
  },
  {
    id: "pomo",
    name: "Pomo",
    role: "Site e loja",
    text: [
      "Sucos prensados a frio em garrafa de vidro, vendidos por assinatura.",
      "A home é uma tela só: a roda troca o sabor no carrossel e o clique leva a garrafa, sem corte, para a página do produto.",
    ],
    type: "Sucos prensados",
    year: "2025",
  },
  {
    id: "ping",
    name: "Ping",
    role: "Site e WebGL",
    text: [
      "Rastreador para carro, moto e frota, num mercado em que todo site mostra o mesmo mapa.",
      "Vinte e oito mil pontos viram satélite, Terra, carro e caminhão, e explodem num redemoinho a cada troca.",
    ],
    type: "Rastreamento veicular",
    year: "2026",
  },
  {
    id: "brasa",
    name: "Brasa",
    role: "Site e tipografia",
    text: [
      "Smash burger de balcão, sem mesa e sem garçom. A marca fala alto e o site precisava falar junto.",
      "Ao rolar, a palavra SMASH desce como a espátula e esmaga o nome na chapa. O cardápio vem logo embaixo, sem rodeio.",
    ],
    type: "Hamburgueria",
    year: "2024",
  },
  {
    id: "zenite",
    name: "Zênite",
    role: "Site e 3D",
    text: [
      "Instaladora de energia solar residencial que queria sair do azul-marinho com painel no telhado.",
      "Uma casa em miniatura flutua num pedaço de terra no céu, entre nuvens que seguem o cursor.",
    ],
    type: "Energia solar",
    year: "2025",
  },
  {
    id: "grau",
    name: "Grau",
    role: "Site e 3D",
    text: [
      "Ótica com exame de vista e óculos prontos em sete dias.",
      "A página nasce desfocada e só fica nítida através da lente dos óculos em 3D, das armações ao estojo.",
    ],
    type: "Ótica",
    year: "2024",
  },
  {
    id: "purpa",
    name: "Purpa",
    role: "Site e motion",
    text: [
      "Açaí grosso batido na hora, com delivery que não para no verão.",
      "O nome gigante enche de açaí, o copo pula na frente com os complementos e o símbolo cresce até cobrir a tela.",
    ],
    type: "Açaiteria",
    year: "2025",
  },
  {
    id: "ceru",
    name: "Ceru",
    role: "Site e shader",
    text: [
      "Um assistente de IA para o trabalho, que escreve, pesquisa e analisa no contexto da empresa.",
      "Céu em pixel sobre um vídeo de paisagem, a caixa de chat no meio do título e uma página clara, de startup, sem um canto arredondado.",
    ],
    type: "Plataforma de IA",
    year: "2026",
  },
  {
    id: "aroeira",
    name: "Aroeira",
    role: "Site e filme",
    text: [
      "Uma casa modernista alugada inteira, com equipe, para seis suítes de hóspedes.",
      "Um plano só, preso à rolagem, sai do living, passa sobre a piscina e sobe até a casa caber inteira na mata.",
    ],
    type: "Casa de temporada",
    year: "2024",
  },
  {
    id: "breu",
    name: "Breu",
    role: "Site e direção de arte",
    text: [
      "Perfumes que só abrem à noite. A marca pediu um site escuro de verdade.",
      "Um jardim desce com a rolagem e um fio de luz corre por uma raiz até acender cada frasco.",
    ],
    type: "Perfumaria",
    year: "2025",
  },
  {
    id: "shari",
    name: "Shari",
    role: "Site e fotografia",
    text: [
      "Restaurante japonês com rodízio e delivery no domingo.",
      "A barca de sushi passa sobre o nome gigante, o dia do balcão aparece em horários e o salão abre em panorama.",
    ],
    type: "Restaurante japonês",
    year: "2025",
  },
  {
    id: "proa",
    name: "Proa",
    role: "Site e filme",
    text: [
      "Um iate de 60 pés alugado por diária, com tripulação e chef a bordo.",
      "O site conta um dia no mar: quatro planos de drone presos à rolagem e um relógio que gira das sete da manhã às dez da noite.",
    ],
    type: "Charter de iate",
    year: "2025",
  },
  {
    id: "aster",
    name: "Aster",
    role: "Site e motion",
    text: [
      "Um estúdio de marca, site e campanha com cara de cartaz.",
      "O cartaz de um projeto entra de lado, cobre a tela e encolhe até virar uma letra do nome do estúdio.",
    ],
    type: "Estúdio de design",
    year: "2026",
  },
  {
    id: "fermento",
    name: "Fermento",
    role: "Site e 3D",
    text: [
      "Pizzaria de forno a lenha com salão, retirada e delivery.",
      "A mesma pizza atravessa o site: se parte em oito, gira no cardápio, entra no forno e fecha o pedido.",
    ],
    type: "Pizzaria napolitana",
    year: "2024",
  },
  {
    id: "uvra",
    name: "Uvra",
    role: "Site e filme",
    text: [
      "Uma vinícola com visitas, degustação e clube de assinatura.",
      "A página inteira é um filme pintado que entra num quadro da galeria, segue a uva até a taça e volta para a parede.",
    ],
    type: "Vinícola",
    year: "2026",
  },
  {
    id: "nubo",
    name: "Nubo",
    role: "Site e ilustração",
    text: [
      "Sites, sistemas e apps sob medida, do rabisco ao produto no ar.",
      "Um avião de papel atravessa uma nuvem gigante e cada serviço aparece onde ele pousa.",
    ],
    type: "Software house",
    year: "2025",
  },
  {
    id: "akari",
    name: "Akari",
    role: "Site e filme da lata",
    text: [
      "Cerveja de tradição japonesa em lata, vendida em bares, empórios e online.",
      "A lata gira sozinha no escuro, com gotas que escorrem, e o filme abre o rótulo inteiro na rolagem.",
    ],
    type: "Cervejaria",
    year: "2026",
  },
  {
    id: "gaivota",
    name: "Gaivota",
    role: "Site e filme",
    text: [
      "Um drone de 249 gramas, de uma fabricante pequena, contra gigantes do setor.",
      "Ele decola de uma duna com a rolagem e a tela do controle sobe por cima do voo.",
    ],
    type: "Drone dobrável",
    year: "2024",
  },
  {
    id: "tecla",
    name: "Tecla",
    role: "Site, 3D e som",
    text: [
      "Um teclado mecânico de alumínio, em lote numerado.",
      "Setenta e cinco teclas em 3D, com o som de cada uma ao passar o mouse.",
    ],
    type: "Teclado mecânico",
    year: "2025",
  },
  {
    id: "pelu",
    name: "Pelu",
    role: "Site e 3D",
    text: [
      "Pet shop com banho e tosa, ração e brinquedo.",
      "Os bichos e os produtos viram personagens em 3D, de cores fortes, que reagem ao cursor.",
    ],
    type: "Pet shop",
    year: "2025",
  },
  {
    id: "margem",
    name: "Margem",
    role: "Site e motion",
    text: [
      "Estúdio de design de marcas com mais de quarenta projetos.",
      "A rolagem atravessa um túnel de trabalhos: cada projeto sai da parede e vira a abertura do case.",
    ],
    type: "Estúdio de marcas",
    year: "2024",
  },
  {
    id: "blip",
    name: "Blip Studios",
    role: "Site e 3D",
    text: [
      "Um estúdio de criação de sites que queria um site mais divertido que o dos clientes.",
      "Uma TV retrô gira com o mouse, o cenário muda de ângulo e uma mancha líquida troca a cor da página.",
    ],
    type: "Estúdio de sites",
    year: "2026",
  },
  {
    id: "nook",
    name: "Nook",
    role: "Site e 3D",
    text: [
      "Arquitetura e interiores, do estudo do terreno à obra entregue.",
      "Maquetes em 3D ao vivo sobre ondas de cor, e um arco fixo que vira céu, planta e croqui.",
    ],
    type: "Escritório de arquitetura",
    year: "2025",
  },
];
