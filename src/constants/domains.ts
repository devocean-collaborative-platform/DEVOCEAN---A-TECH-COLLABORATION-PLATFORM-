export interface Domain {
  id: string
  name: string
  accentColor: string
  icon: string
  description: string
  subdomains: string[]
}

export const DOMAINS: Domain[] = [
  {
    id: 'frontend-development',
    name: 'Frontend Development',
    accentColor: '#3B82F6',
    icon: '✨',
    description: 'Building user interfaces, web applications, and client-side logic.',
    subdomains: ['React', 'Vue.js', 'Angular', 'Svelte', 'Next.js', 'HTML/CSS/JS', 'TypeScript', 'Tailwind CSS', 'WebAssembly']
  },
  {
    id: 'backend-development',
    name: 'Backend Development',
    accentColor: '#22C55E',
    icon: '⚙️',
    description: 'Server-side logic, APIs, database architecture, and performance.',
    subdomains: ['Node.js', 'Python/Django', 'Java/Spring', 'Go', 'Ruby on Rails', 'PHP/Laravel', 'Rust', 'GraphQL', 'Microservices']
  },
  {
    id: 'full-stack-development',
    name: 'Full Stack Development',
    accentColor: '#6366F1',
    icon: '🥞',
    description: 'End-to-end web architecture integrating both frontend and backend.',
    subdomains: ['MERN Stack', 'MEAN Stack', 'LAMP Stack', 'T3 Stack', 'Serverless', 'WebSockets', 'JAMstack', 'System Architecture']
  },
  {
    id: 'ui-ux-design',
    name: 'UI/UX Design',
    accentColor: '#8B5CF6',
    icon: '🎨',
    description: 'User interface design, user experience research, and prototyping.',
    subdomains: ['Figma', 'User Research', 'Wireframing', 'Prototyping', 'Design Systems', 'Interaction Design', 'Accessibility', 'Motion Design']
  },
  {
    id: 'mobile-app-development',
    name: 'Mobile App Development',
    accentColor: '#F97316',
    icon: '📱',
    description: 'Native and cross-platform mobile application development.',
    subdomains: ['iOS/Swift', 'Android/Kotlin', 'React Native', 'Flutter', 'Jetpack Compose', 'SwiftUI', 'Mobile UI', 'App Publishing']
  },
  {
    id: 'cloud-computing',
    name: 'Cloud Computing',
    accentColor: '#0EA5E9',
    icon: '☁️',
    description: 'Designing and managing cloud infrastructure and services.',
    subdomains: ['AWS', 'Google Cloud', 'Microsoft Azure', 'Serverless', 'Cloud Security', 'Infrastructure as Code', 'Terraform', 'Kubernetes']
  },
  {
    id: 'devops',
    name: 'DevOps',
    accentColor: '#84CC16',
    icon: '♾️',
    description: 'CI/CD, containerization, infrastructure, and deployment automation.',
    subdomains: ['Docker', 'Kubernetes', 'CI/CD Pipelines', 'GitHub Actions', 'Jenkins', 'Ansible', 'Monitoring', 'Site Reliability Engineering']
  },
  {
    id: 'cybersecurity',
    name: 'Cybersecurity',
    accentColor: '#EF4444',
    icon: '🛡️',
    description: 'Network security, cryptography, penetration testing, and protecting data.',
    subdomains: ['Penetration Testing', 'Cryptography', 'Network Security', 'Ethical Hacking', 'Security Audits', 'Zero Trust', 'Identity Management']
  },
  {
    id: 'data-science',
    name: 'Data Science',
    accentColor: '#14B8A6',
    icon: '📊',
    description: 'Extracting insights from data using statistics and machine learning.',
    subdomains: ['Data Analysis', 'Data Visualization', 'Pandas/NumPy', 'Jupyter', 'Statistical Modeling', 'A/B Testing', 'Predictive Analytics']
  },
  {
    id: 'data-engineering',
    name: 'Data Engineering',
    accentColor: '#F59E0B',
    icon: '🚰',
    description: 'Building and maintaining data pipelines, warehouses, and architecture.',
    subdomains: ['ETL Pipelines', 'Apache Spark', 'Kafka', 'Hadoop', 'Snowflake', 'BigQuery', 'Data Warehousing', 'Airflow']
  },
  {
    id: 'artificial-intelligence',
    name: 'Artificial Intelligence',
    accentColor: '#7C3AED',
    icon: '🧠',
    description: 'Developing intelligent systems simulating human cognition.',
    subdomains: ['Neural Networks', 'Expert Systems', 'Search Algorithms', 'Knowledge Representation', 'Reinforcement Learning', 'Fuzzy Logic']
  },
  {
    id: 'machine-learning',
    name: 'Machine Learning',
    accentColor: '#7C3AED',
    icon: '🤖',
    description: 'Training models to learn patterns from data and make predictions.',
    subdomains: ['Deep Learning', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Supervised Learning', 'Unsupervised Learning', 'Model Optimization']
  },
  {
    id: 'generative-ai',
    name: 'Generative AI',
    accentColor: '#7B2FFF',
    icon: '✨',
    description: 'Creating original content using large language and diffusion models.',
    subdomains: ['LLMs', 'Prompt Engineering', 'RAG', 'LangChain', 'LlamaIndex', 'Stable Diffusion', 'Midjourney', 'Fine-tuning']
  },
  {
    id: 'agentic-ai',
    name: 'Agentic AI',
    accentColor: '#EC4899',
    icon: '🦾',
    description: 'Autonomous AI agents that execute reasoning and take actions.',
    subdomains: ['AI Agents', 'AutoGPT', 'LangGraph', 'Multi-Agent Systems', 'Tool Calling', 'Autonomous Workflows', 'Agent Frameworks']
  },
  {
    id: 'system-design',
    name: 'System Design',
    accentColor: '#3B82F6',
    icon: '🏗️',
    description: 'Architecting scalable, fault-tolerant software systems and APIs.',
    subdomains: ['Scalability', 'Database Design', 'API Design', 'Caching Strategies', 'Load Balancing', 'Message Queues', 'High Availability']
  },
  {
    id: 'distributed-systems',
    name: 'Distributed Systems',
    accentColor: '#6366F1',
    icon: '🕸️',
    description: 'Building decentralized and globally distributed computing systems.',
    subdomains: ['Consensus Algorithms', 'Distributed Databases', 'CAP Theorem', 'Event Sourcing', 'CQRS', 'Peer-to-Peer', 'Distributed Tracing']
  },
  {
    id: 'internet-of-things',
    name: 'Internet of Things',
    accentColor: '#22C55E',
    icon: '🌐',
    description: 'Connecting physical devices to the internet for monitoring and control.',
    subdomains: ['Sensors', 'MQTT', 'Edge Computing', 'IoT Platforms', 'Arduino', 'Raspberry Pi', 'Home Automation', 'Industrial IoT']
  },
  {
    id: 'game-development',
    name: 'Game Development',
    accentColor: '#10B981',
    icon: '🎮',
    description: 'Creating interactive 2D and 3D games across platforms.',
    subdomains: ['Unity', 'Unreal Engine', 'Godot', 'C#', 'C++', '3D Modeling', 'Game Physics', 'Multiplayer Networking']
  },
  {
    id: 'app-development',
    name: 'App Development',
    accentColor: '#8B5CF6',
    icon: '📲',
    description: 'General purpose software applications for desktop, web, or mobile.',
    subdomains: ['Desktop Apps', 'Electron', 'Tauri', 'Cross-Platform', 'Native Desktop', 'WPF', 'macOS Development']
  },
  {
    id: 'web-development',
    name: 'Web Development',
    accentColor: '#3B82F6',
    icon: '🌐',
    description: 'Broader category covering all aspects of web-based software creation.',
    subdomains: ['Web Standards', 'Accessibility (a11y)', 'SEO', 'Performance Optimization', 'Progressive Web Apps (PWA)', 'Responsive Design']
  },
  {
    id: 'blockchain-development',
    name: 'Blockchain Development',
    accentColor: '#F59E0B',
    icon: '⛓️',
    description: 'Building decentralized applications, smart contracts, and Web3 tools.',
    subdomains: ['Smart Contracts', 'Solidity', 'Web3.js', 'Ethereum', 'DeFi', 'NFTs', 'Rust (Solana)', 'Cryptography']
  },
  {
    id: 'ar-vr-development',
    name: 'AR/VR Development',
    accentColor: '#EC4899',
    icon: '🥽',
    description: 'Creating augmented, virtual, and mixed reality experiences.',
    subdomains: ['ARKit', 'ARCore', 'WebXR', 'Oculus/Meta Quest', 'Spatial Computing', '3D Graphics', 'Mixed Reality']
  },
  {
    id: 'robotics-engineering',
    name: 'Robotics Engineering',
    accentColor: '#EF4444',
    icon: '🤖',
    description: 'Designing and programming physical robots and automation systems.',
    subdomains: ['ROS (Robot Operating System)', 'Kinematics', 'Computer Vision for Robotics', 'Control Systems', 'Motion Planning', 'Automation']
  },
  {
    id: 'embedded-systems',
    name: 'Embedded Systems',
    accentColor: '#F97316',
    icon: '🔌',
    description: 'Programming hardware-level systems, microcontrollers, and firmware.',
    subdomains: ['C/C++', 'Microcontrollers', 'RTOS', 'Firmware', 'Hardware Interface', 'VHDL/Verilog', 'PCB Design', 'Low-Level Programming']
  },
  {
    id: 'computer-vision',
    name: 'Computer Vision',
    accentColor: '#0EA5E9',
    icon: '👁️',
    description: 'Enabling computers to process and understand visual information.',
    subdomains: ['OpenCV', 'Image Processing', 'Object Detection', 'Facial Recognition', 'YOLO', 'Image Segmentation', 'Pattern Recognition']
  },
  {
    id: 'natural-language-processing',
    name: 'Natural Language Processing',
    accentColor: '#7C3AED',
    icon: '🗣️',
    description: 'Programming systems to process, analyze, and generate human language.',
    subdomains: ['Transformers', 'NLTK', 'spaCy', 'Sentiment Analysis', 'Text Classification', 'Machine Translation', 'Named Entity Recognition']
  },
  {
    id: 'mlops',
    name: 'MLOps',
    accentColor: '#84CC16',
    icon: '🔄',
    description: 'Deploying, maintaining, and scaling machine learning models in production.',
    subdomains: ['Model Deployment', 'Experiment Tracking', 'MLflow', 'Kubeflow', 'Model Monitoring', 'Data Drift', 'Pipeline Automation']
  }
]

export function getDomainBySlug(slug: string): Domain | undefined {
  return DOMAINS.find((domain) => domain.id === slug)
}

export function getAllDomainSlugs(): string[] {
  return DOMAINS.map((domain) => domain.id)
}

