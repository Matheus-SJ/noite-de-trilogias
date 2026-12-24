// Configuração do Mini App — Noite de Trilogias
// Para conectar à sua Planilha Google, cole abaixo a URL do Web App do Google Apps Script
// (veja o passo a passo rápido no arquivo README.md ou dentro do botão "Configurar").
window.APP_CONFIG = {
  // Cole aqui a URL terminada em /exec gerada no Google Apps Script.
  // Enquanto estiver vazia, o app funciona em MODO DE TESTE (salva no seu navegador).
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbzll1_7UsE8k9iDLQgiWi0ytooU8bNHqpsb4pvEeIof8s_4yGZ_YFxcfw60iy5Kn6JJ/exec",

  // Total esperado de votantes
  TOTAL_VOTERS: 5,

  // Título da sessão
  SESSION_TITLE: "Noite de Trilogias",
  SESSION_SUBTITLE: "Baseado na Tierlist do PeeWeeCast (Papinho #059) • TOP TRI & TRI LEGAL",

  // IDs das 5 trilogias ativas por padrão (pode trocar por qualquer uma da lista abaixo
  // ou direto no botão "Escolher as 5 trilogias" no app, que gera um link pronto!)
  DEFAULT_SELECTED_IDS: ["lotr", "bttf", "darkknight", "indianajones", "28days"],
};

