import type {
  AgentConfig,
  AgentId,
  AuditReport,
  ComplaintItem,
  PipelineStageKey,
  ReelProject,
  ResponseSource,
  SceneItem,
  ScriptVersion,
  TaskItem,
} from '../types/agency';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export interface ManagerCommandAction {
  type:
    | 'show_pending'
    | 'delegate_research'
    | 'delegate_script'
    | 'delegate_captions'
    | 'delegate_qa'
    | 'delegate_voice'
    | 'delegate_thumbnail'
    | 'delegate_publish'
    | 'delegate_growth'
    | 'none';
  targetAgentId?: AgentId;
  taskTitle?: string;
  taskDescription?: string;
  stage?: PipelineStageKey;
}

/**
 * Parses natural-language commands sent to the AI Manager so real in-app actions execute.
 */
export function parseManagerCommand(input: string): ManagerCommandAction {
  const lower = input.toLowerCase();

  if (
    lower.includes('pending work') ||
    lower.includes("today's work") ||
    lower.includes('show tasks') ||
    lower.includes('what is pending')
  ) {
    return { type: 'show_pending' };
  }

  if (lower.includes('research') && (lower.includes('reel') || lower.includes('this') || lower.includes('link'))) {
    return {
      type: 'delegate_research',
      targetAgentId: 'researcher',
      taskTitle: 'Analyze Submitted Reel Reference',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
      stage: 'research',
    };
  }

  if (
    lower.includes('strategist') ||
    lower.includes('improve the script') ||
    lower.includes('write script') ||
    lower.includes('better hook')
  ) {
    return {
      type: 'delegate_script',
      targetAgentId: 'strategist',
      taskTitle: 'Improve Script & Opening Hook',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
      stage: 'script',
    };
  }

  if (lower.includes('editor') || lower.includes('caption') || lower.includes('sync audio')) {
    return {
      type: 'delegate_captions',
      targetAgentId: 'editor',
      taskTitle: 'Fix Captions & Audio Sync',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
      stage: 'editing',
    };
  }

  if (lower.includes('inspector') || lower.includes('check script') || lower.includes('audit script')) {
    return {
      type: 'delegate_qa',
      targetAgentId: 'inspector',
      taskTitle: 'Run Script Quality Inspection',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
      stage: 'quality_check',
    };
  }

  if (lower.includes('voice') || lower.includes('record')) {
    return {
      type: 'delegate_voice',
      targetAgentId: 'voice',
      taskTitle: 'Prepare Voice Recording Requests',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
      stage: 'voice',
    };
  }

  if (lower.includes('thumbnail') || lower.includes('cover')) {
    return {
      type: 'delegate_thumbnail',
      targetAgentId: 'thumbnail',
      taskTitle: 'Design Reel Cover Concept',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
      stage: 'thumbnail',
    };
  }

  if (lower.includes('publish') || lower.includes('hashtag') || lower.includes('upload checklist')) {
    return {
      type: 'delegate_publish',
      targetAgentId: 'publisher',
      taskTitle: 'Prepare Instagram Publishing Kit',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
      stage: 'publishing',
    };
  }

  if (lower.includes('growth') || lower.includes('analytics') || lower.includes('weekly report')) {
    return {
      type: 'delegate_growth',
      targetAgentId: 'growth',
      taskTitle: 'Compile Weekly Growth Report',
      taskDescription: `Delegated by AI Manager from Piyush's instruction: "${input}"`,
    };
  }

  return { type: 'none' };
}

