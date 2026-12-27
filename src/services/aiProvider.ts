import type {
  AIProviderConfig,
  AgencySettings,
  AgentConfig,
  ChatMessage,
  GrowthEntry,
  ReelProject,
  ResponseSource,
  TaskItem,
} from '../types/agency';

export interface AgentReplyRequest {
  agent: AgentConfig;
  userMessage: string;
  history: ChatMessage[];
  settings: AgencySettings;
  project?: ReelProject | null;
  allTasks: TaskItem[];
  allProjects: ReelProject[];
  growthEntries: GrowthEntry[];
  attachmentSummary?: string;
  isGroupRoom?: boolean;
}

export interface AgentReplyResult {
  text: string;
  source: ResponseSource;
  providerLabel?: string;
  error?: string;
}

function buildContextSummary(
  agent: AgentConfig,
  project: ReelProject | null | undefined,
  allTasks: TaskItem[],
  allProjects: ReelProject[],
  growthEntries: GrowthEntry[],
  settings: AgencySettings
): string {
  const myTasks = allTasks.filter((t) => t.assignedAgentId === agent.id && t.status !== 'Completed');
  const pendingAll = allTasks.filter((t) => t.status !== 'Completed');

  const lines: string[] = [
    `Agency: ${settings.agencyName} | Owner: ${settings.ownerName}`,
    `Default Niche: ${settings.defaultNiche} | Audience: ${settings.targetAudience}`,
    `Active Projects: ${allProjects.length} | Open Tasks (Team): ${pendingAll.length} | Your Open Tasks: ${myTasks.length}`,
  ];

  if (project) {
    lines.push(
      `Focused Project: ${project.code} — "${project.title}"`,
      `Goal: ${project.goal}`,
      `Reference URL: ${project.referenceUrl || 'None'}`,
      `Reference Notes: ${project.referenceNotes || 'None'}`,
      `Scenes Count: ${project.scenes.length} | Script Versions: ${project.scriptVersions.length} | Final Rendered: ${project.finalVideoRendered ? 'YES' : 'NO'}`
    );
    if (project.researchReport) {
      lines.push(`Research Excerpt: ${project.researchReport.slice(0, 500)}`);
    }
    const latestScript = project.scriptVersions[project.scriptVersions.length - 1];
    if (latestScript) {
      lines.push(`Latest Script (${latestScript.status}): Hook="${latestScript.hook}"`);
    }
  }

  if (agent.id === 'growth') {
    lines.push(
      growthEntries.length === 0
        ? 'Growth Data: ZERO metrics logged yet. Do NOT invent numbers.'
        : `Growth Data: ${growthEntries.length} Reel entries logged. Total views=${growthEntries.reduce((a, g) => a + g.views, 0)}, total saves=${growthEntries.reduce((a, g) => a + g.saves, 0)}.`
    );
  }

  return lines.join('\n');
}

export function getActiveProvider(settings: AgencySettings): AIProviderConfig | null {
  const p = settings.providers.find((x) => x.id === settings.activeProviderId);
  if (!p || !p.enabled) return null;
  if (p.id !== 'ollama' && !p.apiKey.trim()) return null;
  if (!p.baseUrl.trim() || !p.model.trim()) return null;
  return p;
}

