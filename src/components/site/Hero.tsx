import { ArrowDown, ArrowRight } from "@phosphor-icons/react"
import { TrySession } from "./TrySession"

export function Hero() {
  return (
    <section className="section pt-12 md:pt-16" id="top">
      <div className="shell">
        <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <h1 className="display">Record a mainframe session once. Replay it anywhere.</h1>

          <div>
            <p className="lede">
              Open-source, self-hosted IBM 3270 tools.{" "}
              <strong className="font-semibold text-[var(--text)]">3270Web</strong> puts the
              terminal in a browser tab and records what you do.{" "}
              <strong className="font-semibold text-[var(--text)]">3270Connect</strong> replays
              those recordings headless, in CI or as a concurrent load test.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#start" className="btn primary">
                Install in one command
                <ArrowDown size={15} weight="bold" />
              </a>
              <a href="#tools" className="btn">
                See both products
                <ArrowRight size={15} weight="bold" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 md:mt-14">
          <TrySession />
        </div>
      </div>
    </section>
  )
}