export function buildGeneratedResearchReport(project: ReelProject, source: ResponseSource): string {
  const hasNotes = project.referenceNotes.trim().length > 0;
  const hasFiles = project.referenceAssetIds.length > 0;
  const accessStatus = hasFiles
    ? 'Reference file(s) attached in project library'
    : hasNotes
      ? 'Owner-provided text notes (no direct Instagram scraping)'
      : 'URL only — content NOT directly accessed';

  const prefix =
    source === 'demo_simulated'
      ? '[DEMO SIMULATED RESEARCH REPORT]'
      : '[MANUAL RESEARCH FRAMEWORK — Complete with your notes]';

  return `${prefix}
Project: ${project.code} — ${project.title}
Goal: ${project.goal}
Niche: ${project.niche}
Reference Accessibility: ${accessStatus}

1. Opening Hook Analysis (0–3s)
${hasNotes ? `Based on your notes: "${project.referenceNotes.slice(0, 180)}"` : 'No reference notes supplied yet. Add a screenshot, transcript, or notes describing the first 3 seconds.'}

2. Structure & Storytelling Beats
• Beat 1 (0–3s): Pattern interrupt or strong promise
• Beat 2 (3–18s): 2–3 concise, actionable points with visual proof
• Beat 3 (18–28s): Wrap-up insight + natural save/comment CTA

3. Audience Appeal
Focused on ${project.niche || 'your niche'} — practical zero-budget execution performs better than hype.

4. Original Concept Direction
Adapt the pacing and structure only. Write 100% original phrasing in Piyush's voice.`;
}

export function buildGeneratedScriptVersion(project: ReelProject, source: ResponseSource): ScriptVersion {
  const nextVersion = project.scriptVersions.length + 1;
  const topic = project.title.replace(/^\[DEMO\]\s*/i, '');
  return {
    id: makeId('scr'),
    version: nextVersion,
    title: `${topic} — Script v${nextVersion}`,
    hook: `Most people get ${topic.toLowerCase()} wrong—here is the simple zero-budget way I actually do it.`,
    body: `Scene 1: Show the real problem briefly. Speak directly: "Stop overcomplicating ${topic}."
Scene 2: Point 1 — Start with one clear step anyone can do today on their phone.
Scene 3: Point 2 — Keep your workflow repeatable instead of chasing expensive tools.
Scene 4: Point 3 — Review one quick check before hitting publish so quality stays sharp.`,
    cta: `Save this breakdown for your next Reel, and tell me in comments which step you want next.`,
    creativeNotes:
      source === 'demo_simulated'
        ? '[DEMO SIMULATED] Drafted using high-retention 4-scene structure with concise spoken sentences (<18 words).'
        : '[MANUAL TEMPLATE] Edit the dialogue above to match your exact message and language style.',
    source,
    status: 'draft',
    createdAt: new Date().toISOString(),
  };
}

export function runScriptInspection(project: ReelProject, source: ResponseSource): AuditReport {
  const latest = project.scriptVersions[project.scriptVersions.length - 1];
  if (!latest) {
    return {
      id: makeId('qa'),
      auditorAgentId: 'inspector',
      targetType: 'script',
      status: 'REJECTED',
      summary: 'No script draft found to inspect.',
      checks: [{ label: 'Script Exists', passed: false, note: 'Create Script v1 first.' }],
      issues: ['Missing script version.'],
      source,
      createdAt: new Date().toISOString(),
    };
  }

  const weakHook = /hey guys|welcome back|hello everyone|hi friends/i.test(latest.hook);
  const hookShortEnough = latest.hook.trim().length >= 18;
  const bodyClear = latest.body.trim().length >= 40;
  const hasCta = latest.cta.trim().length >= 8;
  const noGuaranteedViral = !/guaranteed viral|100% viral|instant millions/i.test(
    `${latest.hook} ${latest.body} ${latest.cta}`
  );

  const checks = [
    {
      label: 'Opening Hook Strength (0–3s)',
      passed: !weakHook && hookShortEnough,
      note: weakHook
        ? 'Detected generic greeting ("Hey guys / Welcome back"). Replace with a direct hook.'
        : hookShortEnough
          ? 'Strong direct opening line.'
          : 'Hook is too short to set clear curiosity.',
    },
    {
      label: 'Dialogue Length & Flow',
      passed: bodyClear,
      note: bodyClear ? 'Body covers clear structured points.' : 'Body script is too brief; expand scene beats.',
    },
    {
      label: 'Ending / CTA Present',
      passed: hasCta,
      note: hasCta ? 'Clear ending prompt included.' : 'Add a realistic save/comment CTA.',
    },
    {
      label: 'No Misleading / Viral Promises',
      passed: noGuaranteedViral,
      note: noGuaranteedViral ? 'Grounded honest phrasing.' : 'Remove guaranteed viral claims.',
    },
  ];

  const issues = checks.filter((c) => !c.passed).map((c) => `${c.label}: ${c.note}`);
  const status: AuditReport['status'] = issues.length === 0 ? 'APPROVED' : issues.length >= 2 ? 'REJECTED' : 'NEEDS REVISION';

  return {
    id: makeId('qa'),
    auditorAgentId: 'inspector',
    targetType: 'script',
    status,
    summary:
      issues.length === 0
        ? `Script v${latest.version} passed all ${checks.length} automated QA checks.`
        : `Script v${latest.version} flagged ${issues.length} issue(s) requiring Strategist revision.`,
    checks,
    issues,
    source,
    createdAt: new Date().toISOString(),
  };
}

