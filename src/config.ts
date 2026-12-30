// Everything editorial lives here: what we read, what we track, how the paper is laid out.

export const TIMEZONE = "Asia/Kolkata";
export const SITE_URL = "https://doylefermi-kv.github.io/the-news/";

export type StorySection = "agents" | "sdlc" | "security" | "models" | "voice" | "media";

// In page order. `tab` is the short name in the navigation bar; `days` is how far back a quiet beat may
// reach (anything already printed is skipped, so nothing runs twice); `aim` guides the plan.
export const SECTIONS: Record<StorySection, { title: string; tab: string; days: number; aim: string; brief: string }> = {
  agents: {
    title: "Agent Engineering", tab: "Agents", days: 1, aim: "3-4",
    brief: "Building agents: frameworks, orchestration, MCP and tools, memory and context engineering, evals, observability, reliability, production lessons.",
  },
  sdlc: {
    title: "AI SDLC", tab: "SDLC", days: 2, aim: "2-3",
    brief: "How software gets made with AI: coding agents and editors, spec-driven work, AI code review, testing, CI, team practice, measured productivity, and arguments about all of it.",
  },
  security: {
    title: "AI Security", tab: "Security", days: 1, aim: "3-4",
    brief: "First, AI security: prompt injection, agent and MCP flaws, model theft, attacks on or by AI systems. Then vulnerabilities and supply-chain attacks (npm, PyPI, GitHub Actions) that hit people shipping web and AI software.",
  },
  models: {
    title: "Models", tab: "Models", days: 1, aim: "3-4",
    brief: "The model landscape: new and updated models, open weights, capabilities, credible benchmarks, deprecations, access changes, and research with practical consequences. Company news only when it changes which models people can use or trust. Not executive gossip, funding or stock prices.",
  },
  voice: {
    title: "Voice AI", tab: "Voice", days: 4, aim: "1-3",
    brief: "Speech to text, text to speech, speech-to-speech models, voice agents, telephony and real-time infrastructure, latency, turn-taking, voice cloning and consent.",
  },
  media: {
    title: "Generative Media", tab: "Media", days: 4, aim: "1-3",
    brief: "Image, video, music and 3D generation: models, tools, workflows, rights and provenance, and how studios and products use them.",
  },
};

export const READER =
  "An engineer who builds AI products: agents, voice AI and web apps, mostly in TypeScript. Uses coding agents daily, runs agent frameworks and LLM observability in production, follows new models closely, and cares about security. " +
  "Not interested in browser or CSS platform news, consumer gadgets, celebrity, stock prices or general politics.";

export interface Feed { name: string; url: string; hint: StorySection; cap?: number }

