import { capabilities } from "@/lib/site-data"
import { DataIcon } from "./icons"
import { SectionHead } from "./SectionHead"

// The six that tell the story; the rest sit in one collapsed list below them.
const FEATURED = new Set([
  "Drive it from your AI client",
  "Everyone signs in to their own mainframes",
  "Chaos exploration",
  "Concurrency that ramps cleanly",
  "Prometheus metrics",
  "Hardened by default",
])
const featured = capabilities.filter((c) => FEATURED.has(c.title))
const more = capabilities.filter((c) => !FEATURED.has(c.title))

export function Capabilities() {
  return (
    <section className="section" id="capabilities">
      <div className="shell">
        <SectionHead
          title="Everything a 3270 estate needs, without a licence server"
          lede="Conversational control, automated discovery, load generation and first-class telemetry — all of it open source, all of it self-hosted."
        />

        <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((capability) => (
            <div key={capability.title}>
              <article className="panel interactive h-full p-6">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="grid size-10 flex-none place-items-center rounded-[var(--r-sm)]"
                    style={{
                      background: "var(--accent-soft)",
                      border: "1px solid var(--line-strong)",
                      color: "var(--accent)",
                    }}
                  >
                    <DataIcon name={capability.icon} size={20} />
                  </span>
                  <span className="chip">{capability.tag}</span>
                </div>

                <h3 className="h3 mt-5">{capability.title}</h3>
                <p className="mt-2.5 text-[0.88rem] leading-relaxed text-[var(--text-2)]">
                  {capability.body}
                </p>
                <div className="mt-5 flex flex-wrap gap-x-4 gap-y-3">
                  {capability.guides?.map(guide => (
                    <a key={guide.href} href={guide.href} target="_blank" rel="noopener noreferrer"
                      className="text-[0.85rem] font-medium text-[var(--accent)] underline underline-offset-4">
                      {guide.label} <span aria-hidden="true">↗</span>
                    </a>
                  ))}
                </div>
              </article>
            </div>
          ))}
        </div>

        <details className="more mt-8">
          <summary className="btn w-fit cursor-pointer list-none">{more.length} more capabilities</summary>
          <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((capability) => (
              <li key={capability.title}>
                <p className="font-medium text-[var(--text)]">
                  {capability.title} <span className="label ml-1">{capability.tag}</span>
                </p>
                <p className="mt-1 text-[0.875rem] leading-relaxed text-[var(--text-2)]">{capability.body}</p>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </section>
  )
}
