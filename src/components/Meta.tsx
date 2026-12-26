import { useEffect } from 'react'

function set(selector: string, attr: string, value: string) {
  const el = document.head.querySelector(selector)
  if (el) el.setAttribute(attr, value)
}

export function Meta({ title, description }: { title: string; description: string }) {
  useEffect(() => {
    document.title = title
    set('meta[name="description"]', 'content', description)
    set('meta[property="og:title"]', 'content', title)
    set('meta[property="og:description"]', 'content', description)
    set('meta[property="og:image"]', 'content', `${window.location.origin}/images/hero-brickwork.webp`)
  }, [title, description])
  return null
}