// Todas as 10 trilogias classificadas como TOP TRI ou TRI LEGAL no vídeo
window.TRILOGIES = [
  {
    id: "godfather",
    title: "O Poderoso Chefão",
    originalTitle: "The Godfather",
    tier: "TOP TRI",
    tierRank: 1,
    years: "1972 • 1974 • 1990",
    genre: "Drama • Máfia",
    runtime: "~9h 02min",
    runtimeTag: "longa",
    vibeTag: "epico",
    poster: "assets/posters/godfather.jpg",
    films: [
      "O Poderoso Chefão (1972)",
      "O Poderoso Chefão: Parte II (1974)",
      "O Poderoso Chefão: Parte III (1990)",
    ],
    synopsis:
      "A ascensão e a cobrança de uma das famílias mafiosas mais poderosas de Nova York. Vito Corleone tenta manter suas tradições, enquanto seu filho Michael é puxado para um império de poder, lealdade e sacrifícios familiares.",
    peeweeNote:
      "1º lugar do TOP TRI no vídeo: exaltada pelos dois primeiros filmes como clássicos absolutos (e um terceiro bom, embora abaixo).",
  },
  {
    id: "lotr",
    title: "O Senhor dos Anéis",
    originalTitle: "The Lord of the Rings",
    tier: "TOP TRI",
    tierRank: 2,
    years: "2001 • 2002 • 2003",
    genre: "Fantasia • Épico",
    runtime: "~9h 18min",
    runtimeTag: "longa",
    vibeTag: "epico",
    poster: "assets/posters/lotr.jpg",
    films: [
      "A Sociedade do Anel (2001)",
      "As Duas Torres (2002)",
      "O Retorno do Rei (2003)",
    ],
    synopsis:
      "O jovem hobbit Frodo herda um anel mágico cobiçado pelo Senhor Sombrio Sauron. Ao lado de uma improvável sociedade de amigos, ele cruza a Terra-média para destruir o artefato antes que o mundo caia em trevas.",
    peeweeNote:
      "Chamada no vídeo de a única trilogia em que os três filmes são perfeitos. Ficou em 2º no TOP TRI por um 'voto com força'.",
  },
  {
    id: "bttf",
    title: "De Volta para o Futuro",
    originalTitle: "Back to the Future",
    tier: "TOP TRI",
    tierRank: 3,
    years: "1985 • 1989 • 1990",
    genre: "Aventura • Ficção Científica",
    runtime: "~5h 42min",
    runtimeTag: "curta",
    vibeTag: "aventura",
    poster: "assets/posters/bttf.jpg",
    films: [
      "De Volta para o Futuro (1985)",
      "De Volta para o Futuro II (1989)",
      "De Volta para o Futuro III (1990)",
    ],
    synopsis:
      "Marty McFly e o excêntrico cientista Doc Brown transformam um DeLorean em máquina do tempo. Entre os anos 1950, um futuro colorido e o Velho Oeste, qualquer detalhe alterado ameaça mudar o destino de todo mundo.",
    peeweeNote:
      "Sinônimo de aventura pura: fechou o TOP TRI com diversão leve, ritmo excelente e nostalgia lá no alto.",
  },
  {
    id: "spiderman",
    title: "Homem-Aranha (Sam Raimi)",
    originalTitle: "Spider-Man Trilogy",
    tier: "TRI LEGAL",
    tierRank: 4,
    years: "2002 • 2004 • 2007",
    genre: "Super-herói • Ação",
    runtime: "~6h 27min",
    runtimeTag: "media",
    vibeTag: "aventura",
    poster: "assets/posters/spiderman.jpg",
    films: [
      "Homem-Aranha (2002)",
      "Homem-Aranha 2 (2004)",
      "Homem-Aranha 3 (2007)",
    ],
    synopsis:
      "Peter Parker tenta conciliar aluguel atrasado, amores complicados e a culpa de ter grandes poderes em Nova York — enfrentando Duende Verde, Doutor Octopus e os próprios excessos enquanto aprende o peso da responsabilidade.",
    peeweeNote:
      "1º lugar do TRI LEGAL: cheia de alma e nostalgia, puxada pelo 2º filme considerado impecável.",
  },
  {
    id: "28days",
    title: "Saga Extermínio — Trilogia dos 28",
    originalTitle: "28 Days / Weeks / Years Later",
    tier: "TRI LEGAL",
    tierRank: 5,
    years: "2002 • 2007 • 2025",
    genre: "Terror • Sobrevivência",
    runtime: "~5h 28min",
    runtimeTag: "curta",
    vibeTag: "classico",
    poster: "assets/posters/28days.jpg",
    films: [
      "28 Dias Depois (2002)",
      "28 Semanas Depois (2007)",
      "28 Anos Depois (2025)",
    ],
    synopsis:
      "Um vírus de fúria devasta a Grã-Bretanha em questão de dias. A trilogia acompanha diferentes gerações de sobreviventes lidando com o colapso da sociedade, quarentenas instáveis e os limites do que é humano.",
    peeweeNote:
      "Elogiada pelo impacto do primeiro filme e pela força do retorno em '28 Anos Depois', mesmo com tropeços no segundo.",
  },
  {
    id: "dollars",
    title: "Trilogia dos Dólares",
    originalTitle: "Dollars Trilogy",
    tier: "TRI LEGAL",
    tierRank: 6,
    years: "1964 • 1965 • 1966",
    genre: "Faroeste • Clássico",
    runtime: "~7h 09min",
    runtimeTag: "media",
    vibeTag: "classico",
    poster: "assets/posters/dollars.jpg",
    films: [
      "Por um Punhado de Dólares (1964)",
      "Por uns Dólares a Mais (1965)",
      "Três Homens em Conflito (1966)",
    ],
    synopsis:
      "O pistoleiro solitário conhecido como 'O Homem Sem Nome' atravessa fronteiras poeirentas entre bandos rivais, caçadores de recompensa e um lendário tesouro — com duelos tensos e a trilha imortal de Ennio Morricone.",
    peeweeNote:
      "Considerada a entidade máxima do faroeste, culminando em 'Três Homens em Conflito'.",
  },
  {
    id: "starwars",
    title: "Star Wars (Original)",
    originalTitle: "Star Wars Original Trilogy",
    tier: "TRI LEGAL",
    tierRank: 7,
    years: "1977 • 1980 • 1983",
    genre: "Ficção Científica • Aventura",
    runtime: "~6h 18min",
    runtimeTag: "media",
    vibeTag: "aventura",
    poster: "assets/posters/starwars.jpg",
    films: [
      "Uma Nova Esperança (1977)",
      "O Império Contra-Ataca (1980)",
      "O Retorno de Jedi (1983)",
    ],
    synopsis:
      "Em uma galáxia dominada pelo Império, o jovem Luke Skywalker se une a Leia, Han Solo e mestres Jedi para liderar a Aliança Rebelde — descobrindo que o maior confronto não é só contra a Estrela da Morte, mas dentro da própria família.",
    peeweeNote:
      "Trilogia preferida de Star Wars no vídeo: forte nos Episódios IV e V, e icônica até nos altos e baixos do VI.",
  },
  {
    id: "httyd",
    title: "Como Treinar o Seu Dragão",
    originalTitle: "How to Train Your Dragon",
    tier: "TRI LEGAL",
    tierRank: 8,
    years: "2010 • 2014 • 2019",
    genre: "Animação • Aventura",
    runtime: "~5h 06min",
    runtimeTag: "curta",
    vibeTag: "aventura",
    poster: "assets/posters/httyd.jpg",
    films: [
      "Como Treinar o Seu Dragão (2010)",
      "Como Treinar o Seu Dragão 2 (2014)",
      "O Mundo Oculto (2019)",
    ],
    synopsis:
      "Na ilha viking de Berk, onde todos caçam dragões, o jovem Soluço cria uma amizade impossível com Banguela, um raro Fúria da Noite. Juntos, eles desafiam tradições antigas e aprendem o verdadeiro significado de crescer.",
    peeweeNote:
      "O 1º filme é chamado de 10/10, e o 3º encerra a jornada com um final emocionante.",
  },
  {
    id: "darkknight",
    title: "Batman: Cavaleiro das Trevas",
    originalTitle: "The Dark Knight Trilogy",
    tier: "TRI LEGAL",
    tierRank: 9,
    years: "2005 • 2008 • 2012",
    genre: "Ação • Suspense",
    runtime: "~7h 37min",
    runtimeTag: "media",
    vibeTag: "acao",
    poster: "assets/posters/darkknight.jpg",
    films: [
      "Batman Begins (2005)",
      "O Cavaleiro das Trevas (2008)",
      "O Cavaleiro das Trevas Ressurge (2012)",
    ],
    synopsis:
      "Bruce Wayne transforma seu medo em símbolo para combater o crime em Gotham. Mas a chegada do imprevisível Coringa e de ameaças que expõem a fragilidade da cidade leva o herói a testar até onde vai sua própria moral.",
    peeweeNote:
      "Avaliada em 8, 10 e 7: o pico de 'O Cavaleiro das Trevas' joga a trilogia lá em cima.",
  },
  {
    id: "evildead",
    title: "Evil Dead",
    originalTitle: "Evil Dead Trilogy",
    tier: "TRI LEGAL",
    tierRank: 10,
    years: "1981 • 1987 • 1992",
    genre: "Terror • Terrir",
    runtime: "~4h 10min",
    runtimeTag: "curta",
    vibeTag: "classico",
    poster: "assets/posters/evildead.jpg",
    films: [
      "Uma Noite Alucinante (1981)",
      "Uma Noite Alucinante 2 (1987)",
      "Uma Noite Alucinante 3 (1992)",
    ],
    synopsis:
      "Um fim de semana numa cabana isolada vira caos quando o Livro dos Mortos é lido em voz alta. O azarado Ash Williams evolui de vítima assustada para herói absurdo de motosserra — indo parar até na Idade Média.",
    peeweeNote:
      "Subiu de TRI para TRI LEGAL graças ao 'voto com força' pela criatividade cult e pelo humor maluco do 3º filme.",
  },
  {
    id: "indianajones",
    title: "Indiana Jones (Trilogia Original)",
    originalTitle: "Indiana Jones Original Trilogy",
    tier: "BÔNUS • AVENTURA",
    tierRank: 11,
    years: "1981 • 1984 • 1989",
    genre: "Aventura • Ação",
    runtime: "~6h 00min",
    runtimeTag: "curta",
    vibeTag: "aventura",
    poster: "assets/posters/indianajones.jpg",
    films: [
      "Os Caçadores da Arca Perdida (1981)",
      "O Templo da Perdição (1984)",
      "A Última Cruzada (1989)",
    ],
    synopsis:
      "O arqueólogo e aventureiro Indiana Jones cruza selvas, desertos e castelos atrás de relíquias lendárias antes que caiam em mãos erradas — misturando armadilhas, humor afiado, perseguições inesquecíveis e a parceria hilária com o próprio pai.",
    noteLabel: "Escolha extra do grupo:",
    peeweeNote:
      "Clássico máximo de aventura (fora da lista do vídeo) adicionado no lugar de O Poderoso Chefão para trazer mais ritmo e diversão à votação.",
  },
  {
    id: "madmax",
    title: "Mad Max (Trilogia Original)",
    originalTitle: "Mad Max Original Trilogy",
    tier: "TRI MEIA BOCA",
    tierRank: 12,
    years: "1979 • 1981 • 1985",
    genre: "Ação • Pós-apocalíptico",
    runtime: "~4h 55min",
    runtimeTag: "curta",
    vibeTag: "acao",
    poster: "assets/posters/madmax.jpg",
    films: [
      "Mad Max (1979)",
      "Mad Max 2: A Caçada Continua (1981)",
      "Mad Max: Além da Cúpula do Trovão (1985)",
    ],
    synopsis:
      "Num futuro australiano árido e sem lei, o ex-policial Max Rockatansky cruza estradas devastadas fugindo do passado e enfrentando gangues motorizadas, lutas por combustível e cidades improváveis no deserto.",
    peeweeNote:
      "Adicionada como opção extra no seletor: no vídeo ficou em TRI MEIA BOCA porque compararam muito com Estrada da Fúria (2015), embora o 2º filme tenha sido bastante elogiado.",
  },
  {
    id: "matrix",
    title: "Matrix (Trilogia Original)",
    originalTitle: "The Matrix Trilogy",
    tier: "BÔNUS • SCI-FI",
    tierRank: 13,
    years: "1999 • 2003 • 2003",
    genre: "Ficção Científica • Ação",
    runtime: "~6h 43min",
    runtimeTag: "media",
    vibeTag: "acao",
    poster: "assets/posters/matrix.png",
    films: [
      "Matrix (1999)",
      "Matrix Reloaded (2003)",
      "Matrix Revolutions (2003)",
    ],
    synopsis:
      "O hacker Neo descobre que a realidade conhecida é uma simulação criada por máquinas para controlar a humanidade. Ao lado de Morpheus e Trinity, ele precisa escolher entre a ilusão confortável ou lutar pela liberdade do mundo real.",
    noteLabel: "Escolha extra do grupo:",
    peeweeNote:
      "Clássico divisor de águas da ficção científica e da ação (fora da lista do vídeo), adicionado ao seletor para quem quiser votar em sci-fi.",
  },
];
