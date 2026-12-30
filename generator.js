// One interface, two providers: generate(kind, brief, channel, variant) -> fields
const hooks = ['Join us', 'Save your seat', 'Meet our faculty'];

const ads = {
  google: (b, hook, when) => ({ headline: `${hook}: ${b.program}`.slice(0, 30), description: `${b.eventType} on ${when}. Register free.`.slice(0, 90) }),
  linkedin: (b, hook, when) => ({ headline: `${b.program}: advance your career`.slice(0, 70), description: `${hook} on ${when}. Build leadership skills with our faculty.`.slice(0, 150) }),
  meta: (b, hook, when) => ({ headline: `${hook}: ${b.program}`.slice(0, 40), primaryText: `Work and study? Explore it on ${when}.`.slice(0, 125), cta: 'Sign up' }),
  email: (b, hook, when) => ({ subject: `You're invited: ${b.title}`.slice(0, 60), body: `Hello, ${hook.toLowerCase()} for our ${b.program} ${b.eventType} on ${when}.`.slice(0, 500), cta: 'Reserve my place' }),
  retargeting: (b, hook) => ({ headline: `Still curious? ${hook}`.slice(0, 40), description: `Come back and register for ${b.title}.`.slice(0, 125) }),
  organic: (b, hook, when) => ({ headline: `${hook}: ${b.title}`.slice(0, 70), description: `Our community is invited on ${when}. Share with a colleague.`.slice(0, 280) }),
};

const template = {
  async generate(kind, b, channel, v) {
    const hook = hooks[v % hooks.length];
    const when = String(b.dateTime).replace('T', ' at ');
    if (kind === 'ad') return ads[channel](b, hook, when);
    if (kind === 'landing') return {
      headline: b.title, dateTime: when, program: b.program,
      description: `${hook} for our ${b.eventType} at Connected University. Meet faculty and ask questions.`,
      button: 'Register',
    };
    return { title: `Register for ${b.title}`, fields: 'Full name, Email, Phone (optional)', emailConsent: true };
  },
};

// Optional: any OpenAI-compatible endpoint. Falls back to templates on failure.
const llm = {
  async generate(kind, b, channel, v) {
    const base = await template.generate(kind, b, channel, v);
    if (kind === 'form') return base;
    try {
      const res = await fetch(process.env.LLM_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.LLM_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: process.env.LLM_MODEL, messages: [{ role: 'user', content:
          `Rewrite this ${channel} copy (variant ${v}). Promise no admission or outcomes. Reply only with JSON using the same keys: ${JSON.stringify(base)}` }] }),
        signal: AbortSignal.timeout(8000),
      });
      const data = await res.json();
      const out = JSON.parse(data.choices[0].message.content);
      return Object.fromEntries(Object.keys(base).map((k) => [k, String(out[k] ?? base[k])]));
    } catch {
      return base;
    }
  },
};

module.exports = process.env.LLM_API_KEY ? llm : template;
