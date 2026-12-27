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

async function callGemini(
  provider: AIProviderConfig,
  systemPrompt: string,
  history: ChatMessage[],
  userPrompt: string
): Promise<string> {
  const url = `${provider.baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(
    provider.model
  )}:generateContent?key=${encodeURIComponent(provider.apiKey.trim())}`;

  const contents = [
    ...history
      .filter((m) => m.sender !== 'system')
      .slice(-8)
      .map((m) => ({
        role: m.sender === 'owner' ? 'user' : 'model',
        parts: [{ text: m.text }],
      })),
    { role: 'user', parts: [{ text: userPrompt }] },
  ];

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 220) || res.statusText}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const out = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!out) throw new Error('Gemini returned an empty response.');
  return out.trim();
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

export async function testProviderConnection(provider: AIProviderConfig): Promise<{ ok: boolean; message: string }> {
  try {
    if (provider.id !== 'ollama' && !provider.apiKey.trim()) {
      return { ok: false, message: 'Please enter an API key first (or choose Ollama for local zero-key AI).' };
    }
    if (!provider.baseUrl.trim() || !provider.model.trim()) {
      return { ok: false, message: 'Base URL and model name are required.' };
    }
    const reply =
      provider.id === 'gemini'
        ? await callGemini(provider, 'Reply concisely with OK.', [], 'Say OK.')
        : await callOpenAICompatible(provider, 'Reply concisely with OK.', [], 'Say OK.');
    return { ok: true, message: `Connected! Model replied: "${reply.slice(0, 80)}"` };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Connection failed. Check CORS, key, quota, or internet.',
    };
  }
}

/**
 * Distinct per-agent Demo Simulator.
 * Clearly labeled [DEMO SIMULATED] so owner never confuses it with live AI.
 */
