/* PartyMint content banks — all written for PartyMint. Quiz questions
 * are standard, checkable facts phrased in our own words (no trivia
 * database was copied). Bluff answers are documented facts; the `fact`
 * note on each records why the answer is right. Word Race validates
 * against the plain-English word lists below, and the game tells
 * players exactly that.
 */
(function (global) {
  "use strict";

  var QUIZ = {
    general: { label: "General Knowledge", questions: [
      { q: "How many minutes are there in a full week?", o: ["10,080", "8,640", "7,200", "12,000"], a: 0 },
      { q: "Which is the largest ocean on Earth?", o: ["Atlantic", "Indian", "Pacific", "Arctic"], a: 2 },
      { q: "How many sides does a hexagon have?", o: ["Five", "Six", "Seven", "Eight"], a: 1 },
      { q: "Which planet is known as the Red Planet?", o: ["Venus", "Jupiter", "Saturn", "Mars"], a: 3 },
      { q: "What is the main ingredient in guacamole?", o: ["Avocado", "Tomato", "Onion", "Pepper"], a: 0 },
      { q: "How many letters are in the English alphabet?", o: ["24", "25", "26", "27"], a: 2 },
      { q: "Which animal is called the 'Ship of the Desert'?", o: ["Horse", "Camel", "Donkey", "Goat"], a: 1 },
      { q: "What do bees produce?", o: ["Milk", "Silk", "Wax only", "Honey"], a: 3 },
      { q: "Which gas do plants absorb from the air?", o: ["Carbon dioxide", "Oxygen", "Nitrogen", "Helium"], a: 0 },
      { q: "How many players of one football team are on the pitch at once?", o: ["9", "10", "11", "12"], a: 2 },
      { q: "Which is the longest river in the world?", o: ["Amazon", "Nile", "Yangtze", "Indus"], a: 1 },
      { q: "What is the chemical symbol for gold?", o: ["Gd", "Go", "Ag", "Au"], a: 3 },
      { q: "How many colours are in a rainbow?", o: ["Seven", "Six", "Eight", "Five"], a: 0 },
      { q: "Which instrument measures temperature?", o: ["Barometer", "Thermometer", "Speedometer", "Compass"], a: 1 }
    ]},
    pakistan: { label: "Pakistan", questions: [
      { q: "In which year did Pakistan come into being?", o: ["1945", "1946", "1947", "1948"], a: 2 },
      { q: "What is the national language of Pakistan?", o: ["Punjabi", "Urdu", "Sindhi", "Pashto"], a: 1 },
      { q: "Which is the highest mountain in Pakistan?", o: ["Nanga Parbat", "Tirich Mir", "K2", "Gasherbrum I"], a: 2 },
      { q: "Karachi stands on the shore of which sea?", o: ["Arabian Sea", "Red Sea", "Caspian Sea", "Bay of Bengal"], a: 0 },
      { q: "Who composed Pakistan's national anthem tune?", o: ["Hafeez Jullundhri", "Ahmad Ghulamali Chagla", "Faiz Ahmad Faiz", "Josh Malihabadi"], a: 1 },
      { q: "Which river is the longest in Pakistan?", o: ["Chenab", "Jhelum", "Ravi", "Indus"], a: 3 },
      { q: "The Badshahi Mosque is in which city?", o: ["Lahore", "Multan", "Peshawar", "Hyderabad"], a: 0 },
      { q: "Pakistan's national animal is the…", o: ["Snow leopard", "Markhor", "Ibex", "Chinkara"], a: 1 },
      { q: "Which city is famous for its sports goods industry?", o: ["Faisalabad", "Gujranwala", "Sialkot", "Rawalpindi"], a: 2 },
      { q: "Mohenjo-daro is in which province?", o: ["Punjab", "Khyber Pakhtunkhwa", "Balochistan", "Sindh"], a: 3 },
      { q: "What is the currency of Pakistan?", o: ["Rupee", "Taka", "Riyal", "Dirham"], a: 0 },
      { q: "Which pass connects Pakistan with China?", o: ["Khyber Pass", "Khunjerab Pass", "Bolan Pass", "Lowari Pass"], a: 1 },
      { q: "Pakistan's national sport is…", o: ["Cricket", "Squash", "Field hockey", "Polo"], a: 2 },
      { q: "The largest desert of Pakistan is the…", o: ["Thal", "Kharan", "Cholistan", "Thar"], a: 3 }
    ]},
    cricket: { label: "Cricket", questions: [
      { q: "How many balls are in one over?", o: ["Four", "Five", "Six", "Eight"], a: 2 },
      { q: "A batsman out on the very first ball he faces has made a…", o: ["Golden duck", "Silver duck", "Century", "Pair"], a: 0 },
      { q: "Which country won the first Cricket World Cup in 1975?", o: ["Australia", "West Indies", "England", "India"], a: 1 },
      { q: "Pakistan won the Cricket World Cup in which year?", o: ["1987", "1996", "1992", "1999"], a: 2 },
      { q: "How many wickets does a bowler take for a 'five-for'?", o: ["Three", "Four", "Six", "Five"], a: 3 },
      { q: "What does LBW stand for?", o: ["Leg Before Wicket", "Long Ball Wide", "Leg Behind Wicket", "Late Block Wicket"], a: 0 },
      { q: "A T20 innings is how many overs per side?", o: ["15", "20", "25", "50"], a: 1 },
      { q: "Which cricketer is nicknamed 'The Rawalpindi Express'?", o: ["Wasim Akram", "Waqar Younis", "Shoaib Akhtar", "Imran Khan"], a: 2 },
      { q: "If a batsman scores 100 runs, he has made a…", o: ["Double", "Ton-up", "Hundred club", "Century"], a: 3 },
      { q: "How many stumps are there at each end of the pitch?", o: ["Three", "Two", "Four", "One"], a: 0 },
      { q: "Which format is played over five days?", o: ["T20", "Test match", "ODI", "The Hundred"], a: 1 },
      { q: "A bowler who takes three wickets in three balls has a…", o: ["Triple", "Maiden", "Hat-trick", "Yorker"], a: 2 },
      { q: "The Ashes is a series between England and…", o: ["India", "New Zealand", "South Africa", "Australia"], a: 3 },
      { q: "What is a 'yorker'?", o: ["A ball pitched right up to the batsman's feet", "A slow bouncer", "A wide ball", "A ball that spins backwards"], a: 0 }
    ]},
    movies: { label: "Movies & TV", questions: [
      { q: "Which film series features a boy wizard with a lightning scar?", o: ["Percy Jackson", "Harry Potter", "The Hobbit", "Narnia"], a: 1 },
      { q: "In 'Toy Story', what is the cowboy's name?", o: ["Buzz", "Woody", "Jessie", "Rex"], a: 1 },
      { q: "Which movie features the ship Titanic sinking?", o: ["Poseidon", "The Perfect Storm", "Titanic", "Abyss"], a: 2 },
      { q: "Who plays the friendly ogre in 'Shrek'?", o: ["Mike Myers (voice)", "Eddie Murphy (voice)", "Jim Carrey", "Robin Williams"], a: 0 },
      { q: "In which film would you hear 'May the Force be with you'?", o: ["Star Trek", "Avatar", "Star Wars", "Dune"], a: 2 },
      { q: "Which animated film is set under the sea with a clownfish father?", o: ["Finding Nemo", "Shark Tale", "Moana", "Luca"], a: 0 },
      { q: "What is the name of Batman's home city?", o: ["Metropolis", "Gotham City", "Star City", "Central City"], a: 1 },
      { q: "Which film has a snowman who loves warm hugs?", o: ["Happy Feet", "The Snowman", "Frozen", "Ice Age"], a: 2 },
      { q: "A 'sequel' is a film that…", o: ["Comes before the first film", "Continues the story of an earlier film", "Is a remake", "Has no dialogue"], a: 1 },
      { q: "Which superhero carries a shield with a star?", o: ["Iron Man", "Thor", "Captain America", "Hulk"], a: 2 },
      { q: "In 'Home Alone', where does the family travel without Kevin?", o: ["London", "Paris", "New York", "Rome"], a: 1 },
      { q: "Which classic film ends with a couple at an airport in Casablanca?", o: ["Casablanca", "Gone with the Wind", "The Maltese Falcon", "Vertigo"], a: 0 },
      { q: "What kind of animal is Baloo in 'The Jungle Book'?", o: ["Tiger", "Panther", "Bear", "Wolf"], a: 2 },
      { q: "Which director is famous for 'Jurassic Park' and 'E.T.'?", o: ["James Cameron", "Steven Spielberg", "Ridley Scott", "Tim Burton"], a: 1 }
    ]},
    science: { label: "Science", questions: [
      { q: "What is H2O more commonly called?", o: ["Salt", "Water", "Hydrogen", "Oxygen"], a: 1 },
      { q: "How many legs does a spider have?", o: ["Six", "Ten", "Eight", "Twelve"], a: 2 },
      { q: "At what temperature Celsius does water boil at sea level?", o: ["90°C", "100°C", "120°C", "80°C"], a: 1 },
      { q: "Which part of the plant makes food using sunlight?", o: ["Root", "Stem", "Flower", "Leaf"], a: 3 },
      { q: "What force keeps us on the ground?", o: ["Magnetism", "Gravity", "Friction", "Pressure"], a: 1 },
      { q: "How many bones are in the adult human body?", o: ["206", "186", "226", "250"], a: 0 },
      { q: "Which organ pumps blood around the body?", o: ["Liver", "Lung", "Heart", "Brain"], a: 2 },
      { q: "The Sun is a…", o: ["Planet", "Star", "Comet", "Moon"], a: 1 },
      { q: "Which of these is a metal?", o: ["Wood", "Plastic", "Copper", "Glass"], a: 2 },
      { q: "How long does the Earth take to go once around the Sun?", o: ["One month", "One day", "One year", "One week"], a: 2 },
      { q: "What do caterpillars turn into?", o: ["Bees", "Butterflies", "Beetles", "Moths only"], a: 1 },
      { q: "Which sense do you use to taste?", o: ["Tongue (taste)", "Nose only", "Skin", "Ears"], a: 0 },
      { q: "Ice is water in which state?", o: ["Gas", "Liquid", "Plasma", "Solid"], a: 3 },
      { q: "Which bird cannot fly but swims?", o: ["Ostrich", "Penguin", "Kiwi", "Emu"], a: 1 }
    ]}
  };

  var DRAW_WORDS = [
    "apple","banana","bicycle","boat","book","bridge","bus","butterfly","cake","camera",
    "car","castle","cat","chair","clock","cloud","cow","crown","cup","dog",
    "door","dragon","drum","duck","egg","elephant","eye","fish","flag","flower",
    "fork","frog","ghost","giraffe","guitar","hammer","hat","heart","helicopter","horse",
    "house","ice cream","island","key","kite","ladder","lamp","leaf","lion","moon",
    "mountain","mouse","mushroom","nose","octopus","orange","owl","palm tree","panda","pencil",
    "penguin","piano","pig","pizza","plane","rainbow","ring","river","robot","rocket",
    "scissors","shark","sheep","ship","shoe","snail","snake","snowman","spider","spoon",
    "star","sun","table","tent","tiger","tooth","train","tree","turtle","umbrella",
    "volcano","watch","whale","wheel","window","zebra","anchor","balloon","banana split","beach",
    "bread","candle","carrot","cheese","chicken","circus","coconut","comb","desert","diamond",
    "dolphin","donkey","eagle","fire","glasses","gloves","grape","hand","kangaroo","lemon"
  ];

  /* Word Race: the prompt gives a category + a starting letter; an
   * answer counts only if it is in that category's list below (the game
   * says so openly). Lists are plain everyday words, written for this. */
  var WORD_RACE = {
    animals: { label: "Animals", words: [
      "alligator","ant","anteater","antelope","ape","armadillo","badger","bat","bear","beaver","bee","beetle","bison","buffalo","butterfly","camel","cat","caterpillar","cheetah","chicken","chimpanzee","cobra","cockroach","cow","coyote","crab","crocodile","crow","deer","dog","dolphin","donkey","dove","dragonfly","duck","eagle","eel","elephant","elk","emu","falcon","ferret","finch","flamingo","fly","fox","frog","gazelle","gecko","gerbil","giraffe","goat","goldfish","goose","gorilla","hamster","hare","hawk","hedgehog","heron","hippopotamus","hornet","horse","hummingbird","hyena","iguana","jaguar","jellyfish","kangaroo","koala","ladybird","lamb","lemur","leopard","lion","lizard","llama","lobster","lynx","meerkat","mole","monkey","moose","mosquito","moth","mouse","mule","octopus","ostrich","otter","owl","ox","oyster","panda","panther","parrot","peacock","pelican","penguin","pig","pigeon","pony","porcupine","possum","prawn","puffin","puma","python","quail","rabbit","raccoon","rat","raven","reindeer","rhinoceros","robin","salmon","scorpion","seahorse","seal","shark","sheep","shrimp","skunk","sloth","snail","snake","sparrow","spider","squid","squirrel","starfish","stork","swan","tapir","termite","tiger","toad","tortoise","toucan","trout","turkey","turtle","viper","vulture","walrus","wasp","weasel","whale","wolf","wombat","woodpecker","worm","yak","zebra"
    ]},
    food: { label: "Food & Drink", words: [
      "almond","apple","apricot","artichoke","asparagus","avocado","bacon","bagel","banana","basil","beans","beef","beetroot","biscuit","bread","broccoli","brownie","burger","butter","cabbage","cake","candy","carrot","cashew","cauliflower","celery","cereal","cheese","cherry","chicken","chilli","chocolate","cinnamon","coconut","coffee","cola","cookie","corn","cream","cucumber","cupcake","curry","custard","dates","donut","dumpling","egg","eggplant","falafel","fig","fish","flour","garlic","ginger","grape","gravy","hamburger","hazelnut","honey","iceberg","ice cream","jam","jelly","juice","kebab","ketchup","kiwi","lamb","leek","lemon","lentils","lettuce","lime","lollipop","macaroni","mango","maple syrup","melon","milk","mint","muffin","mushroom","mustard","nachos","noodles","nutmeg","oatmeal","olive","omelette","onion","orange","oregano","oyster","pancake","papaya","pasta","peach","peanut","pear","peas","pecan","pepper","pickle","pie","pineapple","pizza","plum","popcorn","pork","porridge","potato","prawn","pretzel","prune","pudding","pumpkin","quiche","quinoa","radish","raisin","raspberry","rice","roast","roll","salad","salmon","salt","sandwich","sausage","shrimp","smoothie","soda","soup","soya","spinach","steak","strawberry","sugar","sushi","syrup","taco","tea","toast","toffee","tomato","tuna","turkey","turnip","vanilla","vinegar","waffle","walnut","water","watermelon","yogurt","zucchini"
    ]},
    countries: { label: "Countries", words: [
      "afghanistan","albania","algeria","andorra","angola","argentina","armenia","australia","austria","azerbaijan","bahamas","bahrain","bangladesh","barbados","belarus","belgium","belize","benin","bhutan","bolivia","botswana","brazil","brunei","bulgaria","burundi","cambodia","cameroon","canada","chad","chile","china","colombia","comoros","congo","costa rica","croatia","cuba","cyprus","czechia","denmark","djibouti","dominica","ecuador","egypt","eritrea","estonia","ethiopia","fiji","finland","france","gabon","gambia","georgia","germany","ghana","greece","grenada","guatemala","guinea","guyana","haiti","honduras","hungary","iceland","india","indonesia","iran","iraq","ireland","italy","jamaica","japan","jordan","kazakhstan","kenya","kuwait","laos","latvia","lebanon","lesotho","liberia","libya","lithuania","luxembourg","madagascar","malawi","malaysia","maldives","mali","malta","mauritania","mauritius","mexico","moldova","monaco","mongolia","montenegro","morocco","mozambique","myanmar","namibia","nepal","netherlands","new zealand","nicaragua","niger","nigeria","north korea","norway","oman","pakistan","panama","paraguay","peru","philippines","poland","portugal","qatar","romania","russia","rwanda","samoa","san marino","saudi arabia","senegal","serbia","seychelles","sierra leone","singapore","slovakia","slovenia","somalia","south africa","south korea","spain","sri lanka","sudan","suriname","sweden","switzerland","syria","taiwan","tajikistan","tanzania","thailand","togo","tonga","tunisia","turkey","turkmenistan","uganda","ukraine","uruguay","uzbekistan","vanuatu","venezuela","vietnam","yemen","zambia","zimbabwe"
    ]},
    jobs: { label: "Jobs", words: [
      "accountant","actor","actress","architect","artist","astronaut","athlete","author","baker","banker","barber","barista","beekeeper","biologist","blacksmith","builder","butcher","captain","carpenter","cashier","chef","chemist","clerk","clown","coach","cobbler","composer","cook","courier","dancer","dentist","designer","detective","doctor","driver","editor","electrician","engineer","explorer","farmer","filmmaker","firefighter","fisherman","florist","footballer","gardener","geologist","glazier","guard","guide","hairdresser","historian","hunter","illustrator","inspector","interpreter","inventor","janitor","jeweller","journalist","judge","king","knight","landscaper","lawyer","lecturer","librarian","lifeguard","locksmith","magician","maid","manager","mason","mathematician","mayor","mechanic","merchant","messenger","midwife","miner","minister","model","monk","musician","nanny","navigator","novelist","nun","nurse","officer","operator","optician","painter","paramedic","pastor","pathologist","pharmacist","philosopher","photographer","physicist","pianist","pilot","plumber","poet","policeman","politician","porter","postman","potter","priest","principal","prisoner","professor","programmer","psychologist","publisher","queen","radiologist","ranger","receptionist","referee","reporter","researcher","sailor","salesman","scientist","sculptor","secretary","security","senator","shepherd","singer","smith","social worker","soldier","solicitor","surgeon","surveyor","tailor","teacher","technician","teller","therapist","trader","trainer","translator","treasurer","tutor","typist","umpire","undertaker","usher","veterinarian","violinist","waiter","warden","watchman","weaver","welder","woodcutter","writer","zookeeper"
    ]}
  };

  /* Bluff: obscure questions, REAL answers. Each `fact` note records
   * the documented basis for the answer (checked against standard
   * reference sources when this bank was written). */
  var BLUFF = [
    { q: "How many hearts does an octopus have?", a: "Three", fact: "Two hearts pump blood to the gills and one to the body — standard marine biology." },
    { q: "What is the dot over the letter 'i' called?", a: "A tittle", fact: "The dot over i and j is called a tittle, recorded in dictionaries." },
    { q: "What colour is a polar bear's skin under its white fur?", a: "Black", fact: "Polar bears have black skin; the fur only looks white because it reflects light." },
    { q: "What is the national animal of Scotland?", a: "The unicorn", fact: "The unicorn has been Scotland's national animal for centuries and appears on its royal arms." },
    { q: "How many noses does a slug have?", a: "Four", fact: "Slugs have four tentacle-like noses (two pairs of tentacles) — standard zoology references." },
    { q: "What is a group of flamingos called?", a: "A flamboyance", fact: "'A flamboyance of flamingos' is the recorded collective noun." },
    { q: "What was the very first item sold on eBay?", a: "A broken laser pointer", fact: "Sold in 1995 for $14.83; eBay's own company history records it." },
    { q: "Which is the only mammal that can truly fly?", a: "The bat", fact: "Bats are the only mammals capable of sustained flight; others only glide." },
    { q: "Which food never spoils — pots of it found in ancient Egyptian tombs were still edible?", a: "Honey", fact: "Honey's chemistry keeps it from spoiling; sealed tomb honey thousands of years old was still edible." },
    { q: "What colour were most carrots before Dutch farmers bred them in the 1600s?", a: "Purple", fact: "Early cultivated carrots were mainly purple (and some white/yellow); orange came later." },
    { q: "Which toy was the first ever advertised on television?", a: "Mr. Potato Head", fact: "Its 1952 TV advert was the first toy commercial on television." },
    { q: "Which animal has fingerprints almost identical to a human's?", a: "The koala", fact: "Koala fingerprints are so similar to humans' that they can confuse crime-scene checks." },
    { q: "Botanically speaking, which common 'berry' is not a true berry?", a: "The strawberry", fact: "In botany a berry forms from one ovary; strawberries form from many, so they are not true berries (bananas are)." },
    { q: "How long is an African elephant pregnant?", a: "About 22 months", fact: "The longest pregnancy of any land animal — just under two years." },
    { q: "What is the longest a snail can sleep?", a: "Up to three years", fact: "Some snails hibernate/estivate for up to three years when conditions are too dry." },
    { q: "Which human organ can regrow to full size after losing up to two-thirds of itself?", a: "The liver", fact: "The liver regenerates; documented in medical references." },
    { q: "Which letter of the alphabet appears in no US state name?", a: "Q", fact: "No US state name contains the letter Q — check the list of 50." },
    { q: "The croissant grew out of the kipferl — in which country was the kipferl invented?", a: "Austria", fact: "The kipferl is Viennese; French bakers later turned it into the croissant." },
    { q: "Hippopotomonstrosesquippedaliophobia is the fear of what?", a: "Long words", fact: "The word itself is famously long; the phobia name is recorded in dictionaries." },
    { q: "How many sides does every snowflake have?", a: "Six", fact: "Ice crystals grow with six-fold symmetry, so snowflakes have six sides/points." }
  ];

  var api = {
    QUIZ: QUIZ,
    DRAW_WORDS: DRAW_WORDS,
    WORD_RACE: WORD_RACE,
    BLUFF: BLUFF
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PMData = api;
})(typeof window !== "undefined" ? window : globalThis);

