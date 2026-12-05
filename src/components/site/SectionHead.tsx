import type { ReactNode } from "react"

interface SectionHeadProps {
  title: ReactNode
  lede?: ReactNode
  align?: "left" | "center"
}

export function SectionHead({ title, lede, align = "left" }: SectionHeadProps) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <h2 className="h2">{title}</h2>
      {lede ? <p className="lede mt-4">{lede}</p> : null}
    </div>
  )
}
