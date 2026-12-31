import type { IconName } from '../components/Icon'

// Every fact on the site and in the PDF comes from this file, and every line
// here comes from the owner's resume, cover letters or transcript.

export const site = 'https://gurespex.github.io'

export const person = {
  name: 'Natthanan Thongchomphu',
  role: 'AI Native Developer',
  job: 'Full Stack Developer at Techcons Biz',
  place: 'Roi Et, Thailand',
  email: 'natthanan.thongchomp@gmail.com',
  linkedin: 'https://www.linkedin.com/in/natthanan-thongchomphu-06076b2b5',
  github: 'https://github.com/GURESPEX',
  summary:
    'I build Wolf Approve R3, an online document approval system, across React and .NET. AI agents write first drafts. I write the brief, set the tests and review what ships.',
}

type Step = { name: string; who: 'me' | 'agent' | 'both'; icon: IconName; text: string }

export const method: Array<Step> = [
  {
    name: 'Brief',
    who: 'me',
    icon: 'clipboard-note',
    text: 'I turn a business requirement or a Figma file into a clear task.',
  },
  { name: 'Draft', who: 'agent', icon: 'robot', text: 'Claude Code writes the first version.' },
  {
    name: 'Test',
    who: 'both',
    icon: 'test-tube',
    text: 'Tests are written first and run on the front end and the back end.',
  },
  {
    name: 'Review',
    who: 'me',
    icon: 'eye',
    text: 'I read the change against SOLID and send it back if it falls short.',
  },
  { name: 'Ship', who: 'me', icon: 'truck', text: 'It goes out only after I approve it.' },
]

type Focus = {
  name: string
  /** The name on paper, where the sentence below it is left out. */
  printed?: string
  icon: IconName
  text: string
  proof: string
}

export const focus: Array<Focus> = [
  {
    name: 'AI native development',
    icon: 'robot',
    text: 'I use AI agents to help design and build software, and I have trained text models myself.',
    proof:
      'Claude Code, LangChain and Google AI Studio. Five sequence models trained and compared in PyTorch.',
  },
  {
    name: 'Forward deployed engineering',
    printed: 'Growing toward forward deployed engineering',
    icon: 'map-pin',
    text: 'The direction I am growing in: sit close to the people with the problem, and turn what they need into software that runs.',
    proof:
      'Business requirements and Figma designs taken to working features at Techcons Biz, from co-op student to full-time developer.',
  },
  {
    name: 'Automation',
    icon: 'settings-cog',
    text: 'I work on software that moves documents through approval, so people do not have to carry them.',
    proof:
      'Wolf Approve R3, with real-time updates over SignalR. In my own time I am learning to write trading bots in MQL5.',
  },
]

export type Job = {
  from: string
  to: string
  company: string
  title: string
  place: string
  points: Array<string>
}

export const jobs: Array<Job> = [
  {
    from: 'Apr 2025',
    to: 'Present',
    company: 'Techcons Biz Co., Ltd.',
    title: 'Full Stack Developer',
    place: 'Khon Kaen, Thailand',
    points: [
      'Develop features for Wolf Approve R3, an online document approval system, and improve its stability.',
      'Design modular architecture with the single responsibility and open-closed principles.',
      'Apply test-driven development on the front end and the back end.',
      'Built real-time communication between front end and back end with SignalR over WebSocket.',
    ],
  },
  {
    from: 'Nov 2024',
    to: 'Mar 2025',
    company: 'Techcons Biz Co., Ltd.',
    title: 'Full Stack Developer, co-operative education',
    place: 'Khon Kaen, Thailand',
    points: [
      'Turned Figma designs into responsive React interfaces for Wolf Approve R3.',
      'Implemented a feature-based architecture, so the code scales and the team can work on it together.',
      'Developed API endpoints in .NET 9 and C#, following SOLID principles.',
    ],
  },
  {
    from: 'Jun 2024',
    to: 'Oct 2024',
    company: 'College of Computing, Khon Kaen University',
    title: 'Teaching Assistant, Database Architecture Analysis and Design',
    place: 'Khon Kaen, Thailand',
    points: [
      'Reviewed students’ database designs and gave feedback on correctness and good practice.',
      'Guided students through normalization, indexing and performance optimization.',
      'Supported lab sessions with technical advice.',
    ],
  },
  {
    from: 'Mar 2024',
    to: 'May 2024',
    company: 'One Geo Survey Co., Ltd.',
    title: 'Frontend Developer Intern',
    place: 'Khon Kaen, Thailand',
    points: [
      'Built web applications with TypeScript and React.',
      'Trained in modern front-end tooling, including Git and Node Version Manager.',
    ],
  },
]