export function buildBlueprintScenes(project: ReelProject): SceneItem[] {
  const latest = project.scriptVersions[project.scriptVersions.length - 1];
  const rawLines = latest
    ? [
        { dialogue: latest.hook, caption: latest.hook.split(' ').slice(0, 5).join(' ').toUpperCase(), dur: 4, face: true },
        ...latest.body
          .split('\n')
          .map((l) => l.replace(/^Scene\s*\d+[^:]*:\s*/i, '').trim())
          .filter(Boolean)
          .slice(0, 5)
          .map((line, i) => ({
            dialogue: line,
            caption: `POINT ${i + 1}`,
            dur: 7,
            face: i === 0,
          })),
        { dialogue: latest.cta, caption: 'SAVE & COMMENT', dur: 5, face: true },
      ]
    : [
        { dialogue: 'Add your opening hook here.', caption: 'HOOK HERE', dur: 4, face: true },
        { dialogue: 'Add your key value point here.', caption: 'KEY POINT', dur: 8, face: false },
        { dialogue: 'Add your closing CTA here.', caption: 'SAVE THIS', dur: 5, face: true },
      ];

  return rawLines.map((row, idx) => ({
    id: makeId(`scn${idx + 1}`),
    sceneNumber: idx + 1,
    durationSec: row.dur,
    dialogue: row.dialogue,
    caption: row.caption,
    voiceoverRequired: true,
    piyushFaceRequired: row.face,
    piyushVoiceRequired: true,
    aiImageRequired: !row.face,
    aiVideoRequired: row.face,
    backgroundNotes: row.face ? 'Clean vertical desk or wall background' : 'Minimalist high-contrast B-roll / graphic',
    soundEffects: idx === 0 ? 'Subtle punchy riser' : 'Clean whoosh / soft click',
    backgroundMusic: 'Lo-fi minimal beat at -18dB',
    cameraInstructions: row.face ? 'Eye-level 9:16 steady shot' : 'Gentle slow zoom in (100% -> 108%)',
    imagePrompt: `Minimalist dark obsidian studio scene visualizing "${row.dialogue.slice(0, 65)}", warm amber accent rim lighting, 35mm cinematic look, 9:16 vertical, zero text`,
    videoPrompt: `Smooth slow camera push-in on "${row.dialogue.slice(0, 65)}", moody obsidian lighting with warm gold highlight, 9:16 vertical`,
    aspectRatio: '9:16',
    visualStyle: 'Warm Obsidian Studio',
    voiceStatus: 'pending',
    transition: idx === 0 ? 'cut' : idx % 2 === 0 ? 'slide' : 'fade',
  }));
}

