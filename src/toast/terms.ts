export interface Term {
  id: string;
  label: string;
  pos: string;
  quote: string;
  href: string;
}

export const TERMS: readonly Term[] = [
  {
    id: "closed-loop",
    label: "closed-loop system",
    pos: "noun",
    quote:
      "an automatic control system in which an operation, process, or mechanism is regulated by feedback",
    href: "https://www.merriam-webster.com/dictionary/closed-loop",
  },
  {
    id: "intent",
    label: "intent",
    pos: "noun, sense 1",
    quote: "a usually clearly formulated or planned intention : aim",
    href: "https://www.merriam-webster.com/dictionary/intent",
  },
  {
    id: "specification",
    label: "specification",
    pos: "noun, sense 2a",
    quote:
      "a detailed precise presentation of something or of a plan or proposal for something",
    href: "https://www.merriam-webster.com/dictionary/specification",
  },
  {
    id: "pipeline",
    label: "pipeline",
    pos: "noun, sense 4",
    quote: "a state of development, preparation, or production",
    href: "https://www.merriam-webster.com/dictionary/pipeline",
  },
  {
    id: "autonomous",
    label: "autonomous",
    pos: "adjective, sense 2",
    quote:
      "able to carry out tasks and adapt to new information without direct human guidance or intervention",
    href: "https://www.merriam-webster.com/dictionary/autonomous",
  },
  {
    id: "verification",
    label: "verification",
    pos: "noun",
    quote: "the act or process of verifying : the state of being verified",
    href: "https://www.merriam-webster.com/dictionary/verification",
  },
  {
    id: "scale",
    label: "scale",
    pos: "noun (3), sense 4b",
    quote: "a distinctive relative size, extent, or degree",
    href: "https://www.merriam-webster.com/dictionary/scale",
  },
];

export function termById(id: string): Term {
  const term = TERMS.find((item) => item.id === id);
  if (term === undefined) {
    throw new Error(`Missing term ${id}`);
  }
  return term;
}
