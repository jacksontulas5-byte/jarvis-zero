import type {
  VaultCatalogPackage,
  VaultDepartmentMeta,
} from '../../types/knowledgeVault';

export const VAULT_DEPARTMENTS: VaultDepartmentMeta[] = [
  {
    id: 'uganda_education',
    name: 'Uganda Education',
    category: 'education',
    description:
      'Uganda Lower Secondary Curriculum (S1–S4) frameworks, competency outcomes, and study guides.',
    subjects: [
      'Mathematics',
      'Physics',
      'Chemistry',
      'Biology',
      'History & Political Education',
      'Geography',
      'Entrepreneurship',
      'ICT',
      'English Language',
      'Religious Education',
    ],
    accentColor: '#f59e0b',
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    category: 'science',
    description:
      'Algebra, geometry, trigonometry, matrices, vectors, probability, and calculus foundations.',
    subjects: ['Algebra & Numbers', 'Geometry & Vectors', 'Statistics & Calculus'],
    accentColor: '#38bdf8',
  },
  {
    id: 'science',
    name: 'Science',
    category: 'science',
    description:
      'Applied physics, chemistry, biology, astronomy, and environmental systems.',
    subjects: ['Physics', 'Chemistry', 'Biology', 'Astronomy', 'Environmental Science'],
    accentColor: '#22d3ee',
  },
  {
    id: 'technology_ai',
    name: 'Technology & AI',
    category: 'technology',
    description:
      'Computer science, programming, artificial intelligence, machine learning, robotics, and cybersecurity.',
    subjects: [
      'Computer Science & ICT',
      'Programming',
      'Artificial Intelligence & ML',
      'Robotics & Cybersecurity',
    ],
    accentColor: '#3b82f6',
  },
  {
    id: 'general_knowledge',
    name: 'General Knowledge',
    category: 'general',
    description:
      'Reference guides, encyclopaedic summaries, study methods, and imported references.',
    subjects: ['Reference Guides', 'Dictionaries (Expansion)', 'Research Compendiums'],
    accentColor: '#facc15',
  },
  {
    id: 'languages',
    name: 'Languages',
    category: 'education',
    description:
      'English Language comprehension, grammar, summary writing, composition, and future language packs.',
    subjects: ['English Language', 'Composition & Comprehension', 'Additional Languages'],
    accentColor: '#38bdf8',
  },
  {
    id: 'history',
    name: 'History',
    category: 'education',
    description:
      'East African history, pre-colonial states, independence movements, political education, and religious studies.',
    subjects: ['History & Political Education', 'Religious Education', 'Civics'],
    accentColor: '#94a3b8',
  },
  {
    id: 'geography',
    name: 'Geography',
    category: 'general',
    description:
      'East African physical geography, climate, drainage systems, map reading, and sustainable land use.',
    subjects: ['Physical Geography', 'Map Work & Fieldwork', 'Human & Regional Geography'],
    accentColor: '#34d399',
  },
  {
    id: 'health_life_skills',
    name: 'Health & Life Skills',
    category: 'science',
    description:
      'Human anatomy, physiology, nutrition, disease prevention, and entrepreneurship skills.',
    subjects: ['Human Anatomy & Health', 'Entrepreneurship', 'First Aid & Sanitation'],
    accentColor: '#f43f5e',
  },
  {
    id: 'engineering',
    name: 'Engineering',
    category: 'technology',
    description:
      'Electronics, circuit theory, computer networking, mechanics, and applied engineering references.',
    subjects: ['Electronics & Circuits', 'Computer Networking', 'Applied Engineering'],
    accentColor: '#60a5fa',
  },
];

/**
 * Curated offline-ready study packages.
 * Starter pack seeds small foundational Lower Secondary outlines locally;
 * additional packs download strictly on user demand without touching mobile data silently.
 */