export const FEEDS: Feed[] = [
  // Agent engineering
  { name: "Simon Willison", url: "https://simonwillison.net/atom/everything/", hint: "agents" },
  { name: "Latent Space", url: "https://www.latent.space/feed", hint: "agents" },
  { name: "LangChain", url: "https://www.langchain.com/blog/rss.xml", hint: "agents", cap: 6 },
  { name: "Langfuse", url: "https://langfuse.com/changelog/rss.xml", hint: "agents", cap: 6 },
  { name: "Model Context Protocol", url: "https://blog.modelcontextprotocol.io/index.xml", hint: "agents" },
  { name: "Vercel", url: "https://vercel.com/atom", hint: "agents", cap: 8 },
  { name: "Cloudflare", url: "https://blog.cloudflare.com/rss/", hint: "agents", cap: 6 },
  { name: "Hamel Husain", url: "https://hamel.dev/index.xml", hint: "agents" },
  { name: "Eugene Yan", url: "https://eugeneyan.com/rss/", hint: "agents" },
  { name: "Lobsters", url: "https://lobste.rs/t/ai,security.rss", hint: "agents", cap: 10 },
  // AI SDLC
  { name: "Cursor", url: "https://cursor.com/changelog/rss.xml", hint: "sdlc" },
  { name: "Zed", url: "https://zed.dev/blog.rss", hint: "sdlc" },
  { name: "GitHub Changelog", url: "https://github.blog/changelog/feed/", hint: "sdlc" },
  { name: "GitHub Blog", url: "https://github.blog/feed/", hint: "sdlc" },
  { name: "Sourcegraph", url: "https://sourcegraph.com/blog/rss.xml", hint: "sdlc" },
  { name: "Visual Studio Code", url: "https://code.visualstudio.com/feed.xml", hint: "sdlc" },
  { name: "JetBrains AI", url: "https://blog.jetbrains.com/ai/feed/", hint: "sdlc" },
  { name: "Martin Fowler", url: "https://martinfowler.com/feed.atom", hint: "sdlc" },
  { name: "Armin Ronacher", url: "https://lucumr.pocoo.org/feed.atom", hint: "sdlc" },
  { name: "Addy Osmani", url: "https://addyo.substack.com/feed", hint: "sdlc" },
  { name: "The Pragmatic Engineer", url: "https://newsletter.pragmaticengineer.com/feed", hint: "sdlc" },
  // AI security
  { name: "Embrace The Red", url: "https://embracethered.com/blog/index.xml", hint: "security" },
  { name: "OWASP GenAI", url: "https://genai.owasp.org/feed/", hint: "security" },
  { name: "Unit 42", url: "https://unit42.paloaltonetworks.com/feed/", hint: "security" },
  { name: "Socket", url: "https://socket.dev/api/blog/feed.atom", hint: "security" },
  { name: "StepSecurity", url: "https://www.stepsecurity.io/blog/rss.xml", hint: "security" },
  { name: "Aikido", url: "https://www.aikido.dev/blog/rss.xml", hint: "security" },
  { name: "Snyk", url: "https://snyk.io/blog/feed/", hint: "security" },
  { name: "Wiz", url: "https://www.wiz.io/feed/rss.xml", hint: "security" },
  { name: "Semgrep", url: "https://semgrep.dev/blog/rss", hint: "security" },
  { name: "Trail of Bits", url: "https://blog.trailofbits.com/feed/", hint: "security" },
  { name: "Krebs on Security", url: "https://krebsonsecurity.com/feed/", hint: "security" },
  { name: "BleepingComputer", url: "https://www.bleepingcomputer.com/feed/", hint: "security" },
  { name: "The Hacker News", url: "https://feeds.feedburner.com/TheHackersNews", hint: "security" },
  // Models
  { name: "OpenAI", url: "https://openai.com/news/rss.xml", hint: "models", cap: 8 },
  { name: "Google AI", url: "https://blog.google/technology/ai/rss/", hint: "models" },
  { name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml", hint: "models" },
  { name: "Mistral", url: "https://mistral.ai/rss.xml", hint: "models" },
  { name: "Together AI", url: "https://www.together.ai/blog/rss.xml", hint: "models" },
  { name: "Hugging Face", url: "https://huggingface.co/blog/feed.xml", hint: "models" },
  { name: "Epoch AI", url: "https://epochai.substack.com/feed", hint: "models" },
  { name: "Interconnects", url: "https://www.interconnects.ai/feed", hint: "models" },
  { name: "The Decoder", url: "https://the-decoder.com/feed/", hint: "models" },
  { name: "MarkTechPost", url: "https://www.marktechpost.com/feed/", hint: "models", cap: 6 },
  { name: "TechCrunch", url: "https://techcrunch.com/category/artificial-intelligence/feed/", hint: "models" },
  { name: "Ars Technica", url: "https://arstechnica.com/ai/feed/", hint: "models" },
  { name: "The Verge", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", hint: "models" },
  // Voice AI
  { name: "ElevenLabs", url: "https://elevenlabs.io/blog/rss.xml", hint: "voice", cap: 6 },
  { name: "Daily", url: "https://www.daily.co/blog/rss/", hint: "voice" },
  { name: "webrtcHacks", url: "https://webrtchacks.com/feed/", hint: "voice" },
  { name: "BlogGeek.me", url: "https://bloggeek.me/feed/", hint: "voice" },
  // Generative media
  { name: "ComfyUI", url: "https://blog.comfy.org/feed", hint: "media" },
  { name: "fal", url: "https://blog.fal.ai/rss/", hint: "media" },
  { name: "Replicate", url: "https://replicate.com/blog/rss", hint: "media" },
  { name: "CineD", url: "https://www.cined.com/feed/", hint: "media", cap: 6 },
];

/** Quieter beats get their own Hacker News searches, at a lower bar than the front page. */
export const HN_SEARCHES: { query: string; hint: StorySection }[] = [
  { query: "voice", hint: "voice" }, { query: "speech", hint: "voice" }, { query: "TTS", hint: "voice" },
  { query: "video generation", hint: "media" }, { query: "text-to-video", hint: "media" }, { query: "image model", hint: "media" }, { query: "diffusion", hint: "media" },
];

/** Hugging Face tasks we watch for new open models. */
export const HF_TASKS: { task: string; kind: string; hint: StorySection }[] = [
  { task: "text-to-speech", kind: "Speech", hint: "voice" },
  { task: "automatic-speech-recognition", kind: "Transcription", hint: "voice" },
  { task: "audio-to-audio", kind: "Audio", hint: "voice" },
  { task: "text-to-image", kind: "Image", hint: "media" },
  { task: "image-to-image", kind: "Image", hint: "media" },
  { task: "text-to-video", kind: "Video", hint: "media" },
  { task: "image-to-video", kind: "Video", hint: "media" },
  { task: "text-to-audio", kind: "Music & sound", hint: "media" },
];

export interface Project { name: string; repo: string; group: string; tag: RegExp }

// `tag` picks the product's own releases out of monorepos that tag every package.
export const PROJECTS: Project[] = [
  { name: "Orca", repo: "stablyai/orca", group: "Coding agents", tag: /^v\d/ },
  { name: "Claude Code", repo: "anthropics/claude-code", group: "Coding agents", tag: /^v\d/ },
  { name: "Codex CLI", repo: "openai/codex", group: "Coding agents", tag: /^rust-v\d+\.\d+\.\d+$/ },
  { name: "OpenCode", repo: "anomalyco/opencode", group: "Coding agents", tag: /^v\d/ },
  { name: "Cline", repo: "cline/cline", group: "Coding agents", tag: /^v\d/ },
  { name: "Gemini CLI", repo: "google-gemini/gemini-cli", group: "Coding agents", tag: /^v\d+\.\d+\.\d+$/ },
  { name: "Mastra", repo: "mastra-ai/mastra", group: "Agent frameworks", tag: /^@mastra\/core@/ },
  { name: "Vercel AI SDK", repo: "vercel/ai", group: "Agent frameworks", tag: /^ai@/ },
  { name: "LangGraph.js", repo: "langchain-ai/langgraphjs", group: "Agent frameworks", tag: /^@langchain\/langgraph@/ },
  { name: "LangGraph", repo: "langchain-ai/langgraph", group: "Agent frameworks", tag: /^\d+\.\d+/ },
  { name: "Pydantic AI", repo: "pydantic/pydantic-ai", group: "Agent frameworks", tag: /^v\d/ },
  { name: "CrewAI", repo: "crewAIInc/crewAI", group: "Agent frameworks", tag: /^v?\d/ },
  { name: "OpenAI Agents JS", repo: "openai/openai-agents-js", group: "Agent frameworks", tag: /^@openai\/agents@/ },
  { name: "Claude Agent SDK", repo: "anthropics/claude-agent-sdk-typescript", group: "Agent frameworks", tag: /^v\d/ },
  { name: "MCP TypeScript SDK", repo: "modelcontextprotocol/typescript-sdk", group: "Agent frameworks", tag: /^v?\d/ },
  { name: "Langfuse", repo: "langfuse/langfuse", group: "Observability & evals", tag: /^v\d/ },
  { name: "Phoenix", repo: "Arize-ai/phoenix", group: "Observability & evals", tag: /^arize-phoenix-v\d/ },
  { name: "Promptfoo", repo: "promptfoo/promptfoo", group: "Observability & evals", tag: /^v?\d/ },
  { name: "LiteLLM", repo: "BerriAI/litellm", group: "Runtime & infrastructure", tag: /^v\d+\.\d+\.\d+$/ },
  { name: "Stagehand", repo: "browserbase/stagehand", group: "Runtime & infrastructure", tag: /^@browserbasehq\/stagehand@/ },
  { name: "Browser Use", repo: "browser-use/browser-use", group: "Runtime & infrastructure", tag: /^v?\d/ },
  { name: "E2B", repo: "e2b-dev/E2B", group: "Runtime & infrastructure", tag: /^e2b@/ },
  { name: "Inngest", repo: "inngest/inngest", group: "Runtime & infrastructure", tag: /^v\d/ },
  { name: "Temporal", repo: "temporalio/temporal", group: "Runtime & infrastructure", tag: /^v\d/ },
  { name: "LiveKit Agents", repo: "livekit/agents", group: "Voice", tag: /^livekit-agents@/ },
  { name: "LiveKit Agents JS", repo: "livekit/agents-js", group: "Voice", tag: /^@livekit\/agents@/ },
  { name: "Pipecat", repo: "pipecat-ai/pipecat", group: "Voice", tag: /^v\d/ },
  { name: "ElevenLabs JS", repo: "elevenlabs/elevenlabs-js", group: "Voice", tag: /^v\d/ },
  { name: "ComfyUI", repo: "Comfy-Org/ComfyUI", group: "Generative media", tag: /^v\d/ },
  { name: "Diffusers", repo: "huggingface/diffusers", group: "Generative media", tag: /^v\d/ },
  { name: "Remotion", repo: "remotion-dev/remotion", group: "Generative media", tag: /^v\d/ },
];

/** General news, on the web and in the EPUB but not in the PDF, which goes to a work channel. Two places share a page. */
export const PLACE_PAGES = [
  { slug: "kerala", title: "Kochi and Kerala", tab: "Kerala", places: ["Kochi", "Kerala"] },
  { slug: "world", title: "India and World", tab: "World", places: ["India", "World"] },
];
export const PLACE_READER = "An engineer living in Kakkanad, Kochi, Kerala, India, who wants to know what is going on without spending long on it.";
/** Nearest first: a story that two places want goes to the nearer one. */
export const PLACES: { name: string; near?: RegExp; want: string; feeds: { name: string; url: string }[] }[] = [
  {
    name: "Kochi",
    near: /kakkanad|infopark|thrikkakara|smart ?city|edappally|palarivattom|vyttila|seaport.airport|kizhakkambalam/i,
    want: "Kochi and Ernakulam district only. Anything marked NEAR HOME goes first if it matters. Then what changes daily life in the city: transport, roads, water, power, waste, health, weather, civic decisions, jobs, new places, events worth going to. Leave out statewide stories and other districts.",
    feeds: [
      { name: "The Hindu", url: "https://www.thehindu.com/news/cities/Kochi/feeder/default.rss" },
      { name: "The New Indian Express", url: "https://www.newindianexpress.com/cities/kochi/rssfeed" },
    ],
  },
  {
    name: "Kerala",
    want: "What matters across Kerala: government decisions, economy and jobs, health, weather, education, infrastructure, environment. Not stories that only concern Kochi.",
    feeds: [
      { name: "The Hindu", url: "https://www.thehindu.com/news/national/kerala/feeder/default.rss" },
      { name: "Onmanorama", url: "https://www.onmanorama.com/news/kerala.feeds.onmrss.xml" },
      { name: "Mathrubhumi", url: "https://english.mathrubhumi.com/rss" },
    ],
  },
  {
    name: "India",
    want: "What matters across India: policy, courts, economy, science, security, foreign affairs. Not incidents in a single city, and not stories only about Kerala.",
    feeds: [
      { name: "The Hindu", url: "https://www.thehindu.com/news/national/feeder/default.rss" },
      { name: "Hindustan Times", url: "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml" },
      { name: "BBC", url: "https://feeds.bbci.co.uk/news/world/asia/india/rss.xml" },
    ],
  },
  {
    name: "World",
    want: "The events an informed person anywhere should know about today, from different regions. Not stories mainly about India.",
    feeds: [
      { name: "BBC", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
      { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
      { name: "The Hindu", url: "https://www.thehindu.com/news/international/feeder/default.rss" },
    ],
  },
];