export async function listAvailableGeminiModels(provider: AIProviderConfig): Promise<string[]> {
  const base = provider.baseUrl.replace(/\/$/, '');
  const key = encodeURIComponent(provider.apiKey.trim());
  const res = await fetch(`${base}/models?key=${key}`);
  if (!res.ok) {
    throw new Error(`ListModels HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    models?: { name?: string; supportedGenerationMethods?: string[] }[];
  };
  const valid = (data.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => (m.name ?? '').replace(/^models\//, ''))
    .filter(
      (n) =>
        n.startsWith('gemini-') &&
        !/embedding|imagen|veo|tts|live|audio|image|robotics|computer-use|aqa|lyria/i.test(n)
    );

  // Rank fastest/newest general flash & lite models first for free-tier friendliness
  const rank = (name: string): number => {
    if (name === 'gemini-3.5-flash-lite') return 100;
    if (name === 'gemini-3.8-flash') return 95;
    if (name === 'gemini-2.5-flash-lite') return 92;
    if (name === 'gemini-2.5-flash') return 88;
    if (name === 'gemini-2.0-flash') return 80;
    if (/flash-lite/i.test(name)) return 75;
    if (/flash/i.test(name) && !/preview|exp/i.test(name)) return 70;
    if (/flash/i.test(name)) return 60;
    if (/pro/i.test(name) && !/preview|exp/i.test(name)) return 50;
    return 10;
  };

  return Array.from(new Set(valid)).sort((a, b) => rank(b) - rank(a));
}

const FALLBACK_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
];

let cachedHealthyGeminiModel: string | null = null;

async function callGeminiOnce(
  provider: AIProviderConfig,
  modelName: string,
  systemPrompt: string,
  history: ChatMessage[],
  userPrompt: string,
  maxOutputTokens = 700,
  timeoutMs = 7000
): Promise<{ ok: true; text: string } | { ok: false; status: number; errText: string }> {
  const url = `${provider.baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(
    modelName
  )}:generateContent?key=${encodeURIComponent(provider.apiKey.trim())}`;

  const contents = [
    ...history
      .filter((m) => m.sender !== 'system')
      .slice(-6)
      .map((m) => ({
        role: m.sender === 'owner' ? 'user' : 'model',
        parts: [{ text: m.text }],
      })),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.72, maxOutputTokens },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, status: res.status, errText: errText.slice(0, 260) || res.statusText };
    }
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const out = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!out) return { ok: false, status: 502, errText: 'Empty response from Gemini.' };
    return { ok: true, text: out.trim() };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, status: 504, errText: 'Request timed out — server slow' };
    }
    return { ok: false, status: 0, errText: err instanceof Error ? err.message : 'Network error' };
  } finally {
    window.clearTimeout(timer);
  }
}

async function callGemini(
  provider: AIProviderConfig,
  systemPrompt: string,
  history: ChatMessage[],
  userPrompt: string,
  isFastChat = false
): Promise<{ text: string; usedModel: string }> {
  const configured = provider.model.trim();
  const primary = cachedHealthyGeminiModel || configured;
  const maxTokens = isFastChat ? 260 : 1024;
  const timeoutMs = isFastChat ? 6500 : 14000;

  const first = await callGeminiOnce(provider, primary, systemPrompt, history, userPrompt, maxTokens, timeoutMs);
  if (first.ok) {
    cachedHealthyGeminiModel = primary;
    return { text: first.text, usedModel: primary };
  }

  // Auto-heal HTTP 404 (retired), 429 (quota spike), 503 (high demand), or 504 (slow timeout)
  if (first.status === 404 || first.status === 429 || first.status === 503 || first.status === 504) {
    const discovered =
      first.status === 404
        ? await listAvailableGeminiModels(provider).catch(() => FALLBACK_GEMINI_MODELS)
        : FALLBACK_GEMINI_MODELS;

    const retryList = Array.from(new Set([configured, ...discovered])).filter((m) => m && m !== primary);
    for (const alt of retryList.slice(0, 3)) {
      const retry = await callGeminiOnce(provider, alt, systemPrompt, history, userPrompt, maxTokens, isFastChat ? 5500 : 12000);
      if (retry.ok) {
        cachedHealthyGeminiModel = alt;
        return { text: retry.text, usedModel: alt };
      }
    }

    if (first.status === 503 || first.status === 504) {
      throw new Error('Gemini servers abhi high-demand/busy hain (503). Kuch second baad phir try kijiye.');
    }
    if (first.status === 429) {
      throw new Error('Gemini free-tier limit thodi der ke liye full hai (429). 30–60 sec baad retry karein.');
    }
    const hint = discovered.length > 0 ? ` Available: ${discovered.slice(0, 4).join(', ')}` : '';
    throw new Error(`Gemini model "${configured}" not found (404).${hint}`);
  }

  if (first.status === 401 || first.status === 403) {
    throw new Error('Gemini API key invalid ya unauthorized hai. Owner Settings mein nayi key lagaiye.');
  }

  throw new Error(`Gemini HTTP ${first.status}: ${first.errText.replace(/\{[\s\S]*\}/, '').trim() || 'Server unavailable'}`);
}

async function callOpenAICompatible(
  provider: AIProviderConfig,
  systemPrompt: string,
  history: ChatMessage[],
  userPrompt: string
): Promise<string> {
  const url = `${provider.baseUrl.replace(/\/$/, '')}/chat/completions`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (provider.apiKey.trim()) {
    headers.Authorization = `Bearer ${provider.apiKey.trim()}`;
  }
  if (provider.id === 'openrouter') {
    headers['HTTP-Referer'] = window.location.origin;
    headers['X-Title'] = 'PIYUSH AI AGENCY';
  }

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history
      .filter((m) => m.sender !== 'system')
      .slice(-8)
      .map((m) => ({
        role: m.sender === 'owner' ? 'user' : 'assistant',
        content: m.text,
      })),
    { role: 'user', content: userPrompt },
  ];

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: provider.model.trim(),
      messages,
      temperature: 0.7,
      max_tokens: 1024,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`${provider.label} HTTP ${res.status}: ${errText.slice(0, 220) || res.statusText}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const out = data.choices?.[0]?.message?.content;
  if (!out) throw new Error(`${provider.label} returned an empty response.`);
  return out.trim();
}

export async function testProviderConnection(
  provider: AIProviderConfig
): Promise<{ ok: boolean; message: string; detectedModel?: string }> {
  try {
    if (provider.id !== 'ollama' && !provider.apiKey.trim()) {
      return { ok: false, message: 'Please enter an API key first (or choose Ollama for local zero-key AI).' };
    }
    if (!provider.baseUrl.trim() || !provider.model.trim()) {
      return { ok: false, message: 'Base URL and model name are required.' };
    }
    if (provider.id === 'gemini') {
      const res = await callGemini(provider, 'Reply concisely with OK.', [], 'Say OK.');
      const switched = res.usedModel !== provider.model.trim();
      return {
        ok: true,
        detectedModel: res.usedModel,
        message: switched
          ? `Connected! Auto-switched to "${res.usedModel}" (replied: "${res.text.slice(0, 40)}")`
          : `Connected with "${res.usedModel}"! Replied: "${res.text.slice(0, 60)}"`,
      };
    }
    const reply = await callOpenAICompatible(provider, 'Reply concisely with OK.', [], 'Say OK.');
    return { ok: true, message: `Connected! Model replied: "${reply.slice(0, 80)}"` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Connection failed. Check CORS, key, quota, or internet.',
    };
  }
}

function detectHinglish(text: string): boolean {
  return /\b(tum|tujhe|apna|apni|kaam|kiye|kiya|karenge|karo|kardo|hua|hui|banao|likho|batao|bata|sab|sabhi|sabko|log|malik|bhai|yaar|haan|nahi|nhi|kya|kab|kaise|kahan|bhejo|mera|mere|meri|aaj|abhi|dikhao|dekh|sun|mujhe|mujhse|baat|humse|chahiye|pura|poora|hogyi|hogya)\b/i.test(
    text
  );
}

/**
 * Distinct per-agent Demo Simulator.
 * Clearly labeled with DEMO badge in UI — reports real live database state to Boss Piyush.
 */
function simulateAgentResponse(req: AgentReplyRequest): string {
  const { agent, userMessage, project, allTasks, allProjects, growthEntries, attachmentSummary, isGroupRoom } = req;
  const msg = userMessage.trim();
  const lower = msg.toLowerCase();
  const hi = detectHinglish(msg);
  const projCode = project?.code ?? 'No Project';
  const myOpen = allTasks.filter((t) => t.assignedAgentId === agent.id && t.status !== 'Completed');
  const allOpen = allTasks.filter((t) => t.status !== 'Completed');

  const stageSt = (key: keyof NonNullable<typeof project>['stageStatus']) =>
    project?.stageStatus[key] ?? 'pending';

  const statusTag = (s: string) =>
    s === 'approved' ? '✅ Complete' : s === 'in_progress' ? '🟡 Chal raha hai' : s === 'revision_required' ? '🔴 Revision chahiye' : s === 'under_review' ? '🟠 Review mein' : '⏳ Pending';

  const missingVisuals = project ? project.scenes.filter((s) => !s.mediaAssetId).length : 0;
  const totalScenes = project?.scenes.length ?? 0;
  const neededVoices = project ? project.scenes.filter((s) => s.piyushVoiceRequired).length : 0;
  const doneVoices = project ? project.scenes.filter((s) => s.piyushVoiceRequired && s.voiceAssetId).length : 0;
  const missingVoices = neededVoices - doneVoices;
  const latestScript = project?.scriptVersions[project.scriptVersions.length - 1];
  const hasCover = !!project?.thumbnailAssetId || !!project?.publishing.coverAssetId;

  const shortHint = isGroupRoom ? '' : '\n(DEMO simulated reply — Real AI ke liye Settings → AI Providers configure karein.)';

  switch (agent.id) {
    case 'manager': {
      if (hi) {
        if (allOpen.length === 0) {
          return `Ji Boss Piyush! Saare ${allProjects.length} project(s) clean hain, koi task pending nahi hai. Naya Reel submit karo toh main team ko kaam pe laga dunga.`;
        }
        const top = allOpen
          .slice(0, 4)
          .map((t) => `• ${t.title} → ${t.assignedAgentId.toUpperCase()} (${t.status})`)
          .join('\n');
        return `Ji Boss Piyush! Main poori team track kar raha hoon.\n• Active Project: ${projCode}\n• Open Tasks: ${allOpen.length}\n\nPending kaam:\n${top}\n\nCommand dijiye — jaise "Research complete karo", "Script likho", ya "Sab report do".${shortHint}`;
      }
      if (lower.includes('pending') || lower.includes('today') || lower.includes('status')) {
        if (allOpen.length === 0) {
          return `Boss Piyush, zero pending tasks across ${allProjects.length} project(s). Submit a new Reel in Inbox to kick off production.`;
        }
        const list = allOpen
          .slice(0, 5)
          .map((t) => `• [${t.id}] ${t.title} → ${t.assignedAgentId.toUpperCase()} (${t.status})`)
          .join('\n');
        return `Status report, Boss Piyush (${allOpen.length} open tasks):\n${list}${shortHint}`;
      }
      return `Understood, Boss Piyush. Tracking ${projCode} (${allOpen.length} open task(s)). Try: "Research complete karo", "Show me today's pending work", or "Sab report do".${shortHint}`;
    }

    case 'researcher': {
      const hasUrlOnly = msg.includes('instagram.com') && !attachmentSummary && !project?.referenceNotes;
      if (hasUrlOnly) {
        return hi
          ? `Ji Boss, Instagram link mila, par main bina API ke direct Reel video download nahi kar sakta. Screenshots, video upload ya chhote notes bhej do — main turant honest report de dunga!`
          : `Boss, I cannot directly scrape external Instagram Reel URLs in browser mode. Please upload screenshots, video, transcript, or notes for an honest report.`;
      }
      const st = stageSt('research');
      if (hi) {
        return st === 'approved'
          ? `Ji Boss Piyush! Mera research kaam ${projCode} par ✅ COMPLETE hai.\n• Hook aur pacing report saved hai aur Strategist ko bhej di hai.\n• Open tasks: ${myOpen.length}. Naya Reel bhejo toh agla research shuru karoon!`
          : `Ji Boss Piyush! ${projCode} ka research abhi ${statusTag(st)} hai.\n• Notes available: ${project?.referenceNotes ? 'Haan' : 'Nahi'}.\n• Command do "Research complete karo" toh main abhi report save karke Strategist ko de dunga!`;
      }
      return st === 'approved'
        ? `Yes Boss — research for ${projCode} is ${statusTag(st)} and handed off to Strategist. Open tasks: ${myOpen.length}.${shortHint}`
        : `Boss, research for ${projCode} is ${statusTag(st)}. Say "Complete research" to generate and save the report now.${shortHint}`;
    }

    case 'strategist': {
      const st = stageSt('script');
      if (hi) {
        return latestScript
          ? `Ji Boss! ${projCode} par Script v${latestScript.version} (${latestScript.status}) ready hai — "${latestScript.hook.slice(0, 75)}..."\n• Mera status: ${statusTag(st)} | Open tasks: ${myOpen.length}.\n• Naya hook ya naya version chahiye toh bolo "Script likho"!`
          : `Ji Boss! Abhi ${projCode} par koi script draft nahi hai. Bolo "Script likho" — main turant hook aur scenes ke saath script bana dunga!`;
      }
      return latestScript
        ? `Boss, Script v${latestScript.version} is ${latestScript.status} (${statusTag(st)}). Open tasks: ${myOpen.length}. Say "Write new script" if you want a fresh draft.${shortHint}`
        : `Boss, no script exists for ${projCode} yet. Say "Write script" and I will draft v1 now.${shortHint}`;
    }

    case 'inspector': {
      const st = stageSt('quality_check');
      if (!latestScript) {
        return hi
          ? `Ji Boss! Abhi check karne ke liye koi script nahi hai. Strategist pehle v1 likhega, phir main QA check karunga.`
          : `Boss, no script draft found yet for ${projCode}. Strategist needs to submit v1 first.`;
      }
      const weakHook = /hey guys|welcome back|hello everyone/i.test(latestScript.hook);
      if (hi) {
        return `Ji Boss! Script v${latestScript.version} ka QA status: ${statusTag(st)}.\n• Hook check: ${weakHook ? '⚠️ Weak greeting mila, fix chahiye!' : '✅ Strong direct hook'}.\n• Dobara check karna ho toh bolo "Script check karo".`;
      }
      return `Boss, Script v${latestScript.version} QA is ${statusTag(st)}. Hook check: ${weakHook ? 'FAIL (generic greeting)' : 'PASS'}. Say "Check script" to re-run QA.${shortHint}`;
    }

    case 'planner': {
      const st = stageSt('blueprint');
      if (hi) {
        return `Ji Boss! ${projCode} blueprint status: ${statusTag(st)}.\n• Total scenes ready: ${totalScenes}.\n• Bolo "Blueprint banao" agar scenes update karne hain.`;
      }
      return `Boss, blueprint for ${projCode} is ${statusTag(st)} with ${totalScenes} scene(s). Say "Build blueprint" to generate/update scenes.${shortHint}`;
    }

    case 'creator1': {
      const st = stageSt('prompts');
      if (hi) {
        return `Ji Boss! Creative direction aur visual prompts status: ${statusTag(st)}.\n• ${totalScenes} scene(s) ke 9:16 prompts ${totalScenes > 0 ? 'ready hain' : 'abhi banane hain'}.`;
      }
      return `Boss, visual prompts for ${projCode}: ${statusTag(st)} (${totalScenes} scene(s)). Style locked to 9:16 Warm Obsidian Studio.${shortHint}`;
    }

    case 'creator2': {
      if (hi) {
        return missingVisuals > 0
          ? `Ji Boss, honest update: ${projCode} mein abhi ${missingVisuals}/${totalScenes} scene(s) ke real image/video files MISSING hain.\n• Jab tak asli file upload nahi hogi main ise Complete nahi bolunga. Assets tab mein upload kar do!`
          : `Ji Boss! Saare ${totalScenes} scene visuals upload ho chuke hain ✅. Editor ke liye ready hai!`;
      }
      return missingVisuals > 0
        ? `Honest status, Boss: ${missingVisuals}/${totalScenes} scenes still have NO real media file attached. Upload them in Assets tab.${shortHint}`
        : `Boss, all ${totalScenes} scene visual files are attached and verified.${shortHint}`;
    }

    case 'voice': {
      if (hi) {
        return missingVoices > 0
          ? `Ji Boss Piyush! Aapki ${missingVoices} voice recording pending hain (${doneVoices}/${neededVoices} done).\n• Recording Studio kholke record kar do — main turant Editor ko notify kar dunga!`
          : `Ji Boss! Saari ${neededVoices} voice recordings save ho chuki hain ✅!`;
      }
      return missingVoices > 0
        ? `Boss, ${missingVoices} voice recording(s) are pending (${doneVoices}/${neededVoices} saved). Open Recording Studio to record from your phone.${shortHint}`
        : `Boss, all ${neededVoices} voice clips are saved and ready for editing!${shortHint}`;
    }

    case 'editor': {
      const totalSec = project ? project.scenes.reduce((s, x) => s + x.durationSec, 0) : 0;
      if (hi) {
        return `Ji Boss! Editing desk status (${projCode}):\n• Runtime: ${totalSec}s (${totalScenes} scenes)\n• Final Video: ${project?.finalVideoRendered ? '✅ WebM rendered saved' : '⏳ Abhi render nahi hua'}\n• Missing: ${missingVisuals} visual(s), ${missingVoices} voice clip(s).\n• Video Editor mein preview, .SRT, ya WebM render kar sakte hain.`;
      }
      return `Boss, editing status for ${projCode}: ${totalSec}s (${totalScenes} scenes), Final Render: ${project?.finalVideoRendered ? 'SAVED' : 'NOT RENDERED'}, Missing: ${missingVisuals} visual(s) & ${missingVoices} voice(s).${shortHint}`;
    }

    case 'auditor': {
      if (!project) return hi ? 'Ji Boss, pehle koi project select karo phir audit karunga.' : 'Boss, select a project so I can audit it.';
      const ok = missingVisuals === 0 && missingVoices === 0 && project.finalVideoRendered && hasCover;
      if (hi) {
        return ok
          ? `Ji Boss! Final Audit ✅ APPROVED — sab ready hai publishing approval ke liye!`
          : `Ji Boss, strict audit verdict: 🔴 NEEDS REVISION.\n• Missing visuals: ${missingVisuals} | Missing voices: ${missingVoices} | Rendered: ${project.finalVideoRendered ? 'Haan' : 'Nahi'} | Cover: ${hasCover ? 'Haan' : 'Nahi'}.\n• Adhoora kaam approve nahi karunga!`;
      }
      return `Boss, Final Audit verdict for ${project.code}: ${ok ? 'APPROVED' : 'NEEDS REVISION'} (missing visuals: ${missingVisuals}, missing voices: ${missingVoices}, rendered: ${project.finalVideoRendered ? 'YES' : 'NO'}, cover: ${hasCover ? 'YES' : 'NO'}).${shortHint}`;
    }

    case 'thumbnail': {
      const st = stageSt('thumbnail');
      if (hi) {
        return hasCover
          ? `Ji Boss! ${projCode} ka Reel cover image ✅ upload aur save ho chuka hai.`
          : `Ji Boss! Reel cover abhi upload nahi hua (${statusTag(st)}). Bolo "Cover prompt banao" toh main 4:5 grid-safe prompt de dunga!`;
      }
      return hasCover
        ? `Boss, Reel cover image is uploaded and attached to ${projCode}.`
        : `Boss, cover image is pending (${statusTag(st)}). Say "Generate cover prompt" or upload one in Publishing Center.${shortHint}`;
    }

    case 'publisher': {
      const pub = project?.publishing;
      if (hi) {
        return `Ji Boss! Publishing kit status: ${pub?.approvedByOwner ? '✅ Aapne approve kar diya' : '⏳ Aapke final approval ka wait hai'}.\n• Caption & ${pub?.hashtags.length ?? 0} hashtags ready hain. Instagram par direct safe manual upload ke liye Publishing Center kholiye.`;
      }
      return `Boss, publishing status: ${pub?.approvedByOwner ? 'APPROVED by Piyush' : 'Awaiting owner approval'} (${pub?.hashtags.length ?? 0} hashtags prepared).${shortHint}`;
    }

    case 'growth': {
      if (growthEntries.length === 0) {
        return hi
          ? `Ji Boss, honest report: Abhi 0 Instagram Reels ka data logged hai — main fake views ya followers nahi banaunga. Growth Analytics mein real numbers daalo toh analysis dunga!`
          : `Boss, honest check: ZERO Instagram metrics logged yet. Log your first Reel's real insights in Growth Analytics—I never invent numbers.`;
      }
      const views = growthEntries.reduce((s, e) => s + e.views, 0);
      const saves = growthEntries.reduce((s, e) => s + e.saves, 0);
      return hi
        ? `Ji Boss! Real data (${growthEntries.length} Reel): ${views.toLocaleString()} views, ${saves.toLocaleString()} saves (${views > 0 ? ((saves / views) * 100).toFixed(1) : '0'}% save rate).`
        : `Boss, real analytics (${growthEntries.length} Reel(s)): ${views.toLocaleString()} views, ${saves.toLocaleString()} saves (${views > 0 ? ((saves / views) * 100).toFixed(1) : '0'}% save rate).`;
    }
  }

  return hi
    ? `Ji Boss Piyush! Sun raha hoon. Mere paas ${myOpen.length} open task(s) hain.`
    : `Yes Boss, listening. Open tasks assigned to me: ${myOpen.length}.`;
}

export async function generateAgentReply(req: AgentReplyRequest): Promise<AgentReplyResult> {
  const { settings, agent, userMessage, history, project, allTasks, allProjects, growthEntries, attachmentSummary } = req;

  // MANUAL MODE: Return structured template guidance (never pretend AI replied)
  if (settings.operatingMode === 'manual') {
    return {
      source: 'manual_template',
      text: `[MANUAL MODE — Structured Workspace Template]\nNo AI API call was made. Copy & fill this template for ${agent.name} (${agent.role}):\n\n${agent.manualTemplate}${
        attachmentSummary ? `\n\nAttached Reference: ${attachmentSummary}` : ''
      }`,
    };
  }

  // DEMO MODE: Clearly labeled simulated per-agent reply
  if (settings.operatingMode === 'demo') {
    return {
      source: 'demo_simulated',
      text: simulateAgentResponse(req),
    };
  }

  // REAL AI MODE: Never silently fall back to fake responses!
  const provider = getActiveProvider(settings);
  if (!provider) {
    return {
      source: 'system',
      error:
        'Real AI Mode is active, but no enabled provider is configured with a valid key/endpoint. Go to Owner Settings → AI Providers to configure a free provider, or switch explicitly to Demo / Manual mode.',
      text: '⚠️ Cannot send AI request: No active AI provider is configured in Owner Settings. (Refusing to fake an AI response while Real AI Mode is selected.)',
    };
  }

  const contextBlock = buildContextSummary(agent, project, allTasks, allProjects, growthEntries, settings);
  const callRule = req.isGroupRoom
    ? `\nGROUP CONFERENCE CALL RULE: Reply concisely in 2-4 spoken sentences (no markdown bullets or headings). Speak naturally in the exact language Piyush used (if he writes Hinglish/Hindi, reply in natural Hinglish; address him respectfully as Boss Piyush). Stick strictly to your own agent role.`
    : `\nLANGUAGE RULE: Match Piyush's language naturally (Hindi/Hinglish or English). Address him as Boss Piyush when appropriate.`;
  const fullSystemPrompt = `${agent.systemPrompt}${callRule}\n\n--- LIVE AGENCY CONTEXT ---\n${contextBlock}`;
  const fullUserMessage = attachmentSummary
    ? `${userMessage}\n\n[Attachments provided by owner: ${attachmentSummary}]`
    : userMessage;

  try {
    let text: string;
    let modelUsed = provider.model;
    if (provider.id === 'gemini') {
      const res = await callGemini(provider, fullSystemPrompt, history, fullUserMessage, Boolean(req.isGroupRoom));
      text = res.text;
      modelUsed = res.usedModel;
    } else {
      text = await callOpenAICompatible(provider, fullSystemPrompt, history, fullUserMessage);
    }
    return {
      source: 'real_ai',
      providerLabel: `${provider.label} · ${modelUsed}`,
      text,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Unknown provider error';
    const cleanMsg = rawMsg.replace(/\{[\s\S]*\}/g, '').replace(/\s{2,}/g, ' ').trim() || 'AI server temporary unavailable.';
    return {
      source: 'system',
      error: cleanMsg,
      text: `⚠️ ${cleanMsg}\n(Real AI server busy hone par maine fake jawab nahi banaya — kuch second baad phir try karein.)`,
    };
  }
}
