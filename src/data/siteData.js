export const navLinks = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'research', label: 'Research' },
  { id: 'experience', label: 'Experience' },
  { id: 'portfolio', label: 'Projects' },
  { id: 'contact', label: 'Contact' },
]

export const heroData = {
  greeting: 'Hello, I am',
  firstName: 'Sushan',
  lastName: 'Adhikari',
  // Set available:false to hide the hero status pill, or edit the label.
  availability: {
    available: false,
    label: 'Open to new opportunities',
  },
  typewriterTexts: [
    'AI/ML Researcher',
    'Teaching Assistant, KU',
    'Co-founder, Nurvexa Labs',
    'NLP, RAG and evaluation',
  ],
  description:
    "I work on low-resource NLP, retrieval-augmented generation, and how to tell when a language model's answer can be trusted. I am first author of an ACM ICAIL 2026 paper on Nepali-English legal translation, a teaching assistant at Kathmandu University, and co-founder of Nurvexa Labs, an AI medical-education platform with more than 1,800 registered signups.",
  stats: [
    { value: '4', label: 'Peer-reviewed papers' },
    { value: '300K+', label: 'Users of the pension platform I worked on' },
    { value: '1,800+', label: 'Nurvexa signups' },
  ],
  actions: [
    {
      label: 'CV (PDF)',
      href: '/Sushan_Adhikari_CV.pdf',
      iconClass: 'fas fa-file-lines',
      primary: true,
      external: true,
    },
    {
      label: 'Get In Touch',
      href: '#contact',
      iconClass: 'fas fa-arrow-right',
      primary: false,
      external: false,
    },
  ],
  helperDownload: {
    label: 'Download CV (PDF)',
    href: '/Sushan_Adhikari_CV.pdf',
    iconClass: 'fas fa-download',
    download: true,
  },
  socials: [
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/sushan-adhikari',
      iconClass: 'fab fa-linkedin-in',
    },
    { label: 'GitHub', href: 'https://github.com/sushan-adhikari', iconClass: 'fab fa-github' },
    {
      label: 'Google Scholar',
      href: 'https://scholar.google.com/citations?user=k3_mHJUAAAAJ',
      iconClass: 'fas fa-graduation-cap',
    },
    {
      label: 'Medium',
      href: 'https://medium.com/@sushan.adhikari2060',
      iconClass: 'fab fa-medium',
    },
    { label: 'Twitter', href: 'https://x.com/Sushan_ad2060', iconClass: 'fab fa-twitter' },
  ],
}

export const aboutData = {
  title: 'About',
  paragraphs: [
    'I started working on Nepali-English legal translation because the corpus I needed did not exist. With my supervisors and bilingual reviewers at Kathmandu University, I built one of 5,024 verified sentence pairs. When we trained one model on both directions together, translation into English improved and translation into Nepali got worse. That result became my first-authored paper at ACM ICAIL 2026.',
    'Evaluation has been the hard part of most of my work. At Nurvexa Labs, early answers from our retrieval system could be wrong while sounding sure. I am interested in when a language model has enough evidence to answer, and what it should do when it does not.',
    'I hold a B.E. in Computer Engineering from Kathmandu University, with an exchange semester at IIT Palakkad.',
  ],
  interests: [
    'Low-resource and multilingual NLP',
    'Retrieval-augmented generation',
    'Evaluation and interpretability of language models',
    'AI for health and education',
  ],
  news: [
    { date: 'Dec 2026', text: 'Started as a teaching assistant in Computer Science and Engineering at Kathmandu University.' },
    { date: 'Jul 2026', text: 'Awarded my B.E. in Computer Engineering, First Division with Distinction.' },
    {
      date: 'Jun 2026',
      text: 'Our paper on Nepali-English legal translation appeared at ACM ICAIL 2026 in Singapore.',
      href: '#research',
    },
  ],
  skillsTitle: 'Technical skills',
  skills: [
    {
      title: 'Programming and ML',
      tags: ['Python', 'C', 'C++', 'SQL', 'TypeScript', 'PyTorch', 'Hugging Face', 'scikit-learn', 'OpenCV', 'LoRA/QLoRA'],
    },
    {
      title: 'NLP and evaluation',
      tags: ['mBART-50', 'NLLB-200', 'BPE', 'Sentence-BERT', 'SciBERT', 'corpus alignment', 'evaluation pipelines'],
    },
    {
      title: 'Retrieval and AI systems',
      tags: ['RAG', 'pgvector/HNSW', 'PostgreSQL full-text search', 'ONNX', 'cross-encoder reranking', 'tool-using LLM systems'],
    },
    {
      title: 'Inference and infrastructure',
      tags: ['NVIDIA DeepStream', 'Triton Inference Server', 'TensorRT', 'Docker', 'Redis', 'AWS', 'Terraform', 'GitHub Actions'],
    },
    {
      title: 'Development',
      tags: ['PostgreSQL', 'FastAPI', 'Django REST', 'Next.js', 'React', 'Git', 'LaTeX'],
    },
  ],
}

