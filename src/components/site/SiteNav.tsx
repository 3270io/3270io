import { GithubLogo, List, X } from "@phosphor-icons/react"
import { useEffect, useRef, useState } from "react"
import { THEMES, useTheme } from "@/hooks/use-theme"
import { LogoMark, Wordmark } from "./Logo"

// In page order, so the highlight walks left to right as you scroll.
const LINKS = [
  { href: "#pipeline", label: "How they fit" },
  { href: "#tools", label: "Products" },
  { href: "#videos", label: "Videos" },
  { href: "#capabilities", label: "Capabilities" },
  { href: "#guides", label: "Guides" },
  { href: "#start", label: "Get started" },
]

function ThemeButtons({ theme, setTheme }: ReturnType<typeof useTheme>) {
  return THEMES.map((entry) => (
    <button
      key={entry.id}
      type="button"
      onClick={() => setTheme(entry.id)}
      aria-pressed={theme === entry.id}
      aria-label={`${entry.label} theme`}
      title={entry.label}
    >
      <span className="swatch" data-swatch={entry.id} aria-hidden="true" />
      {entry.short}
    </button>
  ))
}

export function SiteNav() {
  const themeState = useTheme()
  const [stuck, setStuck] = useState(false)
  const [current, setCurrent] = useState("")
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  // The section whose top has crossed the upper third of the viewport.
  useEffect(() => {
    const sections = LINKS.map((l) => document.querySelector(l.href)).filter(Boolean) as Element[]
    if (!sections.length || !("IntersectionObserver" in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(`#${e.target.id}`)
      },
      { rootMargin: "-30% 0px -65% 0px" },
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [])

  // Escape and a click outside close the mobile menu.
  useEffect(() => {
    if (!open) return
    const close = () => menu.current?.removeAttribute("open")
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      close()
      menu.current?.querySelector("summary")?.focus()
    }
    const onClick = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) close()
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("click", onClick)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("click", onClick)
    }
  }, [open])

  return (
    <header className="nav" data-stuck={stuck}>
      <div className="shell nav-inner">
        {/* Mark and wordmark are one target: clicking either goes home. The
            plain #top anchor landed on the hero section, which sits below the
            sticky nav — this scrolls the document itself to the very top and
            clears the fragment so the URL reads as home. */}
        <a
          href="#top"
          className="flex items-center gap-2.5"
          aria-label="3270.io home"
          onClick={(event) => {
            event.preventDefault()
            window.scrollTo({
              top: 0,
              behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
                ? "auto"
                : "smooth",
            })
            history.replaceState(null, "", window.location.pathname)
          }}
        >
          <LogoMark size={28} className="text-[var(--text-2)]" />
          <Wordmark className="text-[1.02rem]" />
        </a>

        <nav className="ml-2 hidden items-center gap-1 lg:flex" aria-label="Primary">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="nav-link"
              aria-current={current === link.href ? "location" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div
            className="segmented hidden sm:inline-flex"
            role="group"
            aria-label="Colour theme"
          >
            <ThemeButtons {...themeState} />
          </div>

          <a
            href="https://github.com/3270io"
            target="_blank"
            rel="noopener noreferrer"
            className="btn sm"
          >
            <GithubLogo size={16} weight="bold" />
            <span className="hidden md:inline">GitHub</span>
          </a>

          <details
            ref={menu}
            className="lg:hidden"
            onToggle={(e) => setOpen(e.currentTarget.open)}
          >
            <summary
              className="btn sm icon cursor-pointer list-none"
              aria-label={open ? "Close menu" : "Open menu"}
            >
              {open ? <X size={16} weight="bold" /> : <List size={16} weight="bold" />}
            </summary>
            <div className="absolute left-0 top-full w-full border-b border-[var(--line)] bg-[var(--bg)] px-6 pb-5 shadow-lg">
              <nav className="flex flex-col gap-1 pt-3" aria-label="Primary, mobile">
                {LINKS.map(link => (
                  <a key={link.href} href={link.href} className="nav-link"
                    onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")}>
                    {link.label}
                  </a>
                ))}
              </nav>
              <div className="segmented mt-3 sm:hidden" role="group" aria-label="Colour theme">
                <ThemeButtons {...themeState} />
              </div>
            </div>
          </details>
        </div>
      </div>

    </header>
  )
}
