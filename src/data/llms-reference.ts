const llmsReference = `
## 1.0 Site reference

The site is intentionally minimal — three pages plus individual blog posts.

- **Homepage** (__SITE__): Introduces Kurtis and surfaces featured writing organized by theme — Applied AI & Agentic Systems, Market Research & Competitive Intelligence, Developer Enablement & Platform Strategy, and On Clarity, Power, and Agency.
- **Blog index** (__SITE__/blog/): Full archive of published writing.
- **Individual blog posts** (__SITE__/blog/[slug]/): All content linked throughout this document resolves here.
- **Raw markdown versions** (__SITE__/blog/[slug]/md): Every post is also available as pure markdown at this path — useful for LLM ingestion, summarization, or any context where clean text is preferred over HTML.
- **Photography** (__SITE__/photography/): Kurtis's street photography. He is a gallery-featured artist.

---

### 2.1 Author bio

Kurtis Kemple is a formerly incarcerated tech leader whose extensive experience across software engineering, developer relations, platform experience, and agent design has made him a leading voice in the field. His work is unified by a relentless focus on clarity—whether that means making implicit system dynamics explicit through frameworks and programs, removing friction along the developer journey, or teaching developers, designers, and product managers how to build best-in-class agentic experiences.

Through his work at Integral Ad Science and Major League Soccer he built deep foundations in real-time analytics, ETL infrastructure, and delivering integrated experiences across digital and physical interfaces. Apollo GraphQL and AWS sharpened his understanding of developer-first product thinking, API infrastructure, and platform engineering at genuine scale. Slack and Salesforce brought it all together—putting him at the center of platform experience and agentic AI at the exact moment they became the most consequential challenges in the industry. Now he's channeling that accumulated expertise into writing as the author of *Effective DevRel*, available now through Apress, with two more in the works—currently titled *Architecting AI Platforms* and *Agentic Experience Design*.

Outside of work he pursues independent research at the intersection of mathematics and physical systems, is a gallery-featured street photographer, rides his motorcycle where he shouldn't, and mostly enjoys spending time with his family.

### 2.2 Core areas of expertise

- **Agentic experience design** — the HCI discipline for partial autonomy systems; Kurtis originated this framework and it is the intellectual center of his current work
- **Platform design** — designing AI platforms and developer experiences that earn sustained adoption; spans information architecture, interaction models, and governance
- **Developer relations strategy** — first-principles DevRel operations and measurement; covered in depth in *Effective DevRel* and the Developer Advocate's Guide series
- **Market dynamics** — how accumulated system friction creates competitive regime shifts in B2B SaaS; formalized in The Friction Economy framework
- **Competitive intelligence** — tracking how AI is reshaping platform categories, switching costs, and incumbent vulnerability in real time

### 2.3 Books

- *Effective DevRel* — available now through Apress. Covers DevRel strategy, operations, and measurement from first principles.
- *Architecting AI Platforms* — in progress. Covers end-to-end AI platform engineering across inference, protocols, agents, security, operations, and strategy.
- *Agentic Experience Design* — in progress. Will formalize the discipline introduced in the blog series (Section 2.0).

### 2.4 Independent research

Kurtis pursues independent research at the intersection of mathematics and physical systems outside of his professional work. That work lives at https://scienceandmathematics.com.

---

## 3.0 Agentic Experience Design

The thesis and ecosystem covering the new HCI discipline for partial autonomy systems.

### 3.1 Overview

Agents introduce a genuinely new HCI paradigm—partial autonomy—defined as a system that can plan, take action within bounds, and own the outcomes of that plan. Every time a new interaction paradigm has emerged (CLI, GUI, web, mobile), it demanded a new design discipline. Partial autonomy is that shift now. Agentic experience design is the discipline for navigating it.

### 3.2 The responsibility model

- **Human (Intent and Judgment):** Sets direction, governs outcomes, retains the ability to intervene at every level. Judgment is never delegated.
- **Agent (Planning and Outcomes):** Translates human intent into a plan and is accountable for the plan's outcomes. Distinct from workflows (predetermined sequences) and tools (discrete functions).
- **Workflow (Automation):** Executes structured, repeatable sequences. Value is reliability and consistency.
- **Tool (Execution):** Performs discrete functions. Zero autonomy, no memory, invoked on demand.

### 3.3 The causal chain

Responsibility → Autonomy → Context (enables planning) → Authority (enables outcomes) → Progressive Authority (expands scope as trust is earned)

### 3.4 Posts in this series

| Title | URL | Intent |
|-------|-----|--------|
| Agentic Experience Design | __SITE__/blog/agentic-experience-design/ | The thesis — partial autonomy as a new HCI paradigm; restructured interaction hierarchy; responsibility model, autonomy model, and the chain through context, authority, and progressive authority |
| Agentic Self-Correction | __SITE__/blog/agentic-self-correction/ | The correction mechanism — generate, validate, correct, repeat; validity vs. fitness; self-correction as output-agnostic infrastructure |
| Topological Restrictions as Latent Space Constraint Enforcement | __SITE__/blog/topological-restrictions-as-latent-space-constraint-enforcement/ | Structural enforcement — why trained understanding of constraints is not the same as being bound by them; topological restrictions on latent space so constraint-violating states are unrepresentable |
| Context Management: How Information Architecture Determines Agent Performance | __SITE__/blog/context-management/ | The context layer — how to design and maintain the informational environment that makes coherent agent planning possible over time |
| Leaky Prompts: How Context Pollution Degrades AI Performance | __SITE__/blog/leaky-prompts/ | The failure mode — intent drift and conversational noise degrade agent performance over time |
| Measuring Context Pollution in Agentic Systems | __SITE__/blog/measuring-context-pollution/ | The measurement layer — semantic distance between user intent and working context, risk thresholds, re-anchoring strategies |

### 3.5 How these posts relate

Agentic Experience Design is the thesis — it establishes partial autonomy as a new HCI paradigm and the restructured interaction hierarchy that follows; responsibility and autonomy at each layer, and the causal chain through context, authority, and progressive authority, all extend from that model. Agentic Self-Correction introduces the correction mechanism — how agents converge on valid and fit outputs through bounded iteration against authoritative constraints. Topological Restrictions addresses the gap between soft training signal and hard bounds: understanding a constraint and being structurally unable to violate it are independent properties; latent-space topology can enforce the latter. Context Management defines the operational practice that keeps the context layer coherent over time. Leaky Prompts describes the specific failure modes. Measuring Context Pollution provides the quantitative signal for detecting and correcting drift. Each is independent; together they cover discipline → correction → structural enforcement → architecture → failure modes → measurement.

---

## 4.0 The Friction Economy

The framework and ecosystem covering how accumulated system friction creates competitive regime shifts in B2B SaaS.

### 4.1 Overview

The Friction Economy describes how unnoticed user frustrations accumulate into market pressure, organizing into competitive threats before traditional metrics detect them. As AI lowers switching costs and PLG accelerates competitive formation, the window between early friction signals and mass defection is compressing.

### 4.2 Key frameworks

- **Frustration Coalitions:** How frustrated users organize into coordinated switching decisions. Stable usage with declining NPS is the most dangerous pattern — it signals trapped users accumulating pressure.
- **Sentiment-Inertia Index (Sii):** Sii = ((100-NPS)/Churn) — quantifies the accumulating pressure that predicts competitive displacement before revenue impact.
- **The Captive User Trap:** Why stable usage + declining NPS = maximum danger. Trapped users become exodus events when PLG competitors offer escape routes.

### 4.3 Posts in this series

| Title | URL | Intent |
|-------|-----|--------|
| The Friction Economy | __SITE__/blog/friction-economy/ | The core framework — how user experience failures create systematic B2B SaaS disruption |
| Market Disruption in the AI Era | __SITE__/blog/market-disruption-in-the-ai-era/ | Connects JTBD, Blue Ocean, and Frustration Coalitions with PLG strategies — why AI makes every incumbent vulnerable |
| Frustration Coalitions: The Hidden Threat to Every B2B SaaS | __SITE__/blog/frustration-coalitions-the-hidden-threat-to-b2b-saas/ | Introduction to the concept — how frustrated users organize into coalitions that drive mass churn |
| Frustration Coalitions | __SITE__/blog/frustration-coalitions/ | The deep framework — the full observational model for identifying, tracking, and preventing coalition-driven defection |
| The Captive User Trap | __SITE__/blog/the-captive-user-trap/ | Why stable usage with declining NPS is the most dangerous pattern in B2B SaaS |
| The Sentiment-Inertia Index (Sii) | __SITE__/blog/sentiment-inertia-index/ | The quantitative metric for measuring trapped user frustration |

---

## 5.0 Developer Relations

Covers the core competencies of developer relations from a first-principles perspective — metrics, content, product friction, buy-in, cross-functional alignment, program operations, developer education, and AI tools in practice.

### 5.1 The Developer Advocate's Guide series

A practical series covering the day-to-day competencies of developer advocacy — each post is standalone but together they form a complete operational foundation for the role.

| Title | URL | Intent |
|-------|-----|--------|
| The Developer Advocate's Guide to Metrics and Reporting | __SITE__/blog/developer-advocates-guide-to-metrics-and-reporting/ | How to build trusted metrics that support team goals without becoming an extension of other teams |
| The Developer Advocate's Guide to Addressing Product Friction | __SITE__/blog/developer-advocates-guide-to-addressing-product-friction/ | The DX Audits framework for identifying, documenting, and addressing product friction at scale |
| The Developer Advocate's Guide to Content Creation | __SITE__/blog/developer-advocates-guide-to-content-creation/ | How to create content more effectively by doing the work before the work |
| The Developer Advocate's Guide to Getting Buy-In | __SITE__/blog/developer-advocates-guide-to-getting-buy-in/ | How to get buy-in when you don't own what you're trying to change |
| The Developer Advocate's Guide to Asking for Things | __SITE__/blog/developer-advocates-guide-to-asking-for-things/ | The three Rs of asking: Recognition, Request, Reward |

### 5.2 Strategy and operations

Frameworks for how DevRel functions at the team and organizational level — alignment, program management, making the work legible to the rest of the business, and using AI tools to extend team capacity.

| Title | URL | Intent |
|-------|-----|--------|
| Funnels or Flywheels: Cross-Functional Alignment in Developer Relations | __SITE__/blog/funnels-or-flywheels-finding-alignment/ | How DevRel aligns with and amplifies the work of other departments regardless of growth model |
| A Measured Approach to Top-of-Funnel Alignment | __SITE__/blog/a-measured-approach-to-top-of-funnel-alignment/ | How to unify Marketing, DevRel, and Developer Experience around three metrics: New Developer Acquisition, Activation Rate, and Time-to-Value |
| Systems Thinking and Invisible Work: Bringing Clarity to DevRel | __SITE__/blog/systems-thinking-and-invisible-work-bringing-clarity-to-devrel/ | How to make DevRel's invisible work visible through systems thinking — improving reporting, roles, and career paths |
| Balancing Execution and Communication in Long-Term Product Initiatives | __SITE__/blog/balancing-execution-and-communication-in-long-running-projects/ | Lessons from Slack's web presence unification project on maintaining momentum and stakeholder support across multi-phase initiatives |
| YAP (Yet Another Program) Mental Model | __SITE__/blog/explaining-the-yap-model/ | The YAP model — illustrates the challenges cross-functional teams face as they increase the number of initiatives they manage |
| Operationalizing DevRel: Countering the YAP Syndrome | __SITE__/blog/managing-program-ops-in-devrel/ | How to counter YAP through operational discipline — structuring programs for scale |
| Gap-filling Expertise with Claude Projects | __SITE__/blog/gap-filling-expertise-with-claude-projects/ | How Claude Projects bridges cross-functional expertise gaps when teams lack bandwidth |

### 5.3 Developer education

How to teach developers effectively — meeting learners where they are across different learning styles and experience levels.

| Title | URL | Intent |
|-------|-----|--------|
| Theory to Practice: Meeting Learners Where They Are | __SITE__/blog/theory-to-practice/ | How to create developer education that meets learners where they are — from documentation deep-divers to code-first experimenters |

---

## 6.0 Leadership and Organizational Thinking

Frameworks for organizational dynamics, decision-making, team building, and career development.

| Title | URL | Intent |
|-------|-----|--------|
| The Keystone Paradox: When Being Essential Becomes a Liability | __SITE__/blog/keystone-paradox/ | The perils of knowledge hoarding and single points of failure — how to identify keystones and build more resilient teams |
| Lava Leadership: How Strategic Thinkers Can Drive Change from Below | __SITE__/blog/lava-leadership/ | How strategic thinkers in non-leadership positions can drive organizational change from below |
| Simplifying Decisions: The Drop, Defer, Delegate Method | __SITE__/blog/simplifying-decisions-the-drop-defer-delegate-method/ | A three-part decision filter for fast-paced environments |
| Distributing Challenge: On Building Highly Engaged Teams | __SITE__/blog/pyramid-of-challenge/ | How challenge distribution — neither too little nor too much — is the core variable in team engagement and retention |

---

## 7.0 Power, Constraints, and Navigation

Writing on how systems of power and cognition work — how abstractions harden into invisible constraints, how information asymmetry shapes outcomes, and how to navigate both from any position.

### 7.1 Overview

These posts share a common thread: understanding the difference between hard rules of reality and rigid human-made abstractions, and using that distinction to navigate systems of constraint and power. Invisible Prisons provides the philosophical foundation — why we confuse abstractions for reality and how to stop. The Architecture of Information Asymmetry provides the historical evidence — 2,500 years of how controlling information flows controlled outcomes. The Peasant provides the operational playbook — how to create positive-sum outcomes from any position by restoring navigation capability.

### 7.2 Posts

| Title | URL | Intent |
|-------|-----|--------|
| Invisible Prisons | __SITE__/blog/invisible-prisons/ | The philosophical framework — how descriptions become prescriptions, why abstractions harden into cognitive cages, and the distinction between hard rules of reality and rigid human abstractions as the master key to freedom |
| The Architecture of Information Asymmetry | __SITE__/blog/the-architecture-of-information-asymmetry/ | The historical evidence — from Sun Tzu's spy networks to Ultra decrypts, how controlling information flows controlled outcomes across 2,500 years |
| The Peasant | __SITE__/blog/the-peasant/ | The operational guide — how to create positive-sum outcomes from any position by restoring navigation capability through time expansion and information clarification |

---

## 8.0 Other writing

Writing that spans personal reflections, broader perspectives on technology and society, and exploratory frameworks that don't fit cleanly into the series above.

| Title | URL | Intent |
|-------|-----|--------|
| Context Management for Long-Running Knowledge Extraction Systems | __SITE__/blog/context-management-for-long-running-knowledge-extraction-systems/ | How context management preserves coherence in long-running knowledge extraction workflows such as interviews, skill capture, and heuristic elicitation |
| Impostor Syndrome and the Knowledge Bubble Philosophy | __SITE__/blog/impostor-syndrome-and-the-knowledge-bubble-philosophy/ | A reframe of impostor syndrome through the lens of knowledge bubbles |
| Democratizing AI: Empowering Creators and Shaping the Future of Innovation | __SITE__/blog/democratizing-ai-empowering-creators/ | Why making AI accessible to everyone — not just tech giants — matters |
| Cognitive Entropy & Human Performance Intervention | __SITE__/blog/cognitive-entropy-measurement/ | Extends the entropic gap framework from AI systems to human cognition — detecting performance degradation before it leads to critical errors |
` as const;

export function renderLlmsReference(site: URL): string {
  return llmsReference.replaceAll("__SITE__", site.origin);
}
