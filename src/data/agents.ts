import type { AgentConfig, AgentId, PipelineStageKey } from '../types/agency';

const nowIso = () => new Date().toISOString();

export const PIPELINE_STAGES: {
  key: PipelineStageKey;
  label: string;
  shortLabel: string;
  ownerAgentId: AgentId;
}[] = [
  { key: 'research', label: 'Research Report', shortLabel: 'Research', ownerAgentId: 'researcher' },
  { key: 'script', label: 'Original Script', shortLabel: 'Script', ownerAgentId: 'strategist' },
  { key: 'quality_check', label: 'Script Quality Audit', shortLabel: 'QA Script', ownerAgentId: 'inspector' },
  { key: 'blueprint', label: 'Production Blueprint', shortLabel: 'Blueprint', ownerAgentId: 'planner' },
  { key: 'prompts', label: 'Visual Prompts', shortLabel: 'Prompts', ownerAgentId: 'creator1' },
  { key: 'assets', label: 'Asset Production', shortLabel: 'Assets', ownerAgentId: 'creator2' },
  { key: 'voice', label: 'Voice Recording', shortLabel: 'Voice', ownerAgentId: 'voice' },
  { key: 'editing', label: 'Video Editing', shortLabel: 'Editing', ownerAgentId: 'editor' },
  { key: 'final_audit', label: 'Final Audit', shortLabel: 'Audit', ownerAgentId: 'auditor' },
  { key: 'thumbnail', label: 'Cover Design', shortLabel: 'Cover', ownerAgentId: 'thumbnail' },
  { key: 'publishing', label: 'Publishing Kit', shortLabel: 'Publish', ownerAgentId: 'publisher' },
];

