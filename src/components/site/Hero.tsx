import { ArrowDown, ArrowRight } from "@phosphor-icons/react"
import { TrySession } from "./TrySession"

/* The customer account screen of the bundled pet store sample, drawn as the
   terminal draws it. Static, authored markup: nothing here is user input. */
const SCREEN = `<span class="t"> PETSTORE</span>                    <span class="w">CUSTOMER ACCOUNT</span>               <span class="b">2026-12-05</span>

 Customer . . . <span class="in"> C1042  </span>      Tier . . . <span class="y">GOLD</span>
 Name . . . . . <span class="w">Harbour Pets Ltd</span>
 Town . . . . . <span class="w">Whitby</span>            Since  . . <span class="w">2019-03-14</span>

 Balance  . . . <span class="y">    1,284.50</span>      Orders . . <span class="w">27</span>
 Overdue  . . . <span class="r">      312.00</span>      Invoices . <span class="w">3 open</span>

 <span class="b">INV-20871</span>   2026-10-02      <span class="r">312.00   OVERDUE 34 DAYS</span>
 <span class="b">INV-21044</span>   2026-11-18      486.25   DUE 2026-12-18
 <span class="b">INV-21102</span>   2026-11-30      486.25   DUE 2026-12-30

 Command ===> <span class="cur"> </span>

 <span class="t">PF3 Back   PF5 Refresh   PF7 Up   PF8 Down   PF12 Cancel</span>`

const STEPS: { verb: string; what: string; took: string }[] = [
  { verb: "key", what: "Main menu, option 1", took: "0.4s" },
  { verb: "fill", what: "Customer = C1042, Enter", took: "0.6s" },
  { verb: "read", what: "Balance, Overdue, rows 10–12", took: "0.1s" },
]

export function Hero() {
  return (
    <section className="section pt-12 md:pt-16" id="top">
      <div className="shell">
        <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
          <h1 className="display">
            An enterprise 3270 terminal in a browser tab. With an agent at the same keys.
          </h1>

          <div>
            <p className="lede">
              <strong className="font-semibold text-[var(--text)]">3270Web</strong> is a full
              TN3270 terminal with nothing to install on the desk. Work the host yourself, ask
              for the answer in plain English, or connect your own assistant over MCP.{" "}
              <strong className="font-semibold text-[var(--text)]">3270Connect</strong> replays
              what you record as a volume test. Open source, self-hosted, free to use.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#start" className="btn primary">
                Install in one command
                <ArrowDown size={15} weight="bold" />
              </a>
              <a href="#try" className="btn">
                Try the sample session
                <ArrowRight size={15} weight="bold" />
              </a>
            </div>
          </div>
        </div>

        <div className="samekeys mt-10 md:mt-12">
          <figure className="panel m-0">
            <figcaption className="panel-head">
              <span className="dot live" aria-hidden="true" />
              <span className="label">You, at the keyboard</span>
              <span className="chip ml-auto">petstore:3271 · TLS</span>
            </figcaption>
            <div className="p-4">
              <div className="tn-mock">
                <pre dangerouslySetInnerHTML={{ __html: SCREEN }} />
                <div className="tn-oia">
                  <span><b>4-A</b></span>
                  <span>MODEL <b>2</b></span>
                  <span>SIZE <b>24x80</b></span>
                  <span className="ml-auto">CURSOR <b>13,15</b></span>
                </div>
              </div>
            </div>
          </figure>

          <figure className="panel m-0">
            <figcaption className="panel-head">
              <span className="label" style={{ color: "var(--accent)" }}>An agent, same session</span>
              <span className="chip accent ml-auto">MCP</span>
            </figcaption>
            <div className="agent">
              <p className="you">What does Harbour Pets owe us, and is anything overdue?</p>
              {STEPS.map((s) => (
                <p className="tool" key={s.what}>
                  <i>{s.verb}</i>
                  <span>{s.what}</span>
                  <em>{s.took}</em>
                </p>
              ))}
              <p className="ans">
                Harbour Pets Ltd owes <b>£1,284.50</b> across three open invoices. One is overdue:{" "}
                <b>INV-20871</b>, £312.00, 34 days late.
              </p>
              <p className="tool held">
                <i>ask</i>
                <span>Send a statement? Needs your approval</span>
                <em>held</em>
              </p>
            </div>
          </figure>
        </div>

        <p className="route panel mt-4">
          <span><b>Your MCP-capable assistant</b></span>
          <span aria-hidden="true">→</span>
          <span>3270Web MCP server</span>
          <span aria-hidden="true">→</span>
          <span>the session you can see</span>
          <span aria-hidden="true">→</span>
          <span><b>your TN3270 host</b></span>
        </p>
        <p className="mt-3 text-[var(--fs-small)] text-[var(--text-3)]">
          Sample data from the bundled pet store application.
        </p>

        <div className="mt-14 md:mt-20" id="try">
          <h2 className="h3">Or take the keys yourself</h2>
          <p className="mt-2 mb-6 max-w-[62ch] text-[var(--text-2)]">
            The same sample application, running in this page. Type, press Enter, record what you
            do.
          </p>
          <TrySession />
        </div>
      </div>
    </section>
  )
}
