import { NextResponse } from 'next/server'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const targetUrl = searchParams.get('url')

    if (!targetUrl) {
      return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 })
    }

    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; DEVOCEANBot/1.0)',
      },
    })

    if (!response.ok) {
      return NextResponse.json({ error: 'Failed to fetch the URL' }, { status: response.status })
    }

    const html = await response.text()

    // Simple regex for basic OG info
    const getMetaTag = (property: string, metaName = 'property') => {
      const regex = new RegExp(`<meta[^>]*${metaName}=["']${property}["'][^>]*content=["']([^"']+)["'][^>]*>`, 'i')
      const match = html.match(regex)
      if (match) return match[1]
      
      const regexReverse = new RegExp(`<meta[^>]*content=["']([^"']+)["'][^>]*${metaName}=["']${property}["'][^>]*>`, 'i')
      const matchReverse = html.match(regexReverse)
      return matchReverse ? matchReverse[1] : null
    }

    const getTitle = () => {
      const ogTitle = getMetaTag('og:title')
      if (ogTitle) return ogTitle
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
      return titleMatch ? titleMatch[1] : null
    }

    const title = getTitle()
    const description = getMetaTag('og:description') || getMetaTag('description', 'name')
    const image = getMetaTag('og:image')

    return NextResponse.json({
      title: title || targetUrl, 
      description: description || '',
      image: image || ''
    })
  } catch (error: any) {
    console.error('OG Fetch Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