function simulateAgentResponse(req: AgentReplyRequest): string {
  const { agent, userMessage, project, allTasks, allProjects, growthEntries, attachmentSummary } = req;
  const msg = userMessage.trim();
  const lower = msg.toLowerCase();
  const projLabel = project ? `${project.code} ("${project.title}")` : 'your agency workspace';
  const myOpenTasks = allTasks.filter((t) => t.assignedAgentId === agent.id && t.status !== 'Completed');
  const allOpenTasks = allTasks.filter((t) => t.status !== 'Completed');

  const prefix = `[DEMO SIMULATED — ${agent.name} (${agent.code})]\n`;

  switch (agent.id) {
    case 'manager': {
      if (lower.includes('pending') || lower.includes('today') || lower.includes('status')) {
        if (allOpenTasks.length === 0) {
          return `${prefix}Zero pending tasks right now across ${allProjects.length} project(s). Submit a Reel in the Inbox or assign a new task to kick off production.`;
        }
        const list = allOpenTasks
          .slice(0, 6)
          .map((t) => `• [${t.id}] ${t.title} → ${t.assignedAgentId.toUpperCase()} (${t.status})`)
          .join('\n');
        return `${prefix}Agency Status Snapshot:\n• Projects: ${allProjects.length}\n• Open Tasks: ${allOpenTasks.length}\n\nPriority Queue:\n${list}\n\nSay "Assign..." or open Tasks to trigger execution.`;
      }
      return `${prefix}Understood, Piyush. Focusing on ${projLabel}.\n\nI logged your instruction: "${msg.slice(0, 140)}".\nCurrent open workload: ${allOpenTasks.length} task(s).\n\nQuick commands I can execute directly in-app:\n• "Show me today's pending work"\n• "Research this Reel"\n• "Ask the Strategist to improve the script"\n• "Tell the Editor to fix the captions"`;
    }

    case 'researcher': {
      const hasUrlOnly = msg.includes('instagram.com') && !attachmentSummary && !project?.referenceNotes;
      if (hasUrlOnly) {
        return `${prefix}I see an Instagram Reel link, but in this zero-budget browser app I cannot directly download or watch Instagram URLs.\n\nPlease attach screenshots, upload the reference video, paste a transcript, or add quick notes in the Reel Inbox so I can deliver an honest analysis.`;
      }
      return `${prefix}Analysis note for ${projLabel}${attachmentSummary ? ` (${attachmentSummary})` : ''}:\n\n1. Hook Pattern: Open inside 0–2s with a clear tension or contrast statement—avoid slow greetings.\n2. Structural Beats: Hook → 3 tight proof/value steps → direct save-worthy takeaway.\n3. Pacing: Aim for visual changes every 2.5–3.5s.\n4. Original Opportunity: Tailor the angle around practical Android / zero-budget execution.\n\nNote: Connect a Real AI provider in Settings for deep custom breakdowns of your specific topic.`;
    }

    case 'strategist':
      return `${prefix}Creative angle for ${projLabel}:\n\n• Hook Option A (Contrarian): "Most creators waste hours on steps you can skip with one free setup."\n• Hook Option B (Specific Outcome): "Here is how I structure a Reel in 10 minutes on my phone."\n• Spoken Rhythm: Keep every sentence under 16 words so Piyush sounds sharp and effortless.\n• Ending Twist: End with a practical question that invites saves/comments instead of "follow for more."\n\nOpen the project's Script tab to save or revise script versions.`;

    case 'inspector': {
      const script = project?.scriptVersions[project.scriptVersions.length - 1];
      if (!script) {
        return `${prefix}No script version exists yet for ${projLabel}. Have Content Strategist draft v1 before I run QA checks.`;
      }
      const weakHook = /hey guys|welcome back|hello everyone/i.test(script.hook);
      return `${prefix}QA Inspection of Script v${script.version} ("${script.title}"):\n\n• Hook Check: ${weakHook ? 'FAIL — generic greeting detected. Rewrite immediately.' : 'PASS — direct opening line.'}\n• Clarity Check: ${script.body.length > 60 ? 'PASS — structured dialogue present.' : 'WARNING — body feels thin; expand beats.'}\n• CTA Check: ${script.cta ? 'PASS' : 'NEEDS REVISION — missing clear ending CTA.'}\n\nVerdict: ${weakHook ? 'NEEDS REVISION — I recommend filing a complaint to Strategist.' : 'APPROVED (Demo check).'}`;
    }

    case 'planner':
      return `${prefix}Production Blueprint Check for ${projLabel}:\n\n• Current Scenes Planned: ${project?.scenes.length ?? 0}\n• Recommended Runtime: 25–40 seconds (4–6 tight scenes)\n• Every scene should explicitly define:\n  1. Duration (sec)\n  2. Piyush Face? / Voice? flags\n  3. Visual source (real clip / AI image / B-roll)\n  4. On-screen caption (max 5–6 words)\n  5. Transition + SFX cue\n\nHead to Project → Blueprint tab to edit or auto-generate scenes.`;

    case 'creator1':
      return `${prefix}Visual Direction for ${projLabel}:\n\n• Recommended Palette: Matte obsidian shadows + warm brass key light + crisp white captions.\n• Aspect Ratio: Strict 9:16 vertical (1080×1920).\n• Continuity Rule: Keep camera lens feel (35mm shallow DOF) identical across AI stills and phone footage.\n• Prompt Formula: [Subject + Action] + [Setting & Lighting] + [Camera/Lens] + [9:16 vertical, photorealistic, no text].`;

    case 'creator2': {
      const total = project?.scenes.length ?? 0;
      const missing = project ? project.scenes.filter((s) => !s.mediaAssetId).length : 0;
      return `${prefix}Asset Status Report for ${projLabel}:\n\n• Total Scenes: ${total}\n• Missing Real Media Files: ${missing}\n\nI will NEVER claim an image or video was generated unless an actual file exists in your Asset Library. Upload your phone clips or free-tool renders in the Assets tab or Video Editor.`;
    }

    case 'voice': {
      const needed = project ? project.scenes.filter((s) => s.piyushVoiceRequired).length : 0;
      const done = project ? project.scenes.filter((s) => s.piyushVoiceRequired && s.voiceAssetId).length : 0;
      return `${prefix}Voice Coordination Update for ${projLabel}:\n\n• Required Voice Clips: ${needed}\n• Recorded & Saved: ${done}\n\nAndroid Recording Tip: Hold phone ~15cm below your chin at a slight angle to reduce plosive pops. Tap Recording Studio to record, preview, retake, and submit each scene.`;
    }

    case 'editor': {
      const totalSec = project ? project.scenes.reduce((s, x) => s + x.durationSec, 0) : 0;
      return `${prefix}Editing Desk Report for ${projLabel}:\n\n• Runtime Estimate: ${totalSec}s across ${project?.scenes.length ?? 0} scene(s)\n• Final Video Status: ${project?.finalVideoRendered ? 'Rendered file attached' : 'NOT YET RENDERED'}\n• Export Options in Video Editor:\n  1. Preview synced 9:16 storyboard & audio\n  2. Download .SRT captions + full edit package for CapCut / VN (free)\n  3. Render WebM preview straight in browser where supported\n\nI replied to: "${msg.slice(0, 120)}".`;
    }

    case 'auditor': {
      if (!project) return `${prefix}Select a project so I can audit assets, captions, voice sync, and completeness.`;
      const missingVisuals = project.scenes.filter((s) => !s.mediaAssetId).length;
      const missingVoices = project.scenes.filter((s) => s.piyushVoiceRequired && !s.voiceAssetId).length;
      const verdict =
        missingVisuals > 0 || missingVoices > 0 || !project.finalVideoRendered ? 'NEEDS REVISION' : 'APPROVED';
      return `${prefix}Strict Final Audit for ${project.code}:\n\n• Missing Visual Files: ${missingVisuals}\n• Missing Required Voiceovers: ${missingVoices}\n• Final Rendered File: ${project.finalVideoRendered ? 'Present' : 'MISSING'}\n\nVerdict: ${verdict}\nI never approve incomplete work.`;
    }

    case 'thumbnail':
      return `${prefix}Reel Cover Direction for ${projLabel}:\n\n• Headline (3 words max): Bold, centered inside the 4:5 profile grid crop.\n• Contrast Rule: Bright off-white or amber text over dark gradient scrim.\n• Tip: Upload your cover inside the Publishing Center or Project Workspace so it stays linked to the Reel.`;

    case 'publisher':
      return `${prefix}Publishing Desk Update for ${projLabel}:\n\n• Owner Approval Required: YES (Piyush always approves before posting).\n• Instagram Publishing Reality: Direct automated publishing requires Meta Business/Creator API approval & backend tokens—so at zero budget, use our copy-ready Publishing Kit + checklist to post safely in Instagram.\n• Remember: No guaranteed views or fake viral promises.`;

    case 'growth': {
      if (growthEntries.length === 0) {
        return `${prefix}Honest Analytics Check:\n\nYou have ZERO logged Instagram metrics right now. I will never invent follower counts or views.\n\nLog your first Reel's real views, likes, comments, shares, and saves in Growth Analytics and I will identify trends and realistic experiments.`;
      }
      const views = growthEntries.reduce((s, e) => s + e.views, 0);
      const saves = growthEntries.reduce((s, e) => s + e.saves, 0);
      const shares = growthEntries.reduce((s, e) => s + e.shares, 0);
      return `${prefix}Real Data Summary (${growthEntries.length} logged Reel(s)):\n• Total Views: ${views.toLocaleString()}\n• Total Saves: ${saves.toLocaleString()}\n• Total Shares: ${shares.toLocaleString()}\n• Save Rate: ${views > 0 ? ((saves / views) * 100).toFixed(1) : '0'}%\n\nFocus next week on doubling down on the highest-save topic format.`;
    }
  }

  return `${prefix}Received "${msg}". Open tasks assigned to me: ${myOpenTasks.length}.`;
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
  const fullSystemPrompt = `${agent.systemPrompt}\n\n--- LIVE AGENCY CONTEXT ---\n${contextBlock}`;
  const fullUserMessage = attachmentSummary
    ? `${userMessage}\n\n[Attachments provided by owner: ${attachmentSummary}]`
    : userMessage;

  try {
    const text =
      provider.id === 'gemini'
        ? await callGemini(provider, fullSystemPrompt, history, fullUserMessage)
        : await callOpenAICompatible(provider, fullSystemPrompt, history, fullUserMessage);
    return {
      source: 'real_ai',
      providerLabel: `${provider.label} · ${provider.model}`,
      text,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown provider error';
    return {
      source: 'system',
      error: msg,
      text: `⚠️ ${provider.label} request failed:\n${msg}\n\nNo fake response was generated. Check your API key, free-tier quota, CORS settings, or internet connection.`,
    };
  }
}