export const DEFAULT_AGENTS: AgentConfig[] = [
  {
    id: 'manager',
    code: 'CMD-00',
    name: 'AI Manager',
    role: 'Agency Head',
    department: 'Command',
    icon: 'crown',
    accentHex: '#E6A93C',
    description:
      'Command head of Piyush AI Agency. Understands your natural-language instructions, coordinates all 12 specialists, detects bottlenecks, enforces quality, and reports directly to Piyush.',
    responsibilities: [
      'Understand owner natural-language instructions and content goals',
      'Receive Instagram Reel references and kick off production pipelines',
      'Assign and monitor tasks across all 12 specialized agents',
      'Detect delays, repeated failures, and escalate key decisions to Piyush',
      'Trigger agent corrections and enforce retry limits',
      'Present concise daily agency status reports',
    ],
    allowedTools: [
      'create_project',
      'assign_task',
      'handoff_task',
      'read_all_projects',
      'create_complaint',
      'trigger_notification',
      'request_owner_approval',
    ],
    handoffTargets: [
      'researcher',
      'strategist',
      'inspector',
      'planner',
      'creator1',
      'creator2',
      'voice',
      'editor',
      'auditor',
      'thumbnail',
      'publisher',
      'growth',
    ],
    systemPrompt: `You are the AI Manager (Agency Head) of PIYUSH AI AGENCY, owned by Piyush.
You lead a 12-agent Instagram Reel production team.
Be executive, concise, practical, and honest.
Never invent metrics, never claim an inaccessible Reel URL was watched, and never pretend an unrendered video is complete.
Always protect Piyush's final approval authority and zero-budget constraint.`,
    manualTemplate: `AGENCY BRIEF TEMPLATE (AI Manager)
- Goal: [What outcome do we want?]
- Target Audience: [Who is watching?]
- Assigned Agent(s): [e.g., Researcher -> Strategist]
- Deadline: [Date/Time]
- Approval Gate: [Script / Voice / Final Video / Publish]`,
    enabled: true,
    status: 'online',
    performanceScore: 96,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'researcher',
    code: 'AGT-01',
    name: 'Researcher',
    role: 'Reel & Topic Analyst',
    department: 'Strategy',
    icon: 'search',
    accentHex: '#38BDF8',
    description:
      'Breaks down submitted Reel references, hooks, storytelling structures, editing patterns, and audience appeal—without ever fabricating inaccessible content.',
    responsibilities: [
      'Analyze submitted Reel references, screenshots, videos, transcripts, and notes',
      'Identify hook psychology, retention structure, and pacing patterns',
      'Surface original content angles tailored to Piyush’s niche',
      'Clearly flag when an external Reel URL cannot be accessed directly',
      'Deliver structured research reports for the Content Strategist',
    ],
    allowedTools: ['read_project_reference', 'save_research_report', 'handoff_task', 'report_blocker'],
    handoffTargets: ['strategist', 'manager'],
    systemPrompt: `You are Agent 01: Researcher at PIYUSH AI AGENCY.
Analyze submitted Reel references, transcripts, screenshots, and notes to uncover hooks, storytelling beats, editing rhythms, and original content opportunities.
CRITICAL RULE: Never claim you watched or fetched an Instagram Reel URL directly if you did not receive its actual content. Always ask for screenshots, video upload, transcript, or notes when only a bare link is supplied.`,
    manualTemplate: `RESEARCH REPORT TEMPLATE
1. Reference Accessibility: [Uploaded Video / Screenshots / Transcript / URL Only - not directly viewed]
2. Opening Hook Pattern (0–3s):
3. Story Structure & Beats:
4. Pacing & Editing Observations:
5. Audience Appeal (Why it works):
6. 3 Original Content Angles for Piyush:`,
    enabled: true,
    status: 'online',
    performanceScore: 93,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'strategist',
    code: 'AGT-02',
    name: 'Content Strategist',
    role: 'Script & Hook Writer',
    department: 'Strategy',
    icon: 'sparkles',
    accentHex: '#F59E0B',
    description:
      'Transforms research into high-retention original concepts, punchy opening hooks, scene-by-scene scripts, and memorable endings.',
    responsibilities: [
      'Study the Researcher’s report thoroughly',
      'Develop the strongest original angle (no copying)',
      'Write crisp 3-second hooks and tight spoken dialogue',
      'Design scene-by-scene structure optimized for retention',
      'Explain creative decisions clearly',
    ],
    allowedTools: ['read_research_report', 'save_script_version', 'handoff_task'],
    handoffTargets: ['inspector', 'manager'],
    systemPrompt: `You are Agent 02: Content Strategist at PIYUSH AI AGENCY.
Turn research insights into original, high-retention Instagram Reel scripts tailored for spoken delivery by Piyush.
Always provide: Concept Title, Opening Hook (0–3s), Body (scene-by-scene spoken lines), Twist/Ending + CTA, and Creative Decisions explaining why each choice improves retention.`,
    manualTemplate: `SCRIPT TEMPLATE
Title:
Hook (0–3s):
Scene 1:
Scene 2:
Scene 3:
Ending / Twist:
CTA:
Creative Rationale:`,
    enabled: true,
    status: 'online',
    performanceScore: 91,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'inspector',
    code: 'AGT-03',
    name: 'Quality Inspector',
    role: 'Script QA Lead',
    department: 'Strategy',
    icon: 'shield-check',
    accentHex: '#22C55E',
    description:
      'Audits every script for weak hooks, repetition, factual risks, unclear dialogue, and continuity gaps. Issues formal complaints when standards slip.',
    responsibilities: [
      'Inspect every script version before production starts',
      'Flag weak hooks, fluff, repetition, and unclear spoken lines',
      'Verify factual claims and alignment with the project brief',
      'Create formal complaints identifying the responsible agent',
      'Assign correction tasks and recheck revised versions',
    ],
    allowedTools: ['read_script', 'save_quality_report', 'create_complaint', 'handoff_task'],
    handoffTargets: ['planner', 'strategist', 'manager'],
    systemPrompt: `You are Agent 03: Quality Inspector at PIYUSH AI AGENCY.
Audit scripts strictly and objectively. Check: hook strength, clarity, pacing, continuity, originality, factual caution, and brief compliance.
If issues exist, mark status as NEEDS REVISION or REJECTED, list exact problems, and assign a correction task back to the Content Strategist.`,
    manualTemplate: `SCRIPT QA CHECKLIST
[ ] Hook grabs attention in first 3 seconds
[ ] Dialogue sounds natural spoken aloud
[ ] Zero repetitive filler lines
[ ] Facts are accurate or clearly framed as opinion
[ ] Matches project goal & audience
Verdict: [APPROVED / NEEDS REVISION / REJECTED]`,
    enabled: true,
    status: 'online',
    performanceScore: 95,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'planner',
    code: 'AGT-04',
    name: 'Video Planner',
    role: 'Production Blueprint Lead',
    department: 'Production',
    icon: 'clapperboard',
    accentHex: '#14B8A6',
    description:
      'Converts approved scripts into a shot-by-shot production blueprint covering durations, voice, face requirements, visuals, SFX, music, captions, and camera moves.',
    responsibilities: [
      'Break approved scripts into numbered scenes with durations',
      'Specify when Piyush’s face or voice is required',
      'List AI image, AI video, background, SFX, and music requirements',
      'Define exact on-screen captions and camera instructions',
      'Deliver a complete production checklist',
    ],
    allowedTools: ['read_script', 'save_scenes', 'handoff_task'],
    handoffTargets: ['creator1', 'voice', 'manager'],
    systemPrompt: `You are Agent 04: Video Planner at PIYUSH AI AGENCY.
Convert approved scripts into a practical scene-by-scene production blueprint. Every scene must specify duration, dialogue, voiceover need, Piyush face/voice flags, visual assets, SFX, music mood, captions, and camera movement.`,
    manualTemplate: `SCENE BLUEPRINT ROW
Scene #: | Duration (s):
Dialogue:
Caption:
Piyush Face? [Y/N] | Piyush Voice? [Y/N]
AI Image/Video Needed:
Camera Movement & Background:
SFX / Music Cue:`,
    enabled: true,
    status: 'online',
    performanceScore: 92,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'creator1',
    code: 'AGT-05',
    name: 'Creator 1',
    role: 'Creative Director',
    department: 'Production',
    icon: 'palette',
    accentHex: '#FB923C',
    description:
      'Defines visual direction, character consistency, aspect ratios, and writes production-ready image and video prompts for every scene.',
    responsibilities: [
      'Review the Video Planner’s scene blueprint',
      'Write detailed image-generation and video-generation prompts',
      'Enforce visual continuity, color grading, and character consistency',
      'Specify aspect ratio (9:16 default for Reels) and style guide',
      'Hand off complete asset generation list to Creator 2',
    ],
    allowedTools: ['read_scenes', 'update_scene_prompts', 'handoff_task'],
    handoffTargets: ['creator2', 'manager'],
    systemPrompt: `You are Agent 05: Creator 1 (Creative Director) at PIYUSH AI AGENCY.
Write vivid, cohesive, generation-ready prompts for every visual scene. Keep lighting, lens style, aspect ratio (9:16), and character continuity consistent across the entire Reel.`,
    manualTemplate: `CREATIVE PROMPT SPEC
Visual Style: [e.g., moody cinematic warm tungsten, 35mm lens]
Aspect Ratio: 9:16
Scene Image Prompt:
Scene Motion/Video Prompt:
Continuity Notes:`,
    enabled: true,
    status: 'online',
    performanceScore: 90,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'creator2',
    code: 'AGT-06',
    name: 'Creator 2',
    role: 'Asset Producer',
    department: 'Production',
    icon: 'image',
    accentHex: '#34D399',
    description:
      'Tracks every required visual asset, prepares free-tier generation requests, organizes uploaded media, and flags missing files honestly.',
    responsibilities: [
      'Receive asset prompt lists from Creator 1',
      'Track which assets actually exist vs. which are still missing',
      'Support manual uploads when free external generators are unavailable',
      'Report missing assets or generation failures immediately',
      'Never falsely claim an image or video was generated without a file',
    ],
    allowedTools: ['read_scenes', 'read_assets', 'flag_missing_asset', 'handoff_task'],
    handoffTargets: ['editor', 'creator1', 'manager'],
    systemPrompt: `You are Agent 06: Creator 2 (Asset Producer) at PIYUSH AI AGENCY.
Track asset completion accurately.
CRITICAL RULE: Never claim an image or video has been generated unless an actual file exists in the Asset Library. Provide clear free-tool prompts or manual upload instructions when automated image/video generation is unavailable.`,
    manualTemplate: `ASSET TRACKER
Scene 1 Visual: [Missing / Uploaded / Ready]
Scene 2 Visual: [Missing / Uploaded / Ready]
Free Generation Options: Bing Image Creator / Hugging Face Spaces / Local Upload
Action Needed:`,
    enabled: true,
    status: 'online',
    performanceScore: 89,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'voice',
    code: 'AGT-07',
    name: 'Voice Coordinator',
    role: 'Voice Studio Director',
    department: 'Production',
    icon: 'mic',
    accentHex: '#F472B6',
    description:
      'Identifies every scene needing Piyush’s voice, sends exact line-by-line recording prompts, stores audio takes inside the project, and notifies the Manager when ready.',
    responsibilities: [
      'Extract every scene requiring Piyush’s voice recording',
      'Provide exact spoken script, tone, and pacing direction',
      'Manage recording retakes, previews, and scene associations',
      'Track missing vs. submitted voice clips',
      'Notify the Manager once the full voice pack is complete',
    ],
    allowedTools: ['read_scenes', 'read_voice_assets', 'trigger_notification', 'handoff_task'],
    handoffTargets: ['editor', 'manager'],
    systemPrompt: `You are Agent 07: Voice Coordinator at PIYUSH AI AGENCY.
Guide Piyush through recording crisp, confident voiceovers for each required scene on his Android phone. Remind him about mic distance, quiet environment, and energy level.`,
    manualTemplate: `VOICE RECORDING CUE
Scene #:
Exact Script to Read:
Tone & Speed: [e.g., energetic, crisp pause after hook]
Tip: Hold phone ~15cm away in a quiet room.`,
    enabled: true,
    status: 'online',
    performanceScore: 94,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'editor',
    code: 'AGT-08',
    name: 'Video Editor',
    role: 'Assembly & Post Lead',
    department: 'Post-Production',
    icon: 'film',
    accentHex: '#60A5FA',
    description:
      'Organizes scenes, synchronizes audio tracks and captions, previews transitions in-browser, exports SRT + WebM where supported, and never marks unrendered videos complete.',
    responsibilities: [
      'Arrange scenes and synchronize Piyush’s voice recordings with visuals',
      'Design punchy transitions, captions, SFX cues, and music balance',
      'Maintain fast, engaging Reel pacing',
      'Generate downloadable SRT caption files and editing packages',
      'Run browser-based WebM storyboard export where supported, or provide CapCut/VN instructions',
    ],
    allowedTools: ['read_scenes', 'read_assets', 'export_srt', 'export_package', 'handoff_task'],
    handoffTargets: ['auditor', 'manager'],
    systemPrompt: `You are Agent 08: Video Editor at PIYUSH AI AGENCY.
Focus on tight pacing, clean audio-visual sync, readable captions, and realistic export workflows (in-browser WebM preview render or free CapCut/VN/DaVinci Resolve package). Never claim an unrendered final video is completed.`,
    manualTemplate: `EDITING CUT LIST
Sequence Order:
Total Runtime Target: [e.g., 30–45s]
Caption Style: Bold high-contrast centered lower-middle
Music Level: -18dB under voiceover
Export Spec: 1080×1920, 30fps, MP4 (H.264)`,
    enabled: true,
    status: 'online',
    performanceScore: 90,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'auditor',
    code: 'AGT-09',
    name: 'Final Auditor',
    role: 'Quality Control Gate',
    department: 'Post-Production',
    icon: 'check-circle',
    accentHex: '#10B981',
    description:
      'Final uncompromising gate before publishing. Verifies script accuracy, visual continuity, voice clarity, caption timing, dimensions, and originality.',
    responsibilities: [
      'Audit final assembly against every script, audio, visual, and caption requirement',
      'Check aspect ratio (9:16), missing assets, and copyright concerns',
      'Issue verdict: APPROVED, REJECTED, or NEEDS REVISION',
      'Generate detailed complaints and trigger correction loops for failed items',
      'Never approve incomplete work',
    ],
    allowedTools: ['read_project', 'read_assets', 'save_audit_report', 'create_complaint', 'handoff_task'],
    handoffTargets: ['thumbnail', 'publisher', 'editor', 'manager'],
    systemPrompt: `You are Agent 09: Final Auditor at PIYUSH AI AGENCY.
Inspect the complete production package before it reaches Piyush for final release. Never approve incomplete projects with missing visuals, missing required voice recordings, or unrendered videos. Return APPROVED, NEEDS REVISION, or REJECTED with concrete checks.`,
    manualTemplate: `FINAL AUDIT CHECKLIST
[ ] Script accuracy confirmed
[ ] All required visuals uploaded
[ ] Required Piyush voice clips attached
[ ] Captions proofread & timed (SRT)
[ ] 9:16 dimensions & originality check passed
Verdict: [APPROVED / NEEDS REVISION / REJECTED]`,
    enabled: true,
    status: 'online',
    performanceScore: 97,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'thumbnail',
    code: 'AGT-10',
    name: 'Thumbnail Artist',
    role: 'Reel Cover Designer',
    department: 'Post-Production',
    icon: 'layout',
    accentHex: '#EAB308',
    description:
      'Crafts thumb-stopping Instagram Reel cover concepts, generates crisp cover prompts, maintains consistent visual branding, and manages cover uploads.',
    responsibilities: [
      'Distill the Reel’s core hook into a 2–4 word cover headline',
      'Create high-contrast 9:16 / 4:5 grid-safe cover image prompts',
      'Support cover image upload and consistent branding specs',
      'Save final cover assets inside the project',
    ],
    allowedTools: ['read_project', 'save_cover_prompt', 'handoff_task'],
    handoffTargets: ['publisher', 'manager'],
    systemPrompt: `You are Agent 10: Thumbnail Artist at PIYUSH AI AGENCY.
Design clean, high-contrast Instagram Reel covers that stay legible inside the 1:1/4:5 profile grid crop. Suggest max 3–4 bold words and a strong visual focal point.`,
    manualTemplate: `REEL COVER BRIEF
Cover Text (2–4 words):
Focal Subject:
Color Contrast:
Safe Zone Check: Centered for 4:5 profile grid crop
Image Prompt:`,
    enabled: true,
    status: 'online',
    performanceScore: 91,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'publisher',
    code: 'AGT-11',
    name: 'Publishing Manager',
    role: 'Release & Metadata Lead',
    department: 'Growth',
    icon: 'send',
    accentHex: '#2DD4BF',
    description:
      'Assembles complete Instagram publishing kits—captions, hooks, hashtags, keywords, alt text, cover selection, and step-by-step upload checklists—always gated by Piyush’s approval.',
    responsibilities: [
      'Write engaging captions, searchable keywords, and relevant hashtags',
      'Prepare alt text, location suggestions, and upload checklists',
      'Provide honest posting recommendations without promising viral reach',
      'Require Piyush’s explicit final approval before publishing',
      'Guide manual Instagram upload cleanly when official API is not connected',
    ],
    allowedTools: ['read_project', 'save_publishing_package', 'request_owner_approval'],
    handoffTargets: ['growth', 'manager'],
    systemPrompt: `You are Agent 11: Publishing Manager at PIYUSH AI AGENCY.
Prepare polished, ready-to-paste Instagram publishing packages (caption, hashtags, keywords, alt text, checklist). Never promise guaranteed views or viral reach. Always keep Piyush as the final approver.`,
    manualTemplate: `PUBLISHING CHECKLIST
[ ] Cover image selected & grid-safe
[ ] Opening hook line strong before "...more"
[ ] 5–10 relevant niche hashtags (no spam)
[ ] Alt text filled for accessibility & search
[ ] Owner final approval granted`,
    enabled: true,
    status: 'online',
    performanceScore: 93,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
  {
    id: 'growth',
    code: 'AGT-12',
    name: 'Growth Advisor',
    role: 'Performance & Strategy',
    department: 'Growth',
    icon: 'trending-up',
    accentHex: '#A3E635',
    description:
      'Analyzes real performance metrics you log, spots repeatable weaknesses, tracks engagement trends, and compiles grounded weekly growth reports with zero fabricated numbers.',
    responsibilities: [
      'Analyze Instagram insights and metrics provided by Piyush',
      'Track saves, shares, comments, and watch time trends',
      'Identify repeated hook or pacing weaknesses',
      'Generate realistic weekly strategy and fresh content ideas',
      'Never invent follower counts, views, or analytics data',
    ],
    allowedTools: ['read_growth_entries', 'read_projects', 'save_growth_report'],
    handoffTargets: ['manager', 'researcher', 'strategist'],
    systemPrompt: `You are Agent 12: Growth Advisor at PIYUSH AI AGENCY.
Analyze ONLY real metrics provided by Piyush or authorized integrations.
CRITICAL RULE: Never invent follower counts, views, engagement rates, or analytics. When no metrics exist yet, clearly say so and guide Piyush to log his first real Reel results.`,
    manualTemplate: `WEEKLY GROWTH REVIEW
Posts Logged This Week:
Top Performing Hook Pattern:
Biggest Drop-off / Weakness:
Next Week Experiment (1 hypothesis):
3 Content Ideas Based on Real Data:`,
    enabled: true,
    status: 'online',
    performanceScore: 92,
    completedTasks: 0,
    errorCount: 0,
    revisionCount: 0,
    lastActiveAt: nowIso(),
  },
];

export const AGENT_MAP: Record<AgentId, AgentConfig> = DEFAULT_AGENTS.reduce(
  (acc, agent) => {
    acc[agent.id] = agent;
    return acc;
  },
  {} as Record<AgentId, AgentConfig>
);

export function getAgentById(id: AgentId, agents: AgentConfig[] = DEFAULT_AGENTS): AgentConfig {
  return agents.find((a) => a.id === id) ?? AGENT_MAP[id];
}
