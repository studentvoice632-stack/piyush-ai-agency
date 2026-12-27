import type {
  AIProviderConfig,
  ActivityLog,
  AgencySettings,
  ApprovalItem,
  ChatMessage,
  ComplaintItem,
  GrowthEntry,
  NotificationItem,
  PipelineStageKey,
  ReelProject,
  StageStatus,
  TaskItem,
} from '../types/agency';

export const DEFAULT_PROVIDERS: AIProviderConfig[] = [
  {
    id: 'gemini',
    label: 'Google Gemini (Free Tier API)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-3.5-flash-lite',
    apiKey: '',
    enabled: false,
    notes: 'Get a personal free-tier key from Google AI Studio (supports AIza... and newer AQ... Auth keys). Auto-detects active models on 404.',
  },
  {
    id: 'groq',
    label: 'Groq (Free Tier, OpenAI-Compatible)',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    apiKey: '',
    enabled: false,
    notes: 'Fast free-tier inference with daily quotas. Stored strictly in your browser.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (:free Models)',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    apiKey: '',
    enabled: false,
    notes: 'Use models ending with :free. Availability and daily caps vary by provider.',
  },
  {
    id: 'ollama',
    label: 'Ollama (Local / Self-Hosted Free)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.2',
    apiKey: '',
    enabled: false,
    notes: 'Runs locally on your own computer/Termux with zero API key needed. Requires CORS allowed.',
  },
  {
    id: 'custom_openai',
    label: 'Custom OpenAI-Compatible Endpoint',
    baseUrl: '',
    model: '',
    apiKey: '',
    enabled: false,
    notes: 'Connect any compatible free or self-hosted endpoint exposing /chat/completions.',
  },
];

export const DEFAULT_SETTINGS: AgencySettings = {
  agencyName: 'PIYUSH AI AGENCY',
  ownerName: 'Piyush',
  ownerInstagramHandle: '',
  defaultNiche: 'AI, Productivity & Tech Tips',
  targetAudience: 'Indian creators, students, and young builders',
  operatingMode: 'demo',
  activeProviderId: 'gemini',
  providers: DEFAULT_PROVIDERS,
  browserNotificationsEnabled: false,
  voiceAutoSpeak: true,
  voiceRate: 1.0,
  voicePitch: 1.0,
  voiceName: '',
  maxTaskRetries: 3,
  autoHandoffEnabled: true,
  requireOwnerApprovalForScript: true,
  requireOwnerApprovalForPublish: true,
  onboardingCompleted: false,
  updatedAt: new Date().toISOString(),
};

export function createEmptyStageStatus(): Record<PipelineStageKey, StageStatus> {
  return {
    research: 'pending',
    script: 'pending',
    quality_check: 'pending',
    blueprint: 'pending',
    prompts: 'pending',
    assets: 'pending',
    voice: 'pending',
    editing: 'pending',
    final_audit: 'pending',
    thumbnail: 'pending',
    publishing: 'pending',
  };
}

