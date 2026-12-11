export type Level = 'Iniciante' | 'Intermediário' | 'Avançado';
export type Language = 'Inglês' | 'Espanhol' | 'Francês' | 'Alemão' | 'Italiano' | 'Russo';
export type PracticeMode = 'conversation' | 'pronunciation';

export interface Lesson {
  id: string;
  title: string;
  description: string;
  level: Level;
  topic: string;
  category: 'Cotidiano' | 'Trabalho' | 'Pronúncia';
  icon: string;
  baseInstruction: string;
}

export interface PronunciationGuide {
  focus: string;
  tips: string[];
  sampleSounds: string[];
}

export const LANGUAGES: Language[] = [
  'Inglês',
  'Espanhol',
  'Francês',
  'Alemão',
  'Italiano',
  'Russo',
];

export const PRONUNCIATION_GUIDES: Record<Language, PronunciationGuide> = {
  Inglês: {
    focus: 'Sons de TH (/θ/ e /ð/), R retroflexo, vogais curtas vs. longas e terminações consonantais.',
    tips: [
      'Posicione a ponta da língua suavemente entre os dentes para o TH em "think" e "this".',
      'Não adicione uma vogal extra ao final de palavras terminadas em consoante (ex: "work", "stop").',
      'Diferencie vogais curtas e longas como "ship" vs. "sheep" e "live" vs. "leave".',
    ],
    sampleSounds: ['think / this', 'world / work', 'ship / sheep'],
  },
  Espanhol: {
    focus: 'R vibrante simples e múltiplo (R/RR), som gutural do J/G e pronúncia clara das cinco vogais.',
    tips: [
      'Vibre a língua uma vez para o R simples ("pero") e várias vezes para o RR ("perro").',
      'Pronuncie o J e o G (antes de e/i) com ar na garganta, como em "trabajo" e "gente".',
      'Mantenha B e V com som suave e parecido entre os lábios ("trabajar", "vivir").',
    ],
    sampleSounds: ['pero / perro', 'trabajo / jefe', 'cinco / ciudad'],
  },
  Francês: {
    focus: 'Vogais nasais, som fechado do U (/y/), R uvular e ligações (liaisons) entre palavras.',
    tips: [
      'Para o U francês ("tu", "bureau"), faça bico de "u" enquanto tenta dizer "i".',
      'Relaxe a base da língua para o R suave vindo da garganta ("merci", "travail").',
      'Não pronuncie a maioria das consoantes finais, exceto em liaisons como "les amis".',
    ],
    sampleSounds: ['tu / tout', 'bonjour / merci', 'bon / bien / pain'],
  },
  Alemão: {
    focus: 'Vogais com trema (ä, ö, ü), diferença entre ich-Laut e ach-Laut, e consoantes finais fortes.',
    tips: [
      'Para Ö e Ü, arredonde os lábios enquanto pronuncia "ê" ou "i" ("schön", "Büro").',
      'O "ch" após i/e é leve e frontal ("ich"), enquanto após a/o/u é forte na garganta ("Buch").',
      'Pronuncie "sp" e "st" no início de palavras como "shp" e "sht" ("sprechen", "Stelle").',
    ],
    sampleSounds: ['ich / ach', 'schön / über', 'sprechen / Arbeit'],
  },
  Italiano: {
    focus: 'Consoantes duplas (geminate), dígrafos GN/GL/SC e ritmo melódico das sílabas.',
    tips: [
      'Segure o som das consoantes dobradas por mais tempo ("pala" vs. "palla", "lavoro" vs. "collega").',
      'Pronuncie "gn" como "nh" ("gnocchi") e "gl" antes de "i" como "lh" ("famiglia").',
      'Articule todas as vogais finais com clareza para manter a musicalidade da frase.',
    ],
    sampleSounds: ['casa / cassa', 'famiglia / progetto', 'scelta / ufficio'],
  },
  Russo: {
    focus: 'Consoantes duras vs. moles (palatalização), redução do О átono, som de Ы e acento tônico móvel.',
    tips: [
      'Quando uma vogal О não é tônica, ela soa próxima de "a" ("хорошо" soa como "kharashó").',
      'Para o som Ы ("вы", "мы"), recue a língua enquanto mantém os lábios relaxados, sem fazer bico.',
      'Suavize a consoante antes de Ь, Е, Ё, И, Ю, Я elevando o meio da língua ao céu da boca.',
    ],
    sampleSounds: ['привет / спасибо', 'хорошо / работа', 'мы / вы / пять'],
  },
};