export function runFinalProjectAudit(project: ReelProject, source: ResponseSource): AuditReport {
  const missingVisuals = project.scenes.filter((s) => !s.mediaAssetId).length;
  const missingVoices = project.scenes.filter((s) => s.piyushVoiceRequired && !s.voiceAssetId).length;
  const hasScript = project.scriptVersions.length > 0;
  const hasScenes = project.scenes.length > 0;
  const hasCover = !!project.thumbnailAssetId || !!project.publishing.coverAssetId;
  const captionsReady = project.scenes.every((s) => s.caption.trim().length > 0);
  const rendered = project.finalVideoRendered;

  const checks = [
    { label: 'Script Present', passed: hasScript, note: hasScript ? `${project.scriptVersions.length} version(s) saved.` : 'No script attached.' },
    { label: 'Scene Blueprint', passed: hasScenes, note: hasScenes ? `${project.scenes.length} scene(s) configured.` : 'No scenes created.' },
    { label: 'Visual Assets Attached', passed: hasScenes && missingVisuals === 0, note: missingVisuals === 0 ? 'All scenes have real media.' : `${missingVisuals} scene(s) missing actual image/video files.` },
    { label: 'Piyush Voice Recordings', passed: hasScenes && missingVoices === 0, note: missingVoices === 0 ? 'All required voice clips saved.' : `${missingVoices} required voiceover clip(s) missing.` },
    { label: 'Captions Defined', passed: hasScenes && captionsReady, note: captionsReady ? 'Every scene has caption text.' : 'Some scenes lack captions.' },
    { label: 'Final Rendered Video', passed: rendered, note: rendered ? 'Rendered video asset attached.' : 'Final video is NOT yet rendered.' },
    { label: 'Reel Cover Image', passed: hasCover, note: hasCover ? 'Cover image attached.' : 'Upload a cover image in Publishing Center.' },
    { label: 'Export Aspect Ratio', passed: project.exportResolution === '1080x1920' || project.exportResolution === '720x1280', note: `Set to ${project.exportResolution} (9:16 vertical).` },
  ];

  const issues = checks.filter((c) => !c.passed).map((c) => `${c.label}: ${c.note}`);
  const status: AuditReport['status'] =
    issues.length === 0 ? 'APPROVED' : !rendered || missingVisuals > 0 ? 'NEEDS REVISION' : 'NEEDS REVISION';

  return {
    id: makeId('aud'),
    auditorAgentId: 'auditor',
    targetType: 'final_video',
    status,
    summary:
      issues.length === 0
        ? 'All final quality checks passed. Ready for Piyush’s final publishing approval.'
        : `Audit blocked approval: ${issues.length} item(s) still incomplete.`,
    checks,
    issues,
    source,
    createdAt: new Date().toISOString(),
  };
}

export function computeAgentScore(
  agent: AgentConfig,
  tasks: TaskItem[],
  complaints: ComplaintItem[]
): { score: number; completed: number; openComplaints: number; totalComplaints: number; completionRate: number } {
  const myTasks = tasks.filter((t) => t.assignedAgentId === agent.id);
  const completed = myTasks.filter((t) => t.status === 'Completed').length;
  const totalTasks = myTasks.length;
  const myComplaints = complaints.filter((c) => c.responsibleAgentId === agent.id);
  const openComplaints = myComplaints.filter((c) => c.status !== 'resolved' && c.status !== 'dismissed').length;
  const completionRate = totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 100;

  let score = agent.performanceScore;
  if (totalTasks > 0 || myComplaints.length > 0) {
    score = Math.max(
      40,
      Math.min(100, 95 + Math.min(5, completed * 2) - openComplaints * 8 - (myComplaints.length - openComplaints) * 2)
    );
  }
  return { score, completed, openComplaints, totalComplaints: myComplaints.length, completionRate };
}

export function canRetryTask(task: TaskItem): boolean {
  return task.retries < task.maxRetries;
}

export function getProjectCompletionPct(project: ReelProject): number {
  const values = Object.values(project.stageStatus);
  const approved = values.filter((s) => s === 'approved').length;
  return Math.round((approved / values.length) * 100);
}
