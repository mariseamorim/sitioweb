'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { BackLink } from '@/components/BackLink'

const BLOCKS = [
  { id: 'todos', label: '📚 Todas as contas', href: '/manual-usuario.html' },
  { id: 'produtor', label: '🏡 Produtor', href: '/manual/bloco-produtor.html' },
  { id: 'veterinario', label: '🩺 Veterinário', href: '/manual/bloco-veterinario.html' },
  { id: 'fornecedor', label: '🏪 Fornecedor', href: '/manual/bloco-fornecedor.html' },
  { id: 'motorista', label: '🚚 Motorista', href: '/manual/bloco-motorista.html' },
  { id: 'associacao', label: '🤝 Associação', href: '/manual/bloco-associacao.html' },
  { id: 'laticinio', label: '🏭 Laticínio', href: '/manual/bloco-laticinio.html' },
  { id: 'app-android', label: '📱 App Android (Campos)', href: '/manual/campos-editaveis.html' },
] as const

type BlockId = (typeof BLOCKS)[number]['id']

function resolveBlockByHref(href: string): BlockId | null {
  const clean = href.split('?')[0].split('#')[0]
  const found = BLOCKS.find((b) => b.href === clean || clean.endsWith(b.href))
  return found ? found.id : null
}

/**
 * Renderiza o HTML estático do bloco do manual diretamente na página (sem <iframe>),
 * evitando bloqueio de headers de segurança (X-Frame-Options: DENY / frame-ancestors 'none')
 * e eliminando rolagem dupla no celular.
 */
export function ManualViewer() {
  const router = useRouter()
  const params = useSearchParams()
  const q = params.get('bloco')
  const activeBlock = BLOCKS.find((b) => b.id === q) ?? BLOCKS[0]

  const [content, setContent] = useState<{ css: string; html: string } | null>(null)
  const [error, setError] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    setError(false)
    fetch(activeBlock.href, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.text()
      })
      .then((raw) => {
        if (cancelled) return
        const doc = new DOMParser().parseFromString(raw, 'text/html')
        // Corrige caminhos relativos (ex.: ./screens/... em campos-editaveis.html)
        const basePath = activeBlock.href.slice(0, activeBlock.href.lastIndexOf('/') + 1)
        doc.querySelectorAll('img[src]').forEach((img) => {
          const src = img.getAttribute('src') || ''
          if (src.startsWith('./')) {
            img.setAttribute('src', basePath + src.slice(2))
          }
        })
        // Remove nav/botões redundantes que já existem no topo do ManualViewer (preservando filtros internos [data-filter])
        doc.querySelectorAll('.hero-actions').forEach((el) => el.remove())
        doc.querySelectorAll('.block-nav').forEach((el) => {
          if (!el.querySelector('[data-filter]')) el.remove()
        })

        const cssRaw = Array.from(doc.querySelectorAll('style'))
          .map((s) => s.textContent || '')
          .join('\n')
          // Escopa regras globais de html/body para não afetar o layout do app
          .replace(/html\s*,\s*body\s*\{/g, '.manual-inline-root {')
          .replace(/(^|\})\s*body\s*\{/g, '$1 .manual-inline-root {')

        const main = doc.querySelector('main') || doc.body
        setContent({ css: cssRaw, html: main.innerHTML })
      })
      .catch(() => {
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
    }
  }, [activeBlock.href])

  // Liga cliques em links de blocos internos e nos filtros internos de módulo
  useEffect(() => {
    const root = containerRef.current
    if (!root || !content) return

    const onClick = (ev: MouseEvent) => {
      const target = ev.target as HTMLElement | null
      if (!target) return

      // Filtros internos de módulo (ex.: Produtor e Campos Editáveis)
      const filterBtn = target.closest<HTMLButtonElement>('[data-filter]')
      if (filterBtn) {
        const filter = filterBtn.getAttribute('data-filter') || 'all'
        root.querySelectorAll('[data-filter]').forEach((b) => b.classList.remove('active'))
        filterBtn.classList.add('active')
        root.querySelectorAll<HTMLElement>('.step-card[data-cat]').forEach((card) => {
          const match = filter === 'all' || card.getAttribute('data-cat') === filter
          card.classList.toggle('hidden', !match)
        })
        return
      }

      // Cliques nos cartões/links internos entre blocos do manual
      const anchor = target.closest<HTMLAnchorElement>('a[href]')
      if (anchor) {
        const href = anchor.getAttribute('href') || ''
        const blockId = resolveBlockByHref(href)
        if (blockId) {
          ev.preventDefault()
          router.replace(blockId === 'todos' ? '/manual' : `/manual?bloco=${blockId}`, { scroll: true })
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }
      }
    }

    root.addEventListener('click', onClick)
    return () => root.removeEventListener('click', onClick)
  }, [content, router])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href="/ajuda" label="Voltar para Ajuda e suporte" className="-ml-2" />
        <a
          href={activeBlock.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-green-700 bg-white px-4 text-sm font-semibold text-green-700 hover:bg-green-50"
        >
          Abrir bloco em tela cheia / Imprimir PDF
        </a>
      </div>

      <div className="flex flex-wrap gap-2">
        {BLOCKS.map((b) => {
          const active = b.id === activeBlock.id
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => router.replace(b.id === 'todos' ? '/manual' : `/manual?bloco=${b.id}`, { scroll: false })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-green-700 text-white'
                  : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {b.label}
            </button>
          )
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-[#f3f6f4] shadow-sm">
        {error ? (
          <div className="p-6 text-center text-sm text-gray-600">
            Não foi possível carregar este bloco aqui.{' '}
            <a href={activeBlock.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-700 underline">
              Abrir em tela cheia
            </a>
          </div>
        ) : !content ? (
          <div className="p-8 text-center text-sm text-gray-500">Carregando manual...</div>
        ) : (
          <div ref={containerRef} className="manual-inline-root">
            <style dangerouslySetInnerHTML={{ __html: content.css }} />
            <div className="container" dangerouslySetInnerHTML={{ __html: content.html }} />
          </div>
        )}
      </div>
    </div>
  )
}
