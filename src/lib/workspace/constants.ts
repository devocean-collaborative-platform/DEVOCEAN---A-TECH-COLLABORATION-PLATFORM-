import { 
  User, 
  Briefcase, 
  Globe, 
  Zap, 
  Target, 
  Layers 
} from 'lucide-react'

export const PROJECT_TYPE_ICONS: Record<string, any> = {
  personal: User,
  freelance: Briefcase,
  open_source: Globe,
  startup_equity: Zap,
  hackathon: Target,
}

export const PROJECT_TYPE_LABELS: Record<string, string> = {
  personal: 'Personal Project',
  freelance: 'Freelance Work',
  open_source: 'Open Source',
  startup_equity: 'Startup / Equity',
  hackathon: 'Hackathon',
}
