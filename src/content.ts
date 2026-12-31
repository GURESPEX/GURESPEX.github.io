/** Every fact on the site. The source is the owner's résumé, so change it there first. */

export const person = {
  name: "Natthanan Thongchomphu",
  thaiName: "ณัฐนันท์ ทองชุมภู",
  role: "Full Stack Developer",
  way: "AI-native",
  place: "Khon Kaen, Thailand",
  email: "natthanan.thongchomp@gmail.com",
  linkedin: "https://www.linkedin.com/in/natthanan-thongchomphu-06076b2b5",
  github: "https://github.com/GURESPEX",
};

export type Job = {
  when: string;
  /** Painted on the wall next to the station. */
  mark: string;
  company: string;
  role: string;
  points: string[];
  /** A shorter role for the paper in the capsule. */
  label?: string;
};

export const jobs: Job[] = [
  {
    when: "April 2025 to present",
    mark: "Now",
    company: "Techcons Biz",
    role: "Full Stack Developer",
    points: [
      "Extend Wolf Approve R3 and keep it stable.",
      "Design modular architecture around single responsibility and open-closed principles.",
      "Practise test-driven development on the frontend and the backend.",
      "Built real-time communication between the two with SignalR over WebSocket.",
    ],
  },
  {
    when: "November 2024 to March 2025",
    mark: "2025",
    company: "Techcons Biz",
    label: "Full Stack Developer, co-op",
    role: "Full Stack Developer, co-operative education",
    points: [
      "Contributed to Wolf Approve R3, an online document approval system.",
      "Turned Figma designs into responsive React.js interfaces with a feature-based architecture.",
      "Developed API endpoints with .NET 9 and C#, following SOLID principles.",
    ],
  },
  {
    when: "June to October 2024",
    mark: "2024",
    company: "College of Computing, Khon Kaen University",
    label: "Teaching Assistant",
    role: "Teaching Assistant, Database Architecture Analysis and Design",
    points: [
      "Evaluated students' database designs and gave feedback on correctness and best practice.",
      "Guided students through normalization, indexing and performance.",
      "Supported the lab sessions.",
    ],
  },
  {
    when: "March to May 2024",
    mark: "2024",
    company: "One Geo Survey",
    role: "Frontend Developer Intern",
    points: [
      "Built web applications with TypeScript and React.js.",
      "Learned the tools around them: Git, Node Version Manager and the React ecosystem.",
    ],
  },
];

export type Project = {
  id: "shabu" | "khaikhong" | "jjson" | "valorant" | "nath" | "words";
  name: string;
  what: string;
  how: string;
  link?: string;
};

export const projects: Project[] = [
  {
    id: "shabu",
    name: "Shabu POS",
    what: "A point-of-sale system for a buffet shabu restaurant, made for a Software Design course.",
    how: "SvelteKit on the frontend, REST APIs in Spring Boot, data in MySQL.",
    link: "https://github.com/GURESPEX/shabu-pos",
  },
  {
    id: "words",
    name: "Informal Words Detection",
    what: "Machine learning that finds informal language in academic documents. Five model types compared on 1,132 labeled samples across 136 topics.",
    how: "PyTorch. Bi-LSTM did best with an F1-score of 51.36%. Dataset size and annotation quality were the limits.",
  },
  {
    id: "khaikhong",
    name: "KhaiKhong",
    what: "A responsive shop for electrical appliances.",
    how: "Designed and built with HTML, CSS and JavaScript.",
    link: "https://github.com/GURESPEX/khaikhong",
  },
  {
    id: "valorant",
    name: "Valorant Agents",
    what: "A browser for game character data from the Valorant API, made during the One Geo Survey internship.",
    how: "React, RTK Query for the data, Framer Motion for the movement.",
  },
  {
    id: "nath",
    name: "NATH Portfolio",
    what: "An interactive portfolio, also made during the internship. This site replaces it.",
    how: "React, RTK Query and Framer Motion.",
    link: "https://github.com/GURESPEX/ogs-portfolio",
  },
  {
    id: "jjson",
    name: "JJSON",
    what: "A static portfolio site about clean layout that adapts to every screen.",
    how: "HTML, CSS and JavaScript.",
    link: "https://github.com/GURESPEX/jjson-portfolio",
  },
];

export const skills: { group: string; items: string[] }[] = [
  {
    group: "Languages",
    items: ["TypeScript", "C#", "Python", "Lua", "Go", "Java", "C", "PHP"],
  },
  {
    group: "Frontend",
    items: ["React.js", "Next.js", "TanStack Start", "Nuxt.js", "Vue.js", "SvelteKit", "Svelte"],
  },
  {
    group: "Backend",
    items: [
      ".NET 9",
      "Node.js",
      "Express.js",
      "Hono.js",
      "ElysiaJS",
      "Bun.js",
      "Go Fiber",
      "Spring Boot",
    ],
  },
  { group: "Machine learning", items: ["PyTorch", "TensorFlow", "Keras", "Scikit-learn"] },
  {
    group: "Tools",
    items: [
      "Claude Code",
      "Docker",
      "Git",
      "GitLab",
      "Azure DevOps",
      "NGINX",
      "SignalR",
      "WebSocket",
      "LangChain",
      "Google AI Studio",
      "NLP",
    ],
  },
];

/** Where the work on this page used a skill. Only what the jobs and projects above say. */
export const usedIn: Record<string, string> = {
  TypeScript: "One Geo Survey, and this site",
  "C#": "The API of Wolf Approve R3",
  "React.js": "Wolf Approve R3 and One Geo Survey",
  "TanStack Start": "This site",
  SvelteKit: "The frontend of Shabu POS",
  ".NET 9": "The API of Wolf Approve R3",
  "Spring Boot": "The API of Shabu POS",
  PyTorch: "Informal Words Detection",
  "Claude Code": "Hands me work, and I check it",
  Git: "Every job since One Geo Survey",
  SignalR: "Real-time updates at Techcons Biz",
  WebSocket: "Real-time updates at Techcons Biz",
};

export const education = {
  school: "Khon Kaen University",
  degree: "Bachelor of Science in Computer Science",
  result: "First-Class Honors, GPA 3.69 of 4.00",
};

/** The places the capsule stops at, in the order the page shows them. */
export const stops = [
  "intake",
  "job-0",
  "job-1",
  "job-2",
  "job-3",
  "desk",
  "projects",
  "skills",
  "contact",
] as const;
export type Stop = (typeof stops)[number];

export const nav: { href: string; label: string; stop: Stop }[] = [
  { href: "#experience", label: "Experience", stop: "job-0" },
  { href: "#desk", label: "How I work", stop: "desk" },
  { href: "#projects", label: "Projects", stop: "projects" },
  { href: "#skills", label: "Skills", stop: "skills" },
  { href: "#contact", label: "Contact", stop: "contact" },
];
