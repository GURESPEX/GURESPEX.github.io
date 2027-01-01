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
    'I develop features for Wolf Approve R3, an online document approval system, in React and .NET. I direct AI agents that plan, build, test and check each other’s work, and I decide on the evidence they bring.',
}

type Step = { name: string; who: 'agent' | 'me'; tool: string; icon: IconName; text: string }

/** How he works, in his own words from his brief. The five agents of the line, then himself. */
export const method: Array<Step> = [
  {
    name: 'Plan',
    who: 'agent',
    tool: 'EGM',
    icon: 'lightbulb',
    text: 'Plans and new ideas start in EGM. One AI holds the whole picture, and a fresh one reviews it.',
  },
  {
    name: 'Build',
    who: 'agent',
    tool: '100x Engineer',
    icon: 'code',
    text: 'For the implementation I use 100x Engineer.',
  },
  {
    name: 'Test',
    who: 'agent',
    tool: 'Test-driven',
    icon: 'test-tube',
    text: 'Tests come with the work, on the front end and the back end.',
  },
  {
    name: 'Check',
    who: 'agent',
    tool: 'AI checks AI',
    icon: 'eye',
    text: 'The agents check each other. A fault goes back to the builder.',
  },
  {
    name: 'Prove',
    who: 'agent',
    tool: 'Evidence',
    icon: 'clipboard-note',
    text: 'They hand me the evidence of their tests.',
  },
  {
    name: 'Decide',
    who: 'me',
    tool: 'Me',
    icon: 'check',
    text: 'I read the evidence and decide. Nothing ships before that.',
  },
]

export const workflow = {
  lead: 'I direct AI agents through the whole development cycle. They check each other and bring me the evidence, and I decide.',
  playbook:
    'Some of the skills they use are my own. A skill is a manual that an AI reads, so I wrote my way of working down as a playbook for every phase.',
}

export type Job = {
  from: string
  to: string
  company: string
  title: string
  place: string
  points: Array<string>
  /** What stands in the hall for each point. */
  things: Array<string>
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
    things: ['Approval screen', 'Module shelf', 'Test bench', 'Radio masts'],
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
    things: ['Design board', 'Feature lockers', 'API patch panel'],
  },
  {
    from: 'Jun 2024',
    to: 'Oct 2024',
    company: 'Khon Kaen University',
    title: 'Teaching Assistant, Database Architecture Analysis and Design',
    place: 'Khon Kaen, Thailand',
    points: [
      'Reviewed students’ database designs and gave feedback on correctness and good practice.',
      'Guided students through normalization, indexing and performance optimization.',
      'Supported lab sessions with technical advice.',
    ],
    things: ['Database diagram', 'Index cabinet', 'Lab computers'],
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
    things: ['Web map', 'Branch board'],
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
      'OpenCode',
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