export const VAULT_CATALOG_PACKAGES: VaultCatalogPackage[] = [
  {
    id: 'pkg_ug_lsc_core_starter',
    title: 'Uganda Lower Secondary Curriculum — Core Syllabus Guide (S1–S4)',
    departmentId: 'uganda_education',
    subject: 'Lower Secondary Curriculum Overview',
    curriculumLevel: 'Senior 1 – Senior 4 (CBC)',
    authorityType: 'official_curriculum',
    license: 'Public Educational Syllabus Outline (NCDC Aligned)',
    attribution: 'Aligned with NCDC Uganda Lower Secondary Competency-Based Curriculum',
    description:
      'Structured competency scope covering all 10 priority Uganda Lower Secondary subjects (Mathematics, Physics, Chemistry, Biology, History & Political Education, Geography, Entrepreneurship, ICT, English, Religious Education).',
    estimatedSizeBytes: 24500,
    pageCount: 5,
    documents: [
      {
        id: 'doc_ug_lsc_overview',
        title: 'Uganda Lower Secondary Curriculum (S1–S4) — Competency & Subject Guide',
        subject: 'Curriculum Overview & All 10 Core Subjects',
        curriculumLevel: 'Senior 1 – Senior 4',
        authorityType: 'official_curriculum',
        license: 'Public Educational Reference (NCDC CBC Aligned)',
        attribution: 'JARVIS Educational Compilation — NCDC Lower Secondary Framework',
        summary:
          'Competency-based Lower Secondary subject scopes, assessment model (activities of integration & project work), and core themes across Uganda S1–S4.',
        pages: [
          {
            pageNumber: 1,
            heading: 'Competency-Based Curriculum Structure (S1–S4)',
            content:
              'Uganda Lower Secondary Curriculum (Competency-Based Curriculum, rolled out by NCDC) shifts learning from memorization to practical competencies: critical thinking, communication, co-operation, mathematical computation, and ICT proficiency. Assessment combines continuous school-based Activities of Integration (AoI, 20%) and end-of-cycle UNEB UCE examinations (80%). Key core and elective subjects prioritized in JARVIS Knowledge Vault include Mathematics, Physics, Chemistry, Biology, History and Political Education, Geography, Entrepreneurship, ICT, English Language, and Religious Education (CRE/IRE).',
          },
          {
            pageNumber: 2,
            heading: 'Mathematics, Physics & Chemistry Core Strands',
            content:
              'Mathematics (S1–S4): Number bases, working with integers and fractions, linear equations and inequalities, ratios and percentages, coordinates and linear graphs, geometric constructions, bearings, business arithmetic, matrices, vectors, trigonometry (SOHCAHTOA, sine/cosine graphs), probability, and statistics (mean, median, mode, cumulative frequency). Physics (S1–S4): Measurements and scientific method, states of matter, force and Newtons laws, work, energy and power, heat transfer and expansion, reflection/refraction and lenses, waves and sound, electrostatics, Ohm law and DC circuits, magnetism and electromagnetism, radioactivity. Chemistry (S1–S4): Laboratory safety, separation of mixtures, atomic structure and periodic table, chemical bonding, mole concept and stoichiometry, acids, bases and salts, rates of reaction, electrochemistry, carbon and organic chemistry (alkanes, alkenes, alcohols), and industrial chemistry in East Africa.',
          },
          {
            pageNumber: 3,
            heading: 'Biology, Geography & Human Health Strands',
            content:
              'Biology (S1–S4): Cell structure (prokaryotic vs eukaryotic, plant vs animal cells), classification of living things, diffusion, osmosis and active transport, enzymes and nutrition, photosynthesis, respiration (aerobic and anaerobic), transport in plants and animals (xylem, phloem, mammalian heart), gaseous exchange, excretion and homeostasis, coordination (nervous and endocrine systems), reproduction, genetics and variation, and ecology/conservation. Geography (S1–S4): Map work (grid references, scale, contours, drainage), plate tectonics, weathering and soil formation, climate and vegetation regions of East Africa, population dynamics, agriculture, mining, industrialization, transport, and sustainable resource management in Uganda.',
          },
          {
            pageNumber: 4,
            heading: 'History, Political Education & Religious Education',
            content:
              'History and Political Education (S1–S4): Origin of humanity and migration/settlement in East Africa, pre-colonial centralized and decentralized societies (Buganda, Bunyoro, Ankole, Acholi, Karamojong), long-distance trade, scramble and partition of East Africa, colonial administration systems, nationalism and road to independence in Uganda, post-independence constitutional development, local government, East African Community (EAC) regional integration, and human rights/civic duties. Religious Education (CRE/IRE): Values, ethics, stewardship, family and community harmony, worship, service, justice, and peaceful coexistence in Ugandan society.',
          },
          {
            pageNumber: 5,
            heading: 'ICT, Entrepreneurship & English Language',
            content:
              'ICT (S1–S4): Computer hardware and software fundamentals, operating systems, file management, word processing, spreadsheets (formulas, charts, data analysis), presentation design, databases, internet safety, digital citizenship, and introductory web authoring/coding logic. Entrepreneurship (S1–S4): Entrepreneurial qualities, opportunity identification in local communities, market research, business planning, budgeting, cash-flow and bookkeeping, taxes and business registration in Uganda, customer care, and ethical business practices. English Language (S1–S4): Listening and speaking skills, reading comprehension, summary writing, functional writing (formal letters, reports, speeches, minutes), grammar and syntax, and creative composition.',
          },
        ],
      },
    ],
  },
  {
    id: 'pkg_ug_science_math_pack',
    title: 'Uganda S1–S4 STEM Pack — Mathematics, Physics, Chemistry & Biology',
    departmentId: 'mathematics',
    subject: 'Mathematics & Natural Sciences',
    curriculumLevel: 'Senior 1 – Senior 4',
    authorityType: 'supplementary_oer',
    license: 'CC BY 4.0 · Open Educational Study Guide',
    attribution: 'Supplementary Lower Secondary STEM Reference',
    description:
      'Worked formulas, laws, biology transport processes, chemical equations, and exam-ready definitions aligned with Lower Secondary topics.',
    estimatedSizeBytes: 38000,
    pageCount: 4,
    documents: [
      {
        id: 'doc_math_formulas_lsc',
        title: 'Lower Secondary Mathematics — Core Formulas & Worked Methods',
        subject: 'Mathematics',
        curriculumLevel: 'S1–S4',
        authorityType: 'supplementary_oer',
        license: 'CC BY 4.0',
        attribution: 'JARVIS Open STEM Library (Supplementary)',
        summary:
          'Essential formulas for quadratic equations, trigonometry, mensuration, compound interest, vectors, and grouped statistics.',
        pages: [
          {
            pageNumber: 1,
            heading: 'Algebra, Quadratics & Business Arithmetic',
            content:
              'Linear equation slope-intercept form: y = mx + c, where m = (y2 - y1) / (x2 - x1). Quadratic formula for ax^2 + bx + c = 0: x = (-b +/- sqrt(b^2 - 4ac)) / (2a). Discriminant D = b^2 - 4ac determines real roots (D > 0 two distinct roots, D = 0 one repeated root, D < 0 no real roots). Simple Interest: I = (P * R * T) / 100. Compound Interest: A = P * (1 + r/100)^n. Percentage profit = ((Selling Price - Cost Price) / Cost Price) * 100.',
          },
          {
            pageNumber: 2,
            heading: 'Trigonometry, Mensuration & Statistics',
            content:
              'Right-angled triangle ratios (SOHCAHTOA): sin(theta) = Opposite / Hypotenuse, cos(theta) = Adjacent / Hypotenuse, tan(theta) = Opposite / Adjacent. Pythagoras theorem: a^2 + b^2 = c^2. General triangle sine rule: a / sin(A) = b / sin(B) = c / sin(C). Cosine rule: a^2 = b^2 + c^2 - 2bc cos(A). Cylinder volume = pi * r^2 * h; Cone volume = (1/3) * pi * r^2 * h; Sphere volume = (4/3) * pi * r^3. Mean of grouped data = sum(f * x) / sum(f), where x is class midpoint and f is frequency.',
          },
        ],
      },
      {
        id: 'doc_sci_physics_bio_chem',
        title: 'Applied Physics, Chemistry & Biology — Key Principles',
        subject: 'Physics, Chemistry & Biology',
        curriculumLevel: 'S1–S4',
        authorityType: 'supplementary_oer',
        license: 'CC BY 4.0',
        attribution: 'JARVIS Open STEM Library (Supplementary)',
        summary:
          'Newtons laws, electrical circuits, mole calculations, acids/bases, cell transport (diffusion, osmosis, active transport), and photosynthesis.',
        pages: [
          {
            pageNumber: 1,
            heading: 'Mechanics, Electricity & Heat (Physics)',
            content:
              'Newtons First Law (Inertia): An object remains at rest or uniform motion unless acted on by a resultant force. Second Law: F = m * a (Newtons). Third Law: Every action has an equal and opposite reaction. Work W = F * d (Joules); Power P = W / t (Watts). Kinetic energy KE = 0.5 * m * v^2; Gravitational PE = m * g * h (g ~ 9.8 or 10 m/s^2 on Earth). Ohms Law: V = I * R (Voltage in Volts = Current in Amperes * Resistance in Ohms). Series total resistance R_total = R1 + R2 + ...; Parallel: 1/R_total = 1/R1 + 1/R2 + ... Electrical power P = V * I = I^2 * R.',
          },
          {
            pageNumber: 2,
            heading: 'Stoichiometry & Cellular Transport (Chemistry & Biology)',
            content:
              'Mole Concept: Number of moles n = mass (g) / molar mass (g/mol). At STP, 1 mole of ideal gas occupies 22.4 dm^3 (24 dm^3 at room temperature/pressure). pH scale runs 0–14: <7 acidic (H+ ions), 7 neutral, >7 alkaline (OH- ions). Neutralization: Acid + Base -> Salt + Water. Cellular Transport in Biology: Diffusion is passive movement of particles down a concentration gradient from high to low concentration. Osmosis is passive movement of water molecules across a selectively permeable membrane from a region of higher water potential (dilute solution) to lower water potential (concentrated solution). Active transport moves ions/molecules against a concentration gradient using ATP energy from respiration (e.g., mineral ion uptake by root hair cells). Photosynthesis equation: 6CO2 + 6H2O --(light, chlorophyll)--> C6H12O6 + 6O2.',
          },
        ],
      },
    ],
  },
  {
    id: 'pkg_general_science_pack',
    title: 'General Science — Astronomy, Ecology & Human Anatomy',
    departmentId: 'science',
    subject: 'Astronomy, Environmental Science & Anatomy',
    authorityType: 'supplementary_oer',
    license: 'CC BY 4.0 · Open Science Compendium',
    attribution: 'JARVIS General Science Reference Library',
    description:
      'Foundational reference on solar system astronomy, ecosystems & climate science, and major human body systems.',
    estimatedSizeBytes: 31000,
    pageCount: 3,
    documents: [
      {
        id: 'doc_gen_sci_astro_env_health',
        title: 'Astronomy, Environmental Science & Human Body Systems',
        subject: 'General Science & Anatomy',
        authorityType: 'supplementary_oer',
        license: 'CC BY 4.0',
        attribution: 'JARVIS General Science Compendium',
        summary:
          'Planetary order and gravity, biogeochemical cycles and conservation, plus circulatory, respiratory, nervous, and digestive anatomy.',
        pages: [
          {
            pageNumber: 1,
            heading: 'Astronomy & Planetary Science',
            content:
              'The Solar System consists of the Sun (a G-type main-sequence star fusing hydrogen into helium) orbited by eight planets: Mercury, Venus, Earth, Mars (terrestrial rocky planets), and Jupiter, Saturn, Uranus, Neptune (gas and ice giants). One Astronomical Unit (AU ~ 149.6 million km) is Earths average distance from the Sun. Light travels at c ~ 3.0 x 10^8 m/s, taking ~8.3 minutes from the Sun to Earth. Tides on Earth are driven primarily by the Moons gravitational gradient and secondarily by the Sun. Seasons result from Earths 23.5-degree axial tilt rather than distance from the Sun.',
          },
          {
            pageNumber: 2,
            heading: 'Environmental Science & Ecosystems',
            content:
              'Ecosystems link biotic communities (producers, primary/secondary consumers, decomposers) with abiotic factors (sunlight, water, soil pH, temperature). Roughly 10% of energy transfers between trophic levels while ~90% is lost via respiration and heat. Key biogeochemical cycles include the Water Cycle (evaporation, transpiration, condensation, precipitation), Carbon Cycle (photosynthesis, cellular respiration, decomposition, combustion), and Nitrogen Cycle (nitrogen fixation by Rhizobium bacteria, nitrification, assimilation, denitrification). Soil erosion prevention in tropical highlands relies on contour ploughing, terracing, mulching, agroforestry, and wetland buffer preservation.',
          },
          {
            pageNumber: 3,
            heading: 'Human Anatomy & Health Education',
            content:
              'Circulatory System: The four-chambered mammalian heart pumps deoxygenated blood from the right ventricle via the pulmonary artery to the lungs and oxygenated blood from the left ventricle via the aorta to the body. Respiratory System: Gas exchange occurs across thin, moist alveolar walls rich in capillaries via diffusion. Digestive System: Amylase breaks starch into maltose; pepsin/proteases break proteins into amino acids; bile emulsifies fats for lipase action; villi in the ileum maximize nutrient absorption. Public Health Basics: Malaria transmission via female Anopheles mosquitoes is prevented with insecticide-treated nets and vector source elimination; cholera and typhoid are prevented through clean boiled/treated water, sanitation, and handwashing.',
          },
        ],
      },
    ],
  },
  {
    id: 'pkg_tech_ai_engineering_pack',
    title: 'Technology, AI, Robotics & Engineering Reference Pack',
    departmentId: 'technology_ai',
    subject: 'Computer Science, AI, Electronics & Networking',
    authorityType: 'supplementary_oer',
    license: 'CC BY 4.0 · Open Engineering Reference',
    attribution: 'JARVIS Technology & Engineering Compendium',
    description:
      'Algorithms & data structures, AI/ML fundamentals, robotics kinematics & sensors, electronics, TCP/IP networking, and cybersecurity hygiene.',
    estimatedSizeBytes: 42000,
    pageCount: 4,
    documents: [
      {
        id: 'doc_cs_ai_robotics',
        title: 'Computer Science, Artificial Intelligence & Robotics Foundations',
        subject: 'Computer Science, AI, ML & Robotics',
        authorityType: 'supplementary_oer',
        license: 'CC BY 4.0',
        attribution: 'JARVIS Technology & AI Reference',
        summary:
          'Binary logic, programming paradigms, supervised/unsupervised/reinforcement learning, transformers, and robotic sensor-actuation loops.',
        pages: [
          {
            pageNumber: 1,
            heading: 'Computer Science & Programming Fundamentals',
            content:
              'Digital computers represent data in binary (bits 0/1; 8 bits = 1 byte). Core data structures include arrays (O(1) random index), linked lists (O(1) head insert), hash tables (O(1) average lookup), stacks (LIFO), queues (FIFO), binary trees, and graphs. Algorithm complexity is measured with Big-O notation (e.g., binary search O(log n), merge sort O(n log n)). Structured programming organizes logic via sequence, selection (if/else), iteration (loops), and modular functions with clear input/output contracts.',
          },
          {
            pageNumber: 2,
            heading: 'Artificial Intelligence & Machine Learning',
            content:
              'Machine Learning learns patterns from data rather than hard-coded rules. Main paradigms: (1) Supervised Learning (labeled inputs -> outputs, e.g., linear/logistic regression, decision trees, neural networks); (2) Unsupervised Learning (clustering like k-means, dimensionality reduction like PCA); (3) Reinforcement Learning (agents optimizing cumulative reward via environment feedback). Modern Large Language Models (LLMs) use the Transformer self-attention architecture to predict tokens conditioned on context. Retrieval-Augmented Generation (RAG) grounds LLM explanations in verified external/offline documents like this Knowledge Vault, reducing hallucinations and enabling verifiable page citations.',
          },
          {
            pageNumber: 3,
            heading: 'Robotics, Sensors & Control Loops',
            content:
              'A robotic system integrates Sensing (ultrasonic distance, LiDAR, IMU gyroscopes/accelerometers, encoders, cameras), Computation (state estimation, path planning, PID control: u(t) = Kp*e + Ki*integral(e) + Kd*de/dt), and Actuation (DC motors, servo motors, stepper motors, H-bridge drivers). Embedded microcontrollers handle real-time PWM control while companion computers handle vision and high-level planning.',
          },
          {
            pageNumber: 4,
            heading: 'Electronics, Networking & Cybersecurity',
            content:
              'Electronics: Passive components (resistors, capacitors, inductors) and active semiconductors (diodes, LEDs, BJTs, MOSFETs, op-amps). Kirchhoffs Current Law (sum of currents at node = 0) and Voltage Law (sum of voltages in closed loop = 0). Networking: OSI 7-layer vs TCP/IP 4-layer model; IP addresses route packets across subnets; DNS resolves domain names; TLS encrypts data in transit; HTTP/REST APIs structure web requests. Cybersecurity: Core CIA triad (Confidentiality, Integrity, Availability), least-privilege permissions, input validation against injection/XSS, cryptographic hashing (SHA-256) for file integrity, and multi-factor authentication.',
          },
        ],
      },
    ],
  },
  {
    id: 'pkg_humanities_geo_lang_pack',
    title: 'Uganda Humanities, Geography & English Study Pack',
    departmentId: 'geography',
    subject: 'Geography, History, Entrepreneurship & English',
    curriculumLevel: 'Senior 1 – Senior 4',
    authorityType: 'supplementary_oer',
    license: 'CC BY 4.0 · Supplementary OER',
    attribution: 'JARVIS East Africa & Humanities Study Pack',
    description:
      'East African physical geography & map skills, Uganda history & civic governance, entrepreneurship budgeting, and English functional writing.',
    estimatedSizeBytes: 29000,
    pageCount: 3,
    documents: [
      {
        id: 'doc_geo_hist_eng_ent',
        title: 'East African Geography, History, Entrepreneurship & English Guide',
        subject: 'Geography, History & English',
        curriculumLevel: 'S1–S4',
        authorityType: 'supplementary_oer',
        license: 'CC BY 4.0',
        attribution: 'JARVIS Humanities Reference (Supplementary)',
        summary:
          'Rift Valley formation, East African climate, Ugandan constitutional history, business cash-flow, and formal writing structure.',
        pages: [
          {
            pageNumber: 1,
            heading: 'Geography of Uganda & Map Reading',
            content:
              'Uganda straddles the Equator between roughly 1 degree South and 4 degrees North, bordered by Kenya, South Sudan, DRC, Rwanda, and Tanzania. Major relief features belong to the East African Rift System: Western Rift (Lake Albert, Lake Edward, Lake George, Rwenzori horst block mountains) and Eastern volcanic highlands (Mount Elgon, Moroto). Lake Victoria occupies a downwarped crustal basin feeding the Victoria Nile. Map reading uses 4-figure and 6-figure grid references (eastings before northings), representative fraction/linear scales, and contour intervals to interpret slopes, valleys, and spurs.',
          },
          {
            pageNumber: 2,
            heading: 'History, Political Education & Entrepreneurship',
            content:
              'History & Political Education focuses on pre-colonial political organization (centralized kingdoms with hereditary monarchs vs decentralized clan-based councils), trade routes, resistance and collaboration during colonial rule, Uganda independence (9 October 1962), constitutional evolution (1962, 1967, 1995 Constitution), separation of powers (Executive, Legislature, Judiciary), and EAC cooperation. Entrepreneurship emphasizes identifying community needs, SWOT analysis, keeping cashbooks (receipts vs payments), calculating break-even point = Fixed Costs / (Selling Price per Unit - Variable Cost per Unit), and ethical customer retention.',
          },
          {
            pageNumber: 3,
            heading: 'English Language — Summary & Functional Writing',
            content:
              'Summary writing requires extracting main points in the writers own clear prose within the word limit without copying examples or commentary. Formal letters require senders address, date, recipients title/address, formal salutation, subject heading, concise body paragraphs, and Yours faithfully/sincerely. Reports and minutes record objective facts using clear headings (Introduction, Findings, Recommendations) and action items.',
          },
        ],
      },
    ],
  },
  {
    id: 'pkg_future_expansion_dictionaries',
    title: 'Dictionaries, Encyclopaedias & Additional Languages (Expansion Slot)',
    departmentId: 'general_knowledge',
    subject: 'Dictionaries & Multilingual References',
    authorityType: 'reference',
    license: 'Open Expansion Manifest',
    attribution: 'JARVIS Future Expansion Architecture',
    description:
      'Reserved package slot for offline English/Luganda/Swahili dictionaries, encyclopaedia snapshots, and advanced engineering handbooks (~150–400 MB packs in APK/OPFS).',
    estimatedSizeBytes: 0,
    pageCount: 0,
    isFutureSlot: true,
    documents: [],
  },
];
