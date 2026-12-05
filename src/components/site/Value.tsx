const rows: { title: string; body: string }[] = [
  {
    title: "Nothing to roll out",
    body: "One server, any modern browser. No desktop emulator to package, patch or count seats for, and it works on locked-down machines and tablets.",
  },
  {
    title: "Free, and open",
    body: "No licence fee and no per-user charge, for business or personal use. 3270Web is AGPL-3.0 with commercial terms if you need them; 3270Connect is MIT.",
  },
  {
    title: "Questions, not navigation",
    body: "Staff who know the question but not the green screen ask in plain English. The agent drives the screens, shows every step, and waits for approval before it changes anything.",
  },
  {
    title: "Your AI, your data",
    body: "Bring your own provider: Copilot, Claude, OpenAI, Google AI, or a self-hosted Ollama model. Nothing leaves the server you run unless you point it somewhere.",
  },
  {
    title: "Load tests without a licence meter",
    body: "Replay a recorded session as many virtual users, with human think-time and staggered starts. Nothing counts the users; your hardware and the host set the ceiling.",
  },
]

export function Value() {
  return (
    <section className="section" id="value">
      <div className="shell">
        <h2 className="h2 max-w-[20ch]">What it is worth to the business</h2>
        <dl className="ledger mt-9">
          {rows.map((r) => (
            <div key={r.title}>
              <dt>{r.title}</dt>
              <dd>{r.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
