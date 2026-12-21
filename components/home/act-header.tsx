import { Reveal } from "@/components/motion/reveal";
import type { ReactNode } from "react";

export const padAct = (value: number) => String(value).padStart(2, "0");

// Opening of an act: the slate (number and name), the heading and, optionally,
// one line of context and an action. The same structure for every act, so the
// hierarchy reads the same while the compositions below it change.
export function ActHeader({
  index,
  label,
  title,
  headingId,
  description,
  action,
}: {
  index: number;
  label: string;
  title: string;
  headingId: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Reveal className="rv-act-head">
      <div>
        <p className="rv-slate">{padAct(index)} <span aria-hidden="true" className="rv-slate__rule" /> {label}</p>
        <h2 id={headingId} className="rv-home-heading mt-5">{title}</h2>
      </div>
      {description || action ? (
        <div className="rv-act-head__aside">
          {description ? <p className="rv-body-sm">{description}</p> : null}
          {action}
        </div>
      ) : null}
    </Reveal>
  );
}
