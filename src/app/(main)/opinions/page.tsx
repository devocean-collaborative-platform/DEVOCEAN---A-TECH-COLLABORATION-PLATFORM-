import dynamic from 'next/dynamic'

const OpinionsPageClient = dynamic(() => import('./OpinionsPageClient'), { 
  ssr: false 
})

export default function OpinionsPage() {
  return <OpinionsPageClient />
}