export const projectData = {
  title: 'Projects',
  intro: 'Dates show when each project was first made. In December 2026 I repaired and tested the ones with a live demo.',
  items: [
    {
      title: 'LegalNLP corpus',
      date: '2025 - 2026',
      description: 'A 5,024-pair Nepali-English legal parallel corpus, released publicly with the translation training code.',
      tech: ['mBART-50', 'NLLB-200', 'PyTorch'],
      image: { src: '/img/projects/legal-corpus-640.webp', width: 640, height: 226, fit: 'contain' },
      alt: 'Histograms of English and Nepali sentence lengths in the legal corpus',
      links: [{ label: 'Code and corpus', href: 'https://github.com/Sushan-Adhikari/LegalNLP' }],
    },
    {
      title: 'Liveness detection',
      date: '2025',
      description:
        'Tells a real face from a photo of one with an ordinary camera, by measuring depth while the head turns. The page explains each step.',
      tech: ['Angular', 'Spring Boot', 'MediaPipe'],
      image: { src: '/img/projects/liveness-640.webp', width: 640, height: 400 },
      alt: 'A low-poly face with its mouth open and measured points, beside pictures of the steps before',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/liveness-detection/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/liveness-detection' },
      ],
    },
    {
      title: 'SIL compiler',
      date: '2025',
      description:
        'A compiler for a small language that writes MIPS code, from my semester at IIT Palakkad. Follow a program through tokens, parse tree, syntax tree, optimiser and registers, then run it.',
      tech: ['C', 'Flex', 'Bison', 'WebAssembly'],
      image: { src: '/img/projects/sil-compiler-640.webp', width: 640, height: 400 },
      alt: 'A small program on the left and the parse tree of one of its lines beside it',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/Compiler-for-Custom-Language/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/Compiler-for-Custom-Language' },
      ],
    },
    {
      title: 'Agni Netra: forest fire detection',
      date: '2024',
      description:
        'Looks for fire and smoke with a Raspberry Pi camera and sends a text message with the location. Made by a team of three. The page also shows how it does on photos from another collection.',
      tech: ['YOLOv8m', 'Raspberry Pi', 'ESP32'],
      image: { src: '/img/projects/agni-netra-640.webp', width: 640, height: 400 },
      alt: 'A photo of a wildfire with a box around the smoke, and the message that would be sent',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/Agni-Netra/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/Agni-Netra' },
      ],
    },
    {
      title: 'ClaimGuard: insurance fraud',
      date: '2024',
      description:
        'Ranks healthcare providers by how much their claims look like fraud. It also shows how a common mistake in splitting the data makes a model look almost perfect.',
      tech: ['Python', 'scikit-learn'],
      image: { src: '/img/projects/claimguard-640.webp', width: 640, height: 400 },
      alt: 'A grid of healthcare providers with the ones worth checking first marked in red',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/claimguard/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/claimguard' },
      ],
    },
    {
      title: 'ManimCalc-1493',
      date: '2026',
      description: '1,493 execution-validated scripts for calculus animations, across 20 function categories.',
      tech: ['Python', 'Manim', 'QLoRA'],
      image: { src: '/img/projects/manimcalc-640.webp', width: 640, height: 360, fit: 'dark' },
      alt: 'Animation frame showing the graph of minus tanh x with its tangent line and derivative steps',
      links: [{ label: 'Code', href: 'https://github.com/Sushan-Adhikari/Manim_Visualize' }],
    },
    {
      title: 'Cosmira',
      date: '2024',
      description:
        "Explore the solar system in 3D, with planet pages, a quiz and real positions from NASA orbits. NASA Space Apps Nepal People's Choice Award.",
      tech: ['Astro', 'JavaScript'],
      image: { src: '/img/projects/cosmira-640.webp', width: 640, height: 400 },
      alt: 'The planets on their orbits around the Sun, with the speed of Earth',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/Cosmira/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/Cosmira' },
        {
          label: 'Certificate',
          href: 'https://drive.google.com/file/d/1_26SMajCbQyXCyQlm-jzeug-TPOgCOm2/view?usp=sharing',
        },
      ],
    },
    {
      title: 'MastiskaTrack',
      date: '2023',
      description:
        'A private self-check for signs of depression (PHQ-9), with a sheet for the doctor and helplines in Nepal. The team version from 2023 won the AI Crusade Health Track.',
      tech: ['JavaScript', 'PHQ-9'],
      image: { src: '/img/projects/mastiskatrack-640.webp', width: 640, height: 400 },
      alt: 'One question with four answers, each with fourteen suns that show how many days it means',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/MastiskaTrack/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/MastiskaTrack' },
      ],
    },
    {
      title: 'YourInternetCompanion',
      date: '2023 - 2025',
      description: 'Pick a few hobbies, see who you match with, and talk to them. With circles, events and chat. The live demo keeps everything in your browser.',
      tech: ['React', 'TypeScript', 'Recommendation'],
      image: { src: '/img/projects/internet-companion-640.webp', width: 640, height: 400 },
      alt: 'A honeycomb of hobbies beside three people who match the chosen ones',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/yourinternetcompanion_frontend/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/yourinternetcompanion_frontend' },
        { label: 'Server code', href: 'https://github.com/Sushan-Adhikari/yourinternetcompanion_backend' },
      ],
    },
    {
      title: 'CrowdChain',
      date: '2023',
      description:
        'Crowdfunding where a contract holds the money, and everyone gets it back if the goal is missed. The demo runs a real Ethereum virtual machine in the browser, with play money.',
      tech: ['Solidity', 'EVM', 'JavaScript'],
      image: { src: '/img/projects/crowdchain-640.webp', width: 640, height: 400 },
      alt: 'A dark dashboard with a sidebar, a search bar and campaigns with pictures',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/CrowdFunding-Blockchain/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/CrowdFunding-Blockchain' },
      ],
    },
    {
      title: 'Meeting Suite',
      date: '2025',
      description: 'Meeting notes that pick out actions, owners, dates and decisions as you type.',
      tech: ['JavaScript'],
      image: { src: '/img/projects/meeting-suite-640.webp', width: 640, height: 400 },
      alt: 'Notes in the middle, with the actions and decisions found in them on the right',
      links: [
        { label: 'Live demo', href: 'https://meeting-suite-three.vercel.app' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/Meeting-Suite' },
      ],
    },
    {
      title: 'SightRead',
      date: '2026',
      description: 'Practise reading piano notes, on screen or with a MIDI keyboard.',
      tech: ['TypeScript', 'Web MIDI'],
      image: { src: '/img/projects/sightread-640.webp', width: 640, height: 400 },
      alt: 'A short exercise on the staff above a piano keyboard',
      links: [{ label: 'Live demo', href: 'https://sightread-nine.vercel.app' }],
    },
    {
      title: 'Cause or coincidence?',
      date: '2026',
      description: 'A game about causal discovery: dials move together, and you turn and hold them to find the hidden wires. A Bayesian view shows how sure you can be of each one.',
      tech: ['JavaScript', 'Causal inference', 'Bayesian learning'],
      image: { src: '/img/projects/cause-or-coincidence-640.webp', width: 640, height: 400 },
      alt: 'A panel with three dials and wires from one dial to the other two',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/cause-or-coincidence/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/cause-or-coincidence' },
      ],
    },
    {
      title: 'Fourier',
      date: '2026',
      description: 'A drawing, a sound and a picture are each a recipe of waves. Change the recipe, and rub the stripes out of a picture.',
      tech: ['JavaScript', 'Web Audio'],
      image: { src: '/img/projects/fourier-640.webp', width: 640, height: 400 },
      alt: 'Turning circles draw a line of mountains, with one bar for each circle',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/fourier/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/fourier' },
      ],
    },
    {
      title: 'Water ripples',
      date: '2025',
      description: 'Touch the water: waves with walls, wave makers and refraction. A computer graphics project.',
      tech: ['WebGL', 'Python'],
      image: { src: '/img/projects/water-ripples-640.webp', width: 640, height: 400 },
      alt: 'Straight waves meet a wall with two gaps and spread out as rings on the other side',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/water-ripples/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/water-ripples' },
      ],
    },
    {
      title: 'Semester labs',
      date: '2024',
      description: 'CPU scheduling as a bank queue, and four ways to place programs in memory. Operating systems coursework, rebuilt for the browser.',
      tech: ['JavaScript', 'Python'],
      image: { src: '/img/projects/semester-labs-640.webp', width: 640, height: 400 },
      alt: 'Customers of a bank served in three different orders',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/semester-labs/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/semester-labs' },
      ],
    },
    {
      title: 'Vaccine registration',
      date: '2023',
      description: 'Book doses at a clinic and keep track of stock. A C++ program for the terminal that also runs in the browser.',
      tech: ['C++17', 'WebAssembly'],
      image: { src: '/img/projects/vaccine-640.webp', width: 640, height: 400 },
      alt: 'A vaccination card beside the page for booking the first dose',
      links: [
        { label: 'Live demo', href: 'https://sushan-adhikari.github.io/Vaccine_Registration_System/' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/Vaccine_Registration_System' },
      ],
    },
    {
      title: 'Dr. Fish: fish disease and algae bloom detection',
      date: '2023 - 2025',
      description: 'Computer vision and IoT parts for aquaculture monitoring. Hult Prize OnCampus winner.',
      tech: ['Computer vision', 'IoT'],
      image: { src: '/img/projects/dr-fish-640.webp', width: 640, height: 640 },
      alt: 'Illustration of a hand holding a globe filled with fish and marine life',
      links: [],
    },
  ],
  more: [
    {
      title: 'National pension platform, Nepal',
      date: '2025',
      description:
        'Designed the UI/UX and 50+ database schemas, and contributed liveness detection with Amazon Rekognition.',
      tech: ['Spring Boot', 'PostgreSQL', 'Amazon Rekognition'],
      links: [
        { label: 'Official system', href: 'https://ipmsv2.fcgo.gov.np/#/login' },
        {
          label: 'GadgetByte coverage',
          href: 'https://www.gadgetbytenepal.com/nepal-e-pension-verification-system/',
        },
        {
          label: 'TechPana coverage',
          href: 'https://techpana.com/2026/156133/government-launches-e-pension-system-allowing-retirees-to-renew-pensions-digitally',
        },
      ],
    },
    {
      title: 'Statistics and probability for ML',
      description: 'Public notes with NumPy implementations.',
      tech: ['Python', 'NumPy'],
      links: [{ label: 'Code', href: 'https://github.com/Sushan-Adhikari/statistics-probability-ml' }],
    },
    {
      title: 'CareerQuest',
      date: '2025',
      description: 'Suggests jobs from what is in a CV, with pages for job seekers, companies and an administrator.',
      tech: ['Flask', 'scikit-learn'],
      links: [{ label: 'Code', href: 'https://github.com/Sushan-Adhikari/JobRecommendation' }],
    },
  ],
}