export function buildDemoSeed(): {
  projects: ReelProject[];
  tasks: TaskItem[];
  messages: ChatMessage[];
  complaints: ComplaintItem[];
  notifications: NotificationItem[];
  approvals: ApprovalItem[];
  growthEntries: GrowthEntry[];
  activities: ActivityLog[];
} {
  const now = Date.now();
  const iso = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();

  const demoProjectId = 'proj_demo_001';
  const stageStatus = createEmptyStageStatus();
  stageStatus.research = 'approved';
  stageStatus.script = 'approved';
  stageStatus.quality_check = 'approved';
  stageStatus.blueprint = 'approved';
  stageStatus.prompts = 'approved';
  stageStatus.assets = 'in_progress';
  stageStatus.voice = 'pending';
  stageStatus.editing = 'pending';
  stageStatus.final_audit = 'pending';
  stageStatus.thumbnail = 'pending';
  stageStatus.publishing = 'pending';

  const projects: ReelProject[] = [
    {
      id: demoProjectId,
      code: 'REEL-001',
      title: '[DEMO] 3 Free AI Tools That Save 2 Hours Daily',
      goal: 'High saves & shares among college students and solo creators',
      niche: 'AI & Productivity',
      referenceUrl: 'https://www.instagram.com/reel/DEMO_PLACEHOLDER/',
      referenceNotes:
        'Sample Demo Mode notes: Fast pattern-interrupt hook in first 2 seconds, numbered value breakdown (3 items), punchy screen captions, calm authoritative voiceover.',
      referenceAssetIds: [],
      isDemoData: true,
      status: 'awaiting_approval',
      stageStatus,
      researchReport: `[DEMO SIMULATED REPORT — Sample Data]
Reference Accessibility: Owner notes provided (No external Instagram URL was fetched).
1. Opening Hook (0–3s): Contrast hook ("Stop wasting 2 hours every night doing this manually...").
2. Story Structure: Hook -> Rapid Tool #1 -> Tool #2 -> Tool #3 -> Save-worthy recap CTA.
3. Pacing Notes: Cut every 2.5–3.5 seconds, bold centered caption keywords, clean subtle riser on transitions.
4. Audience Appeal: High utility + zero cost angle resonates strongly with Indian students & creators.
5. Original Angle: Frame specifically around a zero-budget Android/browser workflow instead of paid SaaS tools.`,
      researchSource: 'demo_simulated',
      researchLimitationsNote: 'Demo Mode sample report based on text notes only. No live Instagram video was scraped.',
      scriptVersions: [
        {
          id: 'scr_demo_v2',
          version: 2,
          title: 'Zero-Budget AI Stack (Revised)',
          hook: 'You do not need paid subscriptions to work like a full creative team—here are 3 free tools I actually use on my phone.',
          body: `Scene 1 (0–4s): Hold phone screen showing messy notes. Say: "Stop paying for five different apps every month."
Scene 2 (4–12s): Tool #1 — Use structured voice memos straight inside your browser to capture ideas instantly instead of typing paragraphs.
Scene 3 (12–20s): Tool #2 — Turn one raw idea into a scene-by-scene shot list before you ever press record.
Scene 4 (20–28s): Tool #3 — Pair bold timed captions with clean pauses so viewers actually finish the Reel.`,
          cta: 'Save this workflow so you do not lose it before your next Reel—and comment STACK if you want part two.',
          creativeNotes: 'Revised after Quality Inspector flagged v1 hook as too generic. Tightened spoken sentences to under 18 words each.',
          source: 'demo_simulated',
          status: 'approved',
          createdAt: iso(95),
        },
      ],
      qualityReports: [
        {
          id: 'qa_demo_001',
          auditorAgentId: 'inspector',
          targetType: 'script',
          status: 'APPROVED',
          summary: '[DEMO] Script v2 passed hook clarity, pacing, originality, and brief compliance checks.',
          checks: [
            { label: 'Opening Hook (0–3s)', passed: true, note: 'Clear contrarian zero-budget hook.' },
            { label: 'Spoken Clarity', passed: true, note: 'Natural sentences easy to record on Android.' },
            { label: 'Originality', passed: true, note: 'Avoids copying any brand-specific phrasing.' },
            { label: 'Factual Caution', passed: true, note: 'No unrealistic income or viral claims.' },
          ],
          issues: [],
          source: 'demo_simulated',
          createdAt: iso(80),
        },
      ],
      scenes: [
        {
          id: 'scn_d1',
          sceneNumber: 1,
          durationSec: 4,
          dialogue: 'You do not need paid subscriptions to work like a full creative team—here are 3 free tools I use on my phone.',
          caption: 'STOP PAYING FOR 5 APPS',
          voiceoverRequired: true,
          piyushFaceRequired: true,
          piyushVoiceRequired: true,
          aiImageRequired: false,
          aiVideoRequired: true,
          backgroundNotes: 'Clean dark desk setup, warm side lamp',
          soundEffects: 'Subtle bass drop + quick whoosh',
          backgroundMusic: 'Minimal lo-fi electronic pulse (-18dB)',
          cameraInstructions: 'Close-up vertical 9:16, slow push-in',
          imagePrompt: 'Cinematic moody dark creator desk with warm amber desk lamp, smartphone upright in foreground, 9:16 vertical, shallow depth of field, photorealistic',
          videoPrompt: 'Slow smooth camera push-in toward a smartphone glowing softly on a dark obsidian studio desk, warm tungsten accent light, 9:16',
          aspectRatio: '9:16',
          visualStyle: 'Warm Obsidian Studio',
          voiceStatus: 'pending',
          transition: 'cut',
        },
        {
          id: 'scn_d2',
          sceneNumber: 2,
          durationSec: 8,
          dialogue: 'First: capture raw ideas by voice inside your browser instead of typing messy paragraphs at midnight.',
          caption: '01 · VOICE TO IDEA',
          voiceoverRequired: true,
          piyushFaceRequired: false,
          piyushVoiceRequired: true,
          aiImageRequired: true,
          aiVideoRequired: false,
          backgroundNotes: 'Minimalist soundwave visual overlay',
          soundEffects: 'Soft click + chime',
          backgroundMusic: 'Continue pulse (-18dB)',
          cameraInstructions: 'Ken Burns gentle zoom 100% -> 108%',
          imagePrompt: 'Minimal sleek mobile microphone UI glowing softly in warm gold on matte obsidian glass surface, macro product shot, 9:16 vertical',
          videoPrompt: 'Gentle waveform pulse animation on sleek dark mobile UI, studio lighting, 9:16',
          aspectRatio: '9:16',
          visualStyle: 'Warm Obsidian Studio',
          voiceStatus: 'pending',
          transition: 'fade',
        },
        {
          id: 'scn_d3',
          sceneNumber: 3,
          durationSec: 8,
          dialogue: 'Second: turn that raw idea into a scene-by-scene blueprint before you ever touch your camera.',
          caption: '02 · SCENE BLUEPRINT',
          voiceoverRequired: true,
          piyushFaceRequired: false,
          piyushVoiceRequired: true,
          aiImageRequired: true,
          aiVideoRequired: false,
          backgroundNotes: 'Clean storyboard card stack',
          soundEffects: 'Paper slide swish',
          backgroundMusic: 'Continue pulse (-18dB)',
          cameraInstructions: 'Slide transition upward',
          imagePrompt: 'Overhead flat-lay of crisp dark minimalist storyboard cards with brass clips on matte charcoal desk, 9:16 vertical, warm rim light',
          videoPrompt: 'Slow diagonal pan across minimalist dark storyboard cards on a creator desk, 9:16',
          aspectRatio: '9:16',
          visualStyle: 'Warm Obsidian Studio',
          voiceStatus: 'pending',
          transition: 'slide',
        },
        {
          id: 'scn_d4',
          sceneNumber: 4,
          durationSec: 8,
          dialogue: 'Third: pair punchy timed captions with clean pauses. Save this workflow before your next Reel!',
          caption: 'SAVE THIS WORKFLOW',
          voiceoverRequired: true,
          piyushFaceRequired: true,
          piyushVoiceRequired: true,
          aiImageRequired: false,
          aiVideoRequired: true,
          backgroundNotes: 'Return to desk shot for visual loop',
          soundEffects: 'Crisp bookmark snap sound',
          backgroundMusic: 'Fade out cleanly at 28s',
          cameraInstructions: 'Static eye-level frame, subtle nod',
          imagePrompt: 'Minimal dark studio backdrop with subtle amber bokeh behind silhouette of creator holding smartphone, 9:16 vertical',
          videoPrompt: 'Steady portrait shot with subtle warm rim light fade at end, 9:16',
          aspectRatio: '9:16',
          visualStyle: 'Warm Obsidian Studio',
          voiceStatus: 'pending',
          transition: 'zoom',
        },
      ],
      finalVideoRendered: false,
      musicNotes: 'Use royalty-free track from Instagram Audio Library or YouTube Audio Library.',
      exportResolution: '1080x1920',
      publishing: {
        openingText: 'Stop paying for 5 apps every month 👇',
        caption: `Stop paying for 5 apps every month.\n\nHere is my simple zero-budget phone workflow for turning raw ideas into structured Reels:\n\n1. Capture ideas by voice\n2. Break scripts into clear scenes\n3. Time crisp captions & pauses\n\nSave this post so you have the checklist before your next shoot. Which step slows you down the most?`,
        hashtags: ['#ContentCreatorIndia', '#InstagramReelsTips', '#FreeAITools', '#MobileEditing', '#CreatorWorkflow', '#ZeroBudget'],
        keywords: ['free AI tools', 'Instagram Reel workflow', 'mobile content production', 'zero budget creator'],
        locationSuggestion: 'India (optional — leave blank if broad audience)',
        altText: 'Creator sharing a three-step zero-budget workflow for planning and editing Instagram Reels on a smartphone.',
        coverPrompt: 'High-contrast dark obsidian background, large clean bold white and warm gold text reading "ZERO BUDGET AI", minimalist glowing phone edge silhouette, centered safe for 4:5 Instagram profile grid',
        postingRecommendations: 'Test consistency over exact clock times (e.g., 6:30–8:30 PM IST when your audience is active). Review saves and average watch time after 48 hours.',
        checklist: [
          { id: 'chk_1', label: 'All 4 voiceover clips recorded & reviewed', done: false },
          { id: 'chk_2', label: 'Visual assets uploaded for every scene', done: false },
          { id: 'chk_3', label: 'Final 9:16 video rendered & audited', done: false },
          { id: 'chk_4', label: 'Grid-safe Reel cover image attached', done: false },
          { id: 'chk_5', label: 'Caption, hashtags & alt text proofread', done: true },
          { id: 'chk_6', label: 'Owner (Piyush) final publish approval', done: false },
        ],
        approvedByOwner: false,
        status: 'draft',
      },
      approvals: [
        {
          id: 'apr_hist_1',
          item: 'Script v2',
          decision: 'approved',
          note: 'Demo seed approval record',
          at: iso(72),
        },
      ],
      createdAt: iso(180),
      updatedAt: iso(25),
    },
  ];

  const tasks: TaskItem[] = [
    {
      id: 'TSK-101',
      projectId: demoProjectId,
      assignedAgentId: 'voice',
      assignedBy: 'manager',
      title: 'Record 4 Voiceover Clips for REEL-001',
      description: 'Piyush needs to record Scene 1–4 lines in the Recording Studio on Android.',
      stage: 'voice',
      priority: 'High',
      status: 'Pending',
      createdAt: iso(60),
      updatedAt: iso(60),
      retries: 0,
      maxRetries: 3,
      deliverables: [],
      errorReports: [],
      revisionHistory: [],
      handoffTo: 'editor',
    },
    {
      id: 'TSK-102',
      projectId: demoProjectId,
      assignedAgentId: 'creator2',
      assignedBy: 'creator1',
      title: 'Attach Visuals for Scenes 1–4',
      description: 'Upload generated or filmed clips for Scenes 1–4. Do not mark complete until actual files exist in Asset Library.',
      stage: 'assets',
      priority: 'High',
      status: 'In Progress',
      createdAt: iso(65),
      updatedAt: iso(40),
      retries: 0,
      maxRetries: 3,
      deliverables: [],
      errorReports: ['Waiting on manual upload or external free image generator files.'],
      revisionHistory: [],
      handoffTo: 'editor',
    },
    {
      id: 'TSK-103',
      projectId: demoProjectId,
      assignedAgentId: 'thumbnail',
      assignedBy: 'manager',
      title: 'Prepare Grid-Safe Cover Concept',
      description: 'Draft cover text & prompt safe for 4:5 Instagram profile grid crop.',
      stage: 'thumbnail',
      priority: 'Medium',
      status: 'Under Review',
      createdAt: iso(50),
      updatedAt: iso(30),
      retries: 0,
      maxRetries: 3,
      deliverables: [
        {
          id: 'del_d1',
          title: 'Cover Prompt v1',
          type: 'prompt',
          content: 'Centered bold headline: "ZERO BUDGET AI" on obsidian matte backdrop with amber accent rim.',
          source: 'demo_simulated',
          createdAt: iso(30),
        },
      ],
      errorReports: [],
      revisionHistory: [],
      handoffTo: 'publisher',
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: 'msg_d1',
      agentId: 'manager',
      sender: 'agent',
      senderAgentId: 'manager',
      text: `Welcome to PIYUSH AI AGENCY, Piyush.\n\n[DEMO MODE] I loaded a sample project (REEL-001) so you can explore the full pipeline immediately. Every simulated reply is clearly labeled.\n\nTry telling me:\n• "Show me today's pending work"\n• "Research this Reel"\n• "Ask the Strategist to improve the script"\n• "Tell the Editor to fix the captions"`,
      source: 'demo_simulated',
      projectId: demoProjectId,
      createdAt: iso(120),
    },
    {
      id: 'msg_d2',
      agentId: 'researcher',
      sender: 'agent',
      senderAgentId: 'researcher',
      text: `[DEMO MODE] I am Agent 01 — Researcher. Send me a Reel URL plus screenshots, video upload, transcript, or notes. I will never pretend I watched an inaccessible link.`,
      source: 'demo_simulated',
      projectId: demoProjectId,
      createdAt: iso(115),
    },
    {
      id: 'msg_d3',
      agentId: 'strategist',
      sender: 'agent',
      senderAgentId: 'strategist',
      text: `[DEMO MODE] Agent 02 — Content Strategist reporting in. REEL-001 Script v2 is approved and ready for production. Want an alternate hook or tighter Hindi-English phrasing?`,
      source: 'demo_simulated',
      projectId: demoProjectId,
      createdAt: iso(90),
    },
    {
      id: 'msg_d4',
      agentId: 'voice',
      sender: 'agent',
      senderAgentId: 'voice',
      text: `[DEMO MODE] I prepared 4 short voiceover cues for REEL-001. Open the Recording Studio whenever you are in a quiet room to record directly from your phone.`,
      source: 'demo_simulated',
      projectId: demoProjectId,
      createdAt: iso(55),
    },
  ];

  const complaints: ComplaintItem[] = [
    {
      id: 'CMP-001',
      projectId: demoProjectId,
      taskId: null,
      responsibleAgentId: 'strategist',
      reportedBy: 'inspector',
      severity: 'medium',
      title: 'Script v1 Opening Hook Was Too Generic',
      issueDetails: 'First draft opened with "Hey guys welcome back" which loses viewers inside the first 2 seconds.',
      correctionAction: 'Rewrote hook in v2 using a direct zero-budget contrarian line. Inspector rechecked and approved.',
      status: 'resolved',
      createdAt: iso(105),
      resolvedAt: iso(80),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'ntf_1',
      type: 'voice_required',
      title: 'Voice Recording Required (REEL-001)',
      body: 'Voice Coordinator prepared 4 short clips for you to record in the Recording Studio.',
      projectId: demoProjectId,
      agentId: 'voice',
      read: false,
      createdAt: iso(55),
    },
    {
      id: 'ntf_2',
      type: 'asset_missing',
      title: 'Visual Assets Missing (REEL-001)',
      body: 'Creator 2 flagged Scenes 1–4 as missing actual image/video files. Upload media to continue.',
      projectId: demoProjectId,
      agentId: 'creator2',
      read: false,
      createdAt: iso(40),
    },
    {
      id: 'ntf_3',
      type: 'approval_required',
      title: 'Approval Requested: Cover Concept',
      body: 'Thumbnail Artist submitted Cover Prompt v1 for your review.',
      projectId: demoProjectId,
      agentId: 'thumbnail',
      read: false,
      createdAt: iso(30),
    },
  ];

  const approvals: ApprovalItem[] = [
    {
      id: 'apr_1',
      projectId: demoProjectId,
      type: 'thumbnail',
      title: 'REEL-001 Cover Concept (v1)',
      summary: 'Headline: "ZERO BUDGET AI" — Centered layout safe for 4:5 Instagram profile grid.',
      requestedBy: 'thumbnail',
      status: 'pending',
      createdAt: iso(30),
    },
  ];

  // Note: No invented analytics! Growth Advisor starts honest and empty until Piyush logs real numbers.
  const growthEntries: GrowthEntry[] = [];

  const activities: ActivityLog[] = [
    {
      id: 'act_1',
      agentId: 'thumbnail',
      action: 'Submitted cover concept',
      detail: 'Cover Prompt v1 sent to Approval Center for REEL-001',
      projectId: demoProjectId,
      createdAt: iso(30),
    },
    {
      id: 'act_2',
      agentId: 'creator2',
      action: 'Flagged missing assets',
      detail: 'Scenes 1–4 awaiting uploaded or externally generated media files',
      projectId: demoProjectId,
      createdAt: iso(40),
    },
    {
      id: 'act_3',
      agentId: 'voice',
      action: 'Prepared voiceover cues',
      detail: '4 recording requests queued for Piyush in Recording Studio',
      projectId: demoProjectId,
      createdAt: iso(55),
    },
    {
      id: 'act_4',
      agentId: 'inspector',
      action: 'Approved Script v2',
      detail: 'Resolved complaint CMP-001 after hook rewrite',
      projectId: demoProjectId,
      createdAt: iso(80),
    },
  ];

  return {
    projects,
    tasks,
    messages,
    complaints,
    notifications,
    approvals,
    growthEntries,
    activities,
  };
}