export type Project = {
  name: string
  kind: string
  icon: IconName
  text: string
  stack: Array<string>
}

export const projects: Array<Project> = [
  {
    name: 'Informal Words Detection',
    kind: 'Machine learning research',
    icon: 'search',
    text: 'Finds informal language in academic documents. I trained LSTM, Bi-LSTM, GRU, Bi-GRU and CRF models on 1,132 labeled samples across 136 topics. Bi-LSTM did best, with an F1 score of 51.36%. The analysis points to dataset size and annotation quality as the limits.',
    stack: ['PyTorch', 'NLP'],
  },
  {
    name: 'Shabu POS',
    kind: 'Software design course',
    icon: 'receipt',
    text: 'A point-of-sale system for a buffet shabu restaurant, with a REST API over a MySQL database.',
    stack: ['SvelteKit', 'Spring Boot', 'MySQL'],
  },
  {
    name: 'Valorant Agents',
    kind: 'One Geo Survey internship',
    icon: 'target',
    text: 'Shows game character data from the Valorant API, with animated transitions.',
    stack: ['React', 'RTK Query', 'Framer Motion'],
  },
  {
    name: 'NATH Portfolio',
    kind: 'One Geo Survey internship',
    icon: 'user',
    text: 'An interactive portfolio web app with animated page elements.',
    stack: ['React', 'RTK Query', 'Framer Motion'],
  },
  {
    name: 'KhaiKhong',
    kind: 'E-commerce website',
    icon: 'shopping-cart',
    text: 'A responsive online shop for electrical appliances.',
    stack: ['HTML', 'CSS', 'JavaScript'],
  },
  {
    name: 'JJSON',
    kind: 'Portfolio website',
    icon: 'layout',
    text: 'A static portfolio with a clean, responsive layout.',
    stack: ['HTML', 'CSS', 'JavaScript'],
  },
]

export const skills: Array<{ name: string; icon: IconName; items: Array<string> }> = [
  {
    name: 'AI and machine learning',
    icon: 'cpu',
    items: [
      'Claude Code',
      'LangChain',
      'Google AI Studio',
      'NLP',
      'PyTorch',
      'TensorFlow',
      'Keras',
      'Scikit-learn',
    ],
  },
  {
    name: 'Languages',
    icon: 'code',
    items: ['TypeScript', 'C#', 'Python', 'Go', 'Java', 'Lua', 'C', 'PHP'],
  },
  {
    name: 'Front end',
    icon: 'monitor',
    items: ['React', 'Next.js', 'TanStack Start', 'Vue.js', 'Nuxt.js', 'Svelte', 'SvelteKit'],
  },
  {
    name: 'Back end',
    icon: 'server',
    items: [
      '.NET 9',
      'Node.js',
      'Bun',
      'Express.js',
      'Hono',
      'ElysiaJS',
      'Go Fiber',
      'Spring Boot',
    ],
  },
  {
    name: 'Delivery and real time',
    icon: 'git-merge',
    items: ['Azure DevOps', 'Docker', 'Git', 'GitLab', 'NGINX', 'SignalR', 'WebSocket'],
  },
]

export const education = {
  school: 'Khon Kaen University',
  degree: 'Bachelor of Science in Computer Science',
  college: 'College of Computing',
  honors: 'First-Class Honors',
  gpa: '3.69 / 4.00',
  from: '2021',
  to: '2025',
  courses: [
    'Artificial Intelligence',
    'Machine Learning for Data Science',
    'Natural Language Processing',
    'Spoken Language Processing',
  ],
}

/** An address as it is written on paper. */
export const bare = (url: string) => url.replace(/^https:\/\/(www\.)?/, '')