export const LESSONS: Lesson[] = [
  // Iniciante
  {
    id: 'greetings',
    title: 'Saudações e Apresentações',
    description: 'Aprenda a cumprimentar pessoas, dizer seu nome e conversar de forma natural.',
    level: 'Iniciante',
    topic: 'Cotidiano',
    category: 'Cotidiano',
    icon: '👋',
    baseInstruction: 'Esta é uma aula de saudações para iniciantes. Ajude o aluno a praticar cumprimentos, como se apresentar, perguntar como alguém está e responder educadamente.'
  },
  {
    id: 'work-first-day',
    title: 'Primeiro Dia no Trabalho',
    description: 'Cumprimente colegas, apresente sua função e faça perguntas básicas no escritório.',
    level: 'Iniciante',
    topic: 'Trabalho',
    category: 'Trabalho',
    icon: '🏢',
    baseInstruction: 'O cenário é o primeiro dia de trabalho em uma empresa. Pratique diálogos simples de escritório: apresentar-se aos colegas, dizer sua área de atuação, perguntar onde fica a sala de reuniões e combinar uma pausa para o café.'
  },
  {
    id: 'restaurant',
    title: 'No Restaurante e Café',
    description: 'Pratique como fazer pedidos, perguntar sobre o cardápio e pedir a conta.',
    level: 'Iniciante',
    topic: 'Restaurante',
    category: 'Cotidiano',
    icon: '🍽️',
    baseInstruction: 'O cenário é um restaurante ou café. O aluno deve tentar fazer um pedido, perguntar sobre ingredientes ou recomendações e pedir a conta.'
  },
  {
    id: 'shopping-daily',
    title: 'Compras e Supermercado',
    description: 'Pergunte preços, tamanhos, formas de pagamento e encontre produtos.',
    level: 'Iniciante',
    topic: 'Compras',
    category: 'Cotidiano',
    icon: '🛍️',
    baseInstruction: 'O cenário é uma loja ou supermercado. Ajude o aluno a perguntar preços, pedir tamanhos ou quantidades diferentes e finalizar a compra no caixa.'
  },
  {
    id: 'directions-city',
    title: 'Transporte e Direções',
    description: 'Peça informações na rua, use transporte público e chegue ao destino.',
    level: 'Iniciante',
    topic: 'Cidade',
    category: 'Cotidiano',
    icon: '🚇',
    baseInstruction: 'O aluno está se deslocando pela cidade. Pratique como perguntar direções, comprar bilhetes de metrô/ônibus e confirmar pontos de referência.'
  },
  {
    id: 'pronunciation-basics',
    title: 'Treino de Pronúncia: Sons Essenciais',
    description: 'Pratique os fonemas fundamentais, vogais e consoantes características do idioma.',
    level: 'Iniciante',
    topic: 'Pronúncia',
    category: 'Pronúncia',
    icon: '🎙️',
    baseInstruction: 'Esta aula é focada em treino intensivo de pronúncia básica. Apresente palavras curtas e sons essenciais do idioma, peça para o aluno repetir e dê feedback detalhado sobre articulação.'
  },

  // Intermediário
  {
    id: 'work-meetings',
    title: 'Reuniões e Alinhamentos no Trabalho',
    description: 'Dê atualizações de projetos, expresse opiniões e alinhe prazos com sua equipe.',
    level: 'Intermediário',
    topic: 'Trabalho',
    category: 'Trabalho',
    icon: '📊',
    baseInstruction: 'Simule uma reunião semanal de equipe no trabalho. Peça ao aluno para atualizar o status de uma tarefa, explicar um pequeno imprevisto, sugerir uma solução e concordar com prazos.'
  },
  {
    id: 'work-clients',
    title: 'Comunicação com Clientes e Colegas',
    description: 'Resolva solicitações, agende chamadas e mantenha um tom profissional cordial.',
    level: 'Intermediário',
    topic: 'Trabalho',
    category: 'Trabalho',
    icon: '🤝',
    baseInstruction: 'O cenário é uma conversa de trabalho com um cliente ou colega de outro departamento. Pratique esclarecer dúvidas, confirmar requisitos, pedir informações por prazo e manter um tom colaborativo.'
  },
  {
    id: 'travel',
    title: 'Viagens, Hotel e Aeroporto',
    description: 'Lide com check-in, imigração, reservas de hotel e imprevistos em viagens.',
    level: 'Intermediário',
    topic: 'Viagens',
    category: 'Cotidiano',
    icon: '✈️',
    baseInstruction: 'O cenário é um aeroporto ou recepção de hotel. Pratique check-in, perguntas na imigração, resolução de problemas com bagagem ou reserva e pedidos ao concierge.'
  },
  {
    id: 'health-doctor',
    title: 'Consultório Médico e Farmácia',
    description: 'Descreva sintomas, entenda orientações médicas e peça medicamentos.',
    level: 'Intermediário',
    topic: 'Saúde',
    category: 'Cotidiano',
    icon: '🩺',
    baseInstruction: 'O cenário é uma consulta médica ou atendimento na farmácia. Ajude o aluno a explicar sintomas, responder perguntas sobre frequência e entender instruções de uso.'
  },
  {
    id: 'housing-rent',
    title: 'Aluguel e Vida Cotidiana',
    description: 'Visite imóveis, negocie detalhes com o proprietário e resolva serviços da casa.',
    level: 'Intermediário',
    topic: 'Moradia',
    category: 'Cotidiano',
    icon: '🏠',
    baseInstruction: 'O cenário é alugar um apartamento ou falar com um vizinho/proprietário. Pratique perguntas sobre contrato, contas inclusas, manutenção e regras do prédio.'
  },
  {
    id: 'pronunciation-rhythm',
    title: 'Treino de Pronúncia: Ritmo e Entonação',
    description: 'Aperfeiçoe a cadência natural das frases, sílabas tônicas e conexões entre palavras.',
    level: 'Intermediário',
    topic: 'Pronúncia',
    category: 'Pronúncia',
    icon: '🎵',
    baseInstruction: 'Conduza um treino de ritmo, entonação e ligações sonoras em frases completas do dia a dia e do trabalho. Peça ao aluno para repetir frases com naturalidade e corrija a sílaba tônica e a melodia.'
  },

  // Avançado
  {
    id: 'job-interview',
    title: 'Entrevista de Emprego',
    description: 'Treine respostas estruturadas sobre experiência, conquistas e desafios técnicos.',
    level: 'Avançado',
    topic: 'Carreira',
    category: 'Trabalho',
    icon: '💼',
    baseInstruction: 'Realize uma simulação de entrevista de emprego exigente. Pergunte sobre experiências anteriores, resolução de conflitos, pontos fortes e objetivos de carreira, refinando vocabulário executivo e clareza.'
  },
  {
    id: 'work-negotiation',
    title: 'Negociação e Liderança no Trabalho',
    description: 'Defenda propostas, negocie contratos, dê feedback e conduza decisões difíceis.',
    level: 'Avançado',
    topic: 'Trabalho',
    category: 'Trabalho',
    icon: '📈',
    baseInstruction: 'Simule uma reunião estratégica de negociação ou liderança corporativa. Desafie o aluno a defender um orçamento, negociar condições com diplomacia e dar feedback construtivo com vocabulário preciso.'
  },
  {
    id: 'work-presentation',
    title: 'Apresentações e Pitch Corporativo',
    description: 'Apresente resultados, conduza demos e responda perguntas estratégicas ao vivo.',
    level: 'Avançado',
    topic: 'Trabalho',
    category: 'Trabalho',
    icon: '🎤',
    baseInstruction: 'O aluno está apresentando um projeto ou resultado para diretoria/investidores. Faça perguntas incisivas após a explicação e ajude a refinar transições, argumentação e dicção persuasiva.'
  },
  {
    id: 'culture',
    title: 'Cultura, Gírias e Tradições',
    description: 'Explore expressões idiomáticas, humor local, cinema e etiqueta cultural.',
    level: 'Avançado',
    topic: 'Cultura',
    category: 'Cotidiano',
    icon: '🎭',
    baseInstruction: 'Discuta aspectos culturais profundos do país onde o idioma é falado. Explore expressões idiomáticas, referências culturais e diferenças de registro formal e informal.'
  },
  {
    id: 'debates-tech',
    title: 'Atualidades, Tecnologia e Debates',
    description: 'Construa argumentos sólidos sobre inovação, sociedade e tendências globais.',
    level: 'Avançado',
    topic: 'Debate',
    category: 'Cotidiano',
    icon: '💡',
    baseInstruction: 'Proponha debates instigantes sobre tecnologia, mercado de trabalho do futuro e sociedade. Incentive o aluno a usar conectivos avançados, contra-argumentar e sustentar opiniões complexas.'
  },
  {
    id: 'pronunciation-mastery',
    title: 'Treino de Pronúncia: Sotaque e Fluidez',
    description: 'Refine nuances fonéticas difíceis, pares mínimos e fala rápida com precisão.',
    level: 'Avançado',
    topic: 'Pronúncia',
    category: 'Pronúncia',
    icon: '🗣️',
    baseInstruction: 'Realize um treinamento avançado de redução de sotaque e precisão fonética. Trabalhe pares mínimos difíceis, trava-línguas úteis e frases corporativas complexas, corrigindo micro-detalhes de pronúncia.'
  }
];

export interface UserProgress {
  selectedLanguage: Language;
  level: Level;
  practiceMode?: PracticeMode;
  completedLessons: string[];
  totalConversations: number;
  lastPerformanceScore: number;
}