// Each paper may carry one `figure`: `src` is the path without its "-<width>.webp"
// suffix, `widths` are the sizes in public/img/research, and `href` is the paper.
export const researchData = {
  title: 'Research',
  intro: 'Four peer-reviewed papers, and three preprints or manuscripts.',
  scholarLink: 'https://scholar.google.com/citations?user=k3_mHJUAAAAJ',
  groups: [
    { id: 'peer-reviewed', title: 'Peer-reviewed' },
    { id: 'preprint', title: 'Preprints and ongoing work' },
  ],
  papers: [
    {
      group: 'peer-reviewed',
      title: 'Directional Asymmetry in Low-Resource Legal Machine Translation: A Nepali-English Case Study',
      authors: ['Sushan Adhikari', 'S. Sharma', 'B. K. Bal', 'D. Lamichhane', 'R. Chulyadyo'],
      authorNote: 'First and corresponding author',
      venue: 'ACM ICAIL 2026, demonstration paper',
      date: 'Jun 2026',
      note: 'DOI processing',
      descriptionLines: [
        'Built and released a corpus of 5,024 verified Nepali-English legal sentence pairs, and compared six training setups across mBART-50 and NLLB-200. Training mBART-50 on both directions together raised Nepali-to-English BLEU by 4.92 points and lowered English-to-Nepali by 6.34, while NLLB-200 did not show that drop.',
      ],
      tags: ['Legal NLP', 'Machine translation', 'Low-resource NLP'],
      figure: {
        src: '/img/research/legal-bleu',
        widths: [480, 960],
        width: 960,
        height: 407,
        alt: 'Bar chart of BLEU scores. For mBART-50, training on both directions raises Nepali to English from 49.05 to 53.97 and lowers English to Nepali from 36.60 to 30.26. For NLLB-200, both directions rise.',
        caption: 'Training on both directions helped Nepali to English but hurt English to Nepali for mBART-50.',
        href: 'http://camps.aptaracorp.com//ACM_PMS/PMS/ACM/ICAIL2026/74/10935027-8d1f-11f1-949e-16ffef0ebbf1/OUT/icail2026-74.html',
      },
      links: [
        { label: 'Manuscript', href: 'http://camps.aptaracorp.com//ACM_PMS/PMS/ACM/ICAIL2026/74/10935027-8d1f-11f1-949e-16ffef0ebbf1/OUT/icail2026-74.html' },
        { label: 'Code and corpus', href: 'https://github.com/Sushan-Adhikari/LegalNLP' },
        {
          label: 'Poster',
          href: 'https://drive.google.com/file/d/1Khaj4Ls5tq9IS_ytoXCU6vVa9b5QLJya/view?usp=sharing',
        },
        {
          label: 'Acceptance email',
          href: 'https://drive.google.com/file/d/1DfY9lvDPHF1mADP0wmQ4X4L4BdBLcqU6/view?usp=sharing',
        },
      ],
      bibtex: `@inproceedings{adhikari2026directional,
  title     = {Directional Asymmetry in Low-Resource Legal Machine Translation: A Nepali-English Case Study},
  author    = {Adhikari, Sushan and Sharma, S. and Bal, B. K. and Lamichhane, D. and Chulyadyo, R.},
  booktitle = {21st International Conference on Artificial Intelligence and Law (ICAIL 2026)},
  address   = {Singapore},
  year      = {2026},
  doi       = {10.1145/3836937.3837011}
}`,
    },
    {
      group: 'peer-reviewed',
      title: 'Physics-Informed Data Augmentation for Sediment Concentration Prediction in Data-Scarce Himalayan Rivers',
      authors: ['U. Adhikari', 'M. R. Kafle', 'Sushan Adhikari'],
      venue: 'InJET-InDev, vol. 2, no. 2, pp. 113-123',
      date: '2026',
      descriptionLines: [
        'Tested ten classical and physics-informed data-augmentation methods on 51 years of Budhigandaki River records. The physics-informed ensemble cut RMSE by 24.3% and MAE by 47.6% against the classical ensemble. I did the machine learning and data-processing experiments.',
      ],
      tags: ['Physics-informed ML', 'Hydrology', 'Data augmentation'],
      figure: {
        src: '/img/research/sediment-basin',
        widths: [360, 650],
        width: 650,
        height: 764,
        alt: 'Elevation map of the Budhigandaki river basin showing the river network, a hydrological station and the dam site, with an inset locating the basin in Nepal.',
        caption: 'Budhigandaki basin, Nepal. From Adhikari et al. 2026,',
        license: { label: 'CC BY 4.0', href: 'https://creativecommons.org/licenses/by/4.0/' },
        href: 'https://doi.org/10.3126/injet-indev.v2i2.95706',
      },
      links: [
        { label: 'Journal article', href: 'https://doi.org/10.3126/injet-indev.v2i2.95706' },
        {
          label: 'LEC certificate',
          href: 'https://drive.google.com/file/d/1UiP0nTMavLSghqCXFoLWrUUs_bGGbXAy/view?usp=sharing',
        },
      ],
      bibtex: `@article{adhikari2026physics,
  title   = {Physics-Informed Data Augmentation for Sediment Concentration Prediction in Data-Scarce Himalayan Rivers},
  author  = {Adhikari, U. and Kafle, M. R. and Adhikari, Sushan},
  journal = {International Journal on Engineering Technology and Infrastructure Development (InJET-InDev)},
  volume  = {2},
  number  = {2},
  pages   = {113--123},
  year    = {2026},
  doi     = {10.3126/injet-indev.v2i2.95706}
}`,
    },
    {
      group: 'peer-reviewed',
      title: 'Enhancing Ethical Reasoning in Tiny Language Models via Fine-Tuning and Multi-Agent Consensus',
      authors: ['Sushan Adhikari', 'S. Sharma', 'D. Lamichhane', 'S. Sigdel'],
      authorNote: 'First author',
      venue: 'National Conference on Computer Innovations (NCCI)',
      date: '2025',
      descriptionLines: [
        'Built a synthetic dataset of 1,000 ethical dilemmas, fine-tuned three TinyLlama-1.1B models (utilitarian, deontological, virtue ethics) with LoRA, combined them with confidence-weighted consensus, and ran a human evaluation with 55 participants.',
      ],
      tags: ['Tiny language models', 'LoRA', 'Multi-agent systems'],
      figure: {
        src: '/img/research/ethics-agents',
        widths: [480, 960],
        width: 960,
        height: 593,
        alt: 'Flow diagram: an ethical dilemma goes to a deontology agent, a virtue ethics agent and a utilitarian agent, and their responses feed a confidence-weighted vote.',
        caption: 'Three ethical viewpoints, one weighted decision.',
        href: 'https://ncci.ku.edu.np/uploads/archive/1770520274687-Enhancing_Ethical_Reasoning_in_Tiny_Language_Models_via_Fine_Tuning_and_Multi_Agent_Consensus-Sushan-Adhikari.pdf',
      },
      links: [
        { label: 'Paper', href: 'https://ncci.ku.edu.np/uploads/archive/1770520274687-Enhancing_Ethical_Reasoning_in_Tiny_Language_Models_via_Fine_Tuning_and_Multi_Agent_Consensus-Sushan-Adhikari.pdf' },
        { label: 'Code', href: 'https://github.com/sunidhisharma03/EthicsAIReasoning' },
        {
          label: 'NCCI certificate',
          href: 'https://drive.google.com/file/d/15rueRfzrtcLR-kugzBNPw_zBPYjVqSMd/view?usp=sharing',
        },
      ],
      bibtex: `@inproceedings{adhikari2025ethical,
  title     = {Enhancing Ethical Reasoning in Tiny Language Models via Fine-Tuning and Multi-Agent Consensus},
  author    = {Adhikari, Sushan and Sharma, S. and Lamichhane, D. and Sigdel, S.},
  booktitle = {National Conference on Computer Innovations (NCCI)},
  year      = {2025}
}`,
    },
    {
      group: 'peer-reviewed',
      title:
        'Detecting Image Forgeries and Deepfakes: A Comparative Study of CNN and Transformer Models with a Custom-Curated Dataset',
      authors: ['P. Kafle', 'Sushan Adhikari', 'A. M. Shakya', 'N. Ghimire', 'G. Sharma'],
      authorNote: 'Corresponding author',
      venue: 'National Conference on Computer Innovations (NCCI)',
      date: '2025',
      descriptionLines: [
        'Compared InceptionV3 and ViT-Base on more than 140,000 images covering real photos, classical manipulation and GAN-generated faces. InceptionV3 reached 94.0% test accuracy, against 88.49% for ViT-Base.',
      ],
      tags: ['Computer vision', 'Deepfake detection', 'Benchmarking'],
      figure: {
        src: '/img/research/deepfake-confusion',
        widths: [480, 960],
        width: 960,
        height: 678,
        alt: 'Confusion matrix for InceptionV3: 11,492 real images classed as real, 529 real as fake, 951 fake as real, and 11,204 fake as fake.',
        caption: 'InceptionV3 on the test images.',
        href: 'https://ncci.ku.edu.np/uploads/archive/1770520805596-Detecting_Image_Forgeries_and_Deepfakes__A_Comparative_Study_of_CNN_and_Transformer_Models_with_a_Custom_Curated_Dataset-Sushan-Adhikari.pdf',
      },
      links: [{ label: 'Paper', href: 'https://ncci.ku.edu.np/uploads/archive/1770520805596-Detecting_Image_Forgeries_and_Deepfakes__A_Comparative_Study_of_CNN_and_Transformer_Models_with_a_Custom_Curated_Dataset-Sushan-Adhikari.pdf' }],
      bibtex: `@inproceedings{kafle2025detecting,
  title     = {Detecting Image Forgeries and Deepfakes: A Comparative Study of CNN and Transformer Models with a Custom-Curated Dataset},
  author    = {Kafle, P. and Adhikari, Sushan and Shakya, A. M. and Ghimire, N. and Sharma, G.},
  booktitle = {National Conference on Computer Innovations (NCCI)},
  year      = {2025}
}`,
    },
    {
      // Hold: keep to this summary and this neutral diagram, with no GitHub link and
      // no version 2 title, results or figures, until Sushan confirms that grading
      // has finished.
      group: 'preprint',
      title:
        'AlgoRAG: Retrieval-Augmented Generation for Theoretical Computer Science Education - A Comprehensive Evaluation Framework for Algorithm Analysis and Complexity Theory',
      authors: ['Sushan Adhikari'],
      venue: 'arXiv:2609.14572',
      date: 'Sep 2026',
      note: 'Version 2 on arXiv from 29 Dec 2026',
      descriptionLines: [
        "A retrieval and evaluation pipeline for theoretical computer science questions. Version 2, a controlled study of whether retrieval improves a model's answers, replaces the evaluation in version 1.",
      ],
      tags: ['Retrieval-augmented generation', 'Evaluation', 'CS education'],
      figure: {
        src: '/img/research/algorag-setup',
        widths: [480, 960],
        width: 960,
        height: 600,
        alt: 'Diagram: one question goes to a model on its own and to a model with retrieval, and their answers are compared.',
        caption: 'The question behind version 2: does retrieval improve the answers?',
        href: 'https://arxiv.org/abs/2609.14572',
      },
      links: [{ label: 'arXiv', href: 'https://arxiv.org/abs/2609.14572' }],
    },
    {
      group: 'preprint',
      title: 'How Much Data Is Enough? Validation Gaps in Manim-Based Mathematical Animation Code Generation',
      authors: ['Sushan Adhikari'],
      venue: 'Independent preprint',
      date: '2026',
      descriptionLines: [
        'Built a set of calculus animation scripts checked by actually running them, and studied why lower training loss and valid syntax do not guarantee code that runs. The linked manuscript, under its earlier title "Dataset Requirements and Validation Gaps in Automated Mathematical Animation Generation", uses 537 scripts; the dataset has since grown to 1,493 scripts in 20 categories.',
      ],
      tags: ['Code generation', 'LLM evaluation', 'Datasets'],
      figure: {
        src: '/img/research/manim-derivative',
        widths: [480, 960],
        width: 960,
        height: 540,
        fit: 'dark',
        alt: 'Animation frame plotting a bell-shaped function with its tangent line at x = 2, beside the worked steps of its derivative.',
        caption: 'Rendered from a script in the dataset.',
        href: 'https://drive.google.com/file/d/1erNUVMQRdWirFeMsn4BSBz1HChWC7hR0/view?usp=sharing',
      },
      links: [
        { label: 'Preprint', href: 'https://drive.google.com/file/d/1erNUVMQRdWirFeMsn4BSBz1HChWC7hR0/view?usp=sharing' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/Manim_Visualize' },
      ],
    },
    {
      group: 'preprint',
      title: 'A Comparative Study of Explainability Methods for Hybrid CNN-Transformer Document Layout Analysis',
      authors: ['Sushan Adhikari'],
      venue: 'Ongoing manuscript',
      date: '2026',
      descriptionLines: [
        'Trained a ResNet-50 and Transformer hybrid on 20,000 PubLayNet samples and compared Grad-CAM, attention rollout and LIME on 50 documents.',
      ],
      tags: ['Explainable AI', 'Document AI', 'Interpretability'],
      figure: {
        src: '/img/research/xai-lime',
        widths: [480, 960],
        width: 960,
        height: 331,
        alt: 'Three views of one document page: the original, the page split into 72 segments, and the segments LIME marks as evidence for text.',
        caption: 'What the model used on one document page, according to LIME.',
        href: 'https://drive.google.com/file/d/1Y5WzoYZoxCWUdjOAoz13yVAoHMdkBSP0/view?usp=sharing',
      },
      links: [
        { label: 'Draft', href: 'https://drive.google.com/file/d/1Y5WzoYZoxCWUdjOAoz13yVAoHMdkBSP0/view?usp=sharing' },
        { label: 'Code', href: 'https://github.com/Sushan-Adhikari/XAI_DLA' },
      ],
    },
  ],
}

export const startupData = {
  title: 'Startup',
  items: [
    {
      name: 'Nurvexa',
      tagline: 'AI medical-education platform',
      role: 'Co-founder and Technical Lead',
      description:
        'Started with nursing licensing-exam preparation in Nepal. Students get adaptive quizzes, practice exams, scenario questions, explanations grounded in sources, and an interactive anatomy atlas.',
      details: [
        'Hybrid retrieval with pgvector HNSW and PostgreSQL full-text search, ONNX cross-encoder reranking, three-layer caching and per-user isolation.',
        'A 12-tool LLM router with 99.5% routing accuracy (209 of 210 evaluation cases), fallback across providers and prompt-injection defenses.',
      ],
      metrics: [
        { value: '1,800+', label: 'Registered signups' },
        { value: '18,500+', label: 'Practice questions' },
        { value: '2025', label: 'Founded' },
      ],
      link: 'https://nurvexalabs.com',
    },
  ],
}

// `type` separates jobs from degrees, both on the page and in the CV assistant.
export const experienceData = {
  title: 'Experience',
  timeline: [
    {
      type: 'work',
      date: 'Dec 2026 - Present',
      role: 'Teaching Assistant',
      org: 'Department of Computer Science and Engineering, Kathmandu University',
      summary:
        'Assist with undergraduate programming courses in C, C++ and Python: lab work, debugging help, assignments, grading and supporting course instructors.',
    },
    {
      type: 'work',
      date: 'Jul 2025 - Present',
      role: 'Co-founder and Technical Lead',
      org: 'Nurvexa Labs',
      orgLink: 'https://nurvexalabs.com',
      summary:
        'AI medical-education platform that started with nursing licensing-exam preparation in Nepal, with more than 1,800 registered signups (December 2026). Built hybrid retrieval with cross-encoder reranking, and a 12-tool LLM router with 99.5% routing accuracy (209 of 210 evaluation cases).',
    },
    {
      type: 'work',
      date: 'Jun 2026 - Oct 2026',
      role: 'Founding Engineer and System Architect',
      org: 'Ednep Abhiyan',
      orgLink: 'https://ednepabhiyan.com',
      summary:
        'Designed and built an education platform with Django REST, PostgreSQL, Redis and Next.js, with separate student, teacher, staff and administrator workflows. It had 450+ users at launch and has more than 1,000 now (December 2026). Built secure video delivery, payment integrations, database integrity controls, automated processing and performance tests.',
    },
    {
      type: 'work',
      date: 'Jun 2026 - Aug 2026',
      role: 'Consultant and Web Developer',
      org: 'The Everest Holiday',
      summary: "Consulted on and developed the company's website.",
    },
    {
      type: 'work',
      date: 'Jan 2026 - Apr 2026',
      role: 'Junior MLOps Developer',
      org: 'KyraWorks',
      summary:
        'Moved up from Computer Vision Intern. Combined distributed services into one governed monorepo for a team of 10+, added security scanning to CI/CD, and set up container and cloud infrastructure with Docker and Terraform, including 3+ AWS EC2 instances.',
      links: [
        {
          label: 'Certificate',
          href: 'https://drive.google.com/file/d/1A-pLjKd0AHTz5Sgy_PZrN3HgzKiDbndo/view?usp=sharing',
        },
      ],
    },
    {
      type: 'work',
      date: 'Oct 2025 - Jan 2026',
      role: 'Computer Vision Intern',
      org: 'KyraWorks',
      summary:
        'Built low-latency, multi-camera video inference pipelines with NVIDIA DeepStream and Triton Inference Server, and diagnosed a production media-processing bottleneck.',
      links: [
        {
          label: 'Certificate',
          href: 'https://drive.google.com/file/d/1YqyI-eCXOgj6hBRbKYM6eQg9qQIcY4b2/view?usp=sharing',
        },
      ],
    },
    {
      type: 'work',
      date: 'Jun 2025 - Oct 2025',
      role: 'Full-Stack Development Intern',
      org: 'National Pension Management System, Nepal',
      summary:
        'Contributed liveness detection and backend services to a national platform serving 300K+ users, using Amazon Rekognition, Spring Boot and PostgreSQL. Designed the UI/UX and 50+ database schemas.',
      links: [
        {
          label: 'Certificate',
          href: 'https://drive.google.com/file/d/1RWUujbH-p6eKUHhzRxmBQR73cBjpywHx/view?usp=sharing',
        },
        { label: 'Official system', href: 'https://ipmsv2.fcgo.gov.np/#/login' },
      ],
    },
    {
      type: 'work',
      date: 'Jan 2024 - Jan 2025',
      role: 'Health Informatics Community Coordinator',
      org: 'Kathmandu University Computer Club',
      summary:
        'Supported localization of the Bahmni and DHIS2 health information platforms, and worked on requirements for insurance-fraud detection in Nepal.',
    },
    {
      type: 'education',
      date: 'Dec 2021 - May 2026',
      role: 'B.E. in Computer Engineering',
      org: 'Kathmandu University, School of Engineering',
      summary:
        'First Division with Distinction. Degree awarded July 2026. Coursework included Data Structures and Algorithms, Algorithms and Complexity, Operating Systems, Computer Vision, and Probability and Statistics.',
    },
    {
      type: 'education',
      date: 'Jan 2025 - May 2025',
      role: 'Exchange Semester, Computer Science and Engineering',
      org: 'Indian Institute of Technology (IIT) Palakkad',
      summary:
        'One of five Kathmandu University students selected, with the semester tuition fee waived. Coursework in Introduction to AI, Linear Algebra, Compiler Design, and Graph Theory and Combinatorics.',
    },
  ],
}

export const certificationData = {
  title: 'Certifications',
  items: [
    {
      iconClass: 'fas fa-robot',
      title: 'Machine Learning Specialization',
      issuer: 'Andrew Ng, Stanford and Coursera',
      date: '2026',
      description:
        "Andrew Ng's Machine Learning Specialization: supervised and unsupervised learning, neural networks, and applied ML best practices.",
      links: [
        {
          label: 'Verify Certificate',
          href: 'https://www.coursera.org/account/accomplishments/verify/Y1R76JCCK2Q7',
          iconClass: 'fas fa-certificate',
        },
      ],
    },
    {
      iconClass: 'fas fa-diagram-project',
      title: 'Apache Airflow Certifications',
      issuer: 'Astronomer',
      date: '2024',
      description:
        'Two Astronomer certifications for Apache Airflow 2: DAG Authoring and Fundamentals.',
      links: [
        {
          label: 'DAG Authoring',
          href: 'https://www.credly.com/badges/a9983745-30bc-420f-8cd5-68d3444351d6/public_url',
          iconClass: 'fas fa-certificate',
        },
        {
          label: 'Fundamentals',
          href: 'https://www.credly.com/badges/855e4952-a79f-4dbb-a4a8-f8a969b2fd39/public_url',
          iconClass: 'fas fa-certificate',
        },
      ],
    },
    {
      iconClass: 'fas fa-chart-line',
      title: 'DataCamp Certifications',
      issuer: 'DataCamp',
      date: '2025',
      description:
        'Tracks in Supervised & Unsupervised Learning, AI Fundamentals, PySpark and SQL.',
      links: [
        {
          label: 'View Certificates',
          href: 'https://www.linkedin.com/in/sushan-adhikari/overlay/Certifications/1525981997/image-list/?profileId=ACoAADPDccEBMsWjTjMpSS-QYo1qudwj7M3aGOk',
          iconClass: 'fab fa-linkedin',
        },
      ],
    },
    {
      iconClass: 'fas fa-language',
      title: 'Embeddings for NLP',
      issuer: 'OpenHPI',
      date: '2025',
      description:
        'Embeddings-focused NLP course covering semantic representations and retrieval use cases.',
      links: [
        {
          label: 'View Certificate',
          href: 'https://www.linkedin.com/in/sushan-adhikari/overlay/Certifications/413303733/treasury/?profileId=ACoAADPDccEBMsWjTjMpSS-QYo1qudwj7M3aGOk',
          iconClass: 'fas fa-certificate',
        },
      ],
    },
  ],
}

export const achievementData = {
  title: 'Awards',
  items: [
    {
      date: '2025',
      title: 'IIT Palakkad exchange selection',
      event: 'Kathmandu University',
      description: 'One of five Kathmandu University students selected, with the tuition fee waived.',
    },
    {
      date: '2024',
      title: 'Hult Prize OnCampus Winner',
      event: 'Kathmandu University',
      description: 'Won with Dr. Fish and represented Kathmandu University at the regional summit in Bangkok.',
    },
    {
      date: '2024',
      title: "People's Choice Award",
      event: 'NASA Space Apps Challenge Nepal',
      description: 'For Cosmira, an interactive space-education web app.',
      links: [
        {
          label: 'Certificate',
          href: 'https://drive.google.com/file/d/1_26SMajCbQyXCyQlm-jzeug-TPOgCOm2/view?usp=sharing',
        },
      ],
    },
    { date: '2024', title: 'Best Presentation Award', event: 'AI MEET 2' },
    { date: '2024', title: 'Finalist, Rising Star Innovation Category', event: 'ICT Awards' },
    {
      date: '2023',
      title: 'Health Track Winner',
      event: 'AI Crusade',
      description: 'For MastiskaTrack, an AI-assisted mental health assessment tool.',
      links: [
        {
          label: 'Certificate',
          href: 'https://drive.google.com/file/d/1utprQIxIAIC94tSGqgdPxq79s6vPzw8U/view?usp=sharing',
        },
      ],
    },
    { date: '2022', title: 'First-Semester Merit Scholarship', event: 'Kathmandu University' },
    { date: '2019 - 2021', title: 'Mahatma Gandhi Scholarship', event: 'Embassy of India, Nepal' },
    { title: 'Integration Bee Semi-finalist', event: 'Kathmandu University' },
  ],
  featured: [
    { name: 'NASA Space Apps', image: '/img/nasa.jpeg' },
    { name: 'Hult Prize', image: '/img/hult.png' },
    { name: 'Kantipur Media', image: '/img/kantipur.jpeg' },
    { name: 'TechPana', image: '/img/techpana.png' },
    { name: 'Kathmandu University', image: '/img/kulogo.png' },
  ],
}

export const leadershipData = {
  title: 'Leadership and service',
  items: [
    {
      date: '2026',
      title: 'AI and Computational Simulation Team',
      event: 'National Green Hydrogen Think Tank',
    },
    {
      date: '2025 - Present',
      title: 'AI Data Volunteer',
      event: 'Mercuri.world',
      description:
        'Contributed to job taxonomy and ML-pipeline planning for a mental-health-related employment platform. The only Nepali member among 150+ volunteers.',
      links: [{ label: 'Team page', href: 'https://mercuri.world/our-team' }],
    },
    {
      date: '2024',
      title: 'Internal Relations and Operations Lead',
      event: 'KU HackFest',
      description: 'Handled communication and logistics for an event with more than 150 team applications.',
    },
    {
      date: '2022 - 2025',
      title: 'Leo Club (2023 - 2025) and Rotaract Club (2022)',
      event: 'Kathmandu University',
      description: 'Donation drives, health seminars and programs for orphaned and underprivileged children.',
    },
    {
      date: '2017 - Present',
      title: "Shiva Parbati Children's Club",
      description: 'Cleanliness campaigns, blood donation, awareness sessions and festival programs in my hometown.',
    },
  ],
}

export const testimonialData = {
  title: 'From my mentors',
  items: [
    {
      quote:
        'As a guide and mentor for the Dr.Fish project, I witnessed Sushan’s leadership and technical clarity. He represented KU and Nepal at the Hult Prize Global Summit in Bangkok with confidence and maturity.',
      author: 'Prof. Dr. Gajendra Sharma',
      role: 'Professor, Kathmandu University',
      avatarIconClass: 'fas fa-user-graduate',
    },
    {
      quote:
        'As his research supervisor, I was consistently impressed by his command of technical depth and his ability to apply theory into practical, original work.',
      author: 'Dr. Rajani Chulyadyo',
      role: 'Assistant Professor, Kathmandu University',
      avatarIconClass: 'fas fa-user-graduate',
    },
    {
      quote:
        'During Introduction to AI, Sushan showed outstanding conceptual understanding and a proactive, disciplined approach to building solutions.',
      author: 'Dr. CNK',
      role: 'Associate Professor, IIT Palakkad',
      avatarIconClass: 'fas fa-user-graduate',
    },
    {
      quote:
        'His contribution to the national pension platform was practical and production-minded. The liveness detection integration reflected strong engineering judgment.',
      author: 'Gopal Khadka',
      role: 'National Pension Management System, Nepal',
      avatarIconClass: 'fas fa-user-tie',
    },
  ],
}

// The Blog section, its menu links and its CV-assistant entries stay hidden until at
// least one post's `href` points at a real article instead of the Medium profile.
export const blogData = {
  title: 'Blog',
  items: [
    {
      title: 'Building End-to-End ML Pipelines',
      excerpt:
        'A practical deep-dive into robust machine learning workflows, from data ingestion to model deployment and monitoring.',
      image: '/img/get_start_ML.jpeg',
      category: 'Machine Learning',
      date: 'March 2024',
      readTime: '8 min read',
      href: 'https://medium.com/@sushan.adhikari2060',
    },
    {
      title: 'The Art of Fine-Tuning LLMs',
      excerpt:
        'Lessons from adapting large language models for task-specific outcomes, grounded in low-resource legal NLP work.',
      image: '/img/tech/llm.avif',
      category: 'NLP',
      date: 'February 2024',
      readTime: '12 min read',
      href: 'https://medium.com/@sushan.adhikari2060',
    },
    {
      title: 'DevOps for ML',
      excerpt:
        'How Docker, Terraform, and CI/CD can accelerate reproducibility, deployment velocity, and ML model lifecycle quality.',
      image: '/img/tech/docker.webp',
      category: 'DevOps',
      date: 'January 2024',
      readTime: '10 min read',
      href: 'https://medium.com/@sushan.adhikari2060',
    },
  ],
}

export const contactData = {
  title: "Let's Connect",
  lead:
    'I welcome research collaborations, technical discussions, and interesting engineering problems. If you have something in mind, let us talk.',
  methods: [
    {
      iconClass: 'fas fa-map-marker-alt',
      label: 'Location',
      value: 'Dhulikhel, Kavre, Nepal',
    },
    {
      iconClass: 'fas fa-envelope',
      label: 'Email',
      value: 'adhikarisushan481@gmail.com',
    },
    { iconClass: 'fas fa-phone', label: 'Phone', value: '+977 9810538507' },
    {
      iconClass: 'fas fa-language',
      label: 'Languages',
      value: 'Nepali (native), English (IELTS Academic 8.0), Hindi',
    },
  ],
  social: [
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/sushan-adhikari',
      iconClass: 'fab fa-linkedin-in',
    },
    { label: 'GitHub', href: 'https://github.com/sushan-adhikari', iconClass: 'fab fa-github' },
    {
      label: 'Medium',
      href: 'https://medium.com/@sushan.adhikari2060',
      iconClass: 'fab fa-medium',
    },
    { label: 'Twitter', href: 'https://x.com/Sushan_ad2060', iconClass: 'fab fa-twitter' },
    { label: 'Facebook', href: 'https://www.facebook.com/sushan.ad/', iconClass: 'fab fa-facebook-f' },
    {
      label: 'Instagram',
      href: 'https://www.instagram.com/sushan.ad',
      iconClass: 'fab fa-instagram',
    },
  ],
}

const MEDIUM_PROFILE = 'https://medium.com/@sushan.adhikari2060'

export const publishedPosts = blogData.items.filter((post) => {
  const href = (post.href || '').replace(/\/+$/, '')
  return href.startsWith('http') && href !== MEDIUM_PROFILE
})

// Sections that are not in the main menu but are listed in the phone menu and footer.
export const secondaryLinks = [
  { id: 'startups', label: 'Startup' },
  { id: 'achievements', label: 'Awards' },
  { id: 'leadership', label: 'Leadership' },
  { id: 'certifications', label: 'Skills' },
  { id: 'testimonials', label: 'Testimonials' },
  ...(publishedPosts.length ? [{ id: 'blogs', label: 'Blog' }] : []),
]
