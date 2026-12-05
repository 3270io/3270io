import facts from "@/lib/product-facts.json"
import { ArrowUpRight, Check, Copy } from "@phosphor-icons/react"
import { useState } from "react"
import { launchCards, type LaunchCard } from "@/lib/site-data"
import { ProductMark } from "./Logo"
import { SectionHead } from "./SectionHead"

function Command({ card }: { card: LaunchCard }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(card.command)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard blocked: the command is selectable */
    }
  }
  return (
    <div className="cmd">
      <code className="cmd-text">
        <span className="cmd-sig" aria-hidden="true">$ </span>
        {card.command}
      </code>
      <button type="button" className="btn sm icon cmd-copy" onClick={copy} aria-label={`Copy the ${card.id} install command`}>
        {copied ? <Check size={15} weight="bold" /> : <Copy size={15} weight="bold" />}
      </button>
    </div>
  )
}

export function Launch() {
  return (
    <section className="section" id="start">
      <div className="shell">
        <SectionHead
          title="Install in one command"
          lede="Each installer is a script you can read before you run it, and --dry-run shows its plan without changing anything."
        />

        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {launchCards.map((card) => (
            <article key={card.id} className="panel flex h-full flex-col p-6 md:p-8">
              <h3 className="flex items-center gap-3 text-[1.35rem] font-semibold tracking-tight text-[var(--text)]">
                <ProductMark product={card.id} size={30} />
                {card.id}
              </h3>
              <p className="mt-3 text-[0.95rem] leading-relaxed text-[var(--text-2)]">{card.body}</p>

              <div className="mt-6">
                <Command card={card} />
              </div>
              <p className="mt-4 text-[0.9rem] leading-relaxed text-[var(--text)]">{card.then}</p>
              <p className="mt-1 text-[0.8125rem] text-[var(--text-3)]">{card.needs}</p>

              <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-7">
                {card.links.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`btn ${link.kind === "primary" ? "primary" : ""}`}
                  >
                    {link.label}
                    <ArrowUpRight size={14} weight="bold" />
                  </a>
                ))}
                <a href={card.script} target="_blank" rel="noopener noreferrer" className="link ml-1">
                  Read the script
                </a>
              </div>
            </article>
          ))}
        </div>

        <p className="mt-8 max-w-[60ch] text-[0.875rem] leading-relaxed text-[var(--text-2)]">
          Both are self-hosted: 3270Connect is {facts["3270Connect"].licence}, and 3270Web is{" "}
          {facts["3270Web"].licence} with{" "}
          <a href={facts["3270Web"].licenceGuide} target="_blank" rel="noopener noreferrer" className="link">
            commercial terms available
          </a>
          . Your infrastructure and any AI-provider charges are separate.
        </p>
      </div>
    </section>
  )
}
