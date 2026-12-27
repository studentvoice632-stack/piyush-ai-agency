export type OperatingMode = 'demo' | 'manual' | 'real_ai';

export type ResponseSource = 'real_ai' | 'demo_simulated' | 'manual_template' | 'owner' | 'system';

export type RouteName =
  | 'dashboard'
  | 'agents'
  | 'agent_profile'
  | 'agent_chat'
  | 'war_room'
  | 'projects'
  | 'project_detail'
  | 'inbox'
  | 'tasks'
  | 'notifications'
  | 'complaints'
  | 'assets'
  | 'studio'
  | 'editor'
  | 'approvals'
  | 'publishing'
  | 'growth'
  | 'settings';

export type AgentId =
  | 'manager'
  | 'researcher'
  | 'strategist'
  | 'inspector'
  | 'planner'
  | 'creator1'
  | 'creator2'
  | 'voice'
  | 'editor'
  | 'auditor'
  | 'thumbnail'
  | 'publisher'
  | 'growth';

export type AgentStatus = 'online' | 'busy' | 'idle' | 'disabled' | 'error';

export type AgentIconKey =
  | 'crown'
  | 'search'
  | 'sparkles'
  | 'shield-check'
  | 'clapperboard'
  | 'palette'
  | 'image'
  | 'mic'
  | 'film'
  | 'check-circle'
  | 'layout'
  | 'send'
  | 'trending-up';

export interface AgentConfig {
  id: AgentId;
  code: string;
  name: string;
  role: string;
  department: 'Command' | 'Strategy' | 'Production' | 'Post-Production' | 'Growth';
  icon: AgentIconKey;
  accentHex: string;
  description: string;
  responsibilities: string[];
  allowedTools: string[];
  handoffTargets: AgentId[];
  systemPrompt: string;
  manualTemplate: string;
  enabled: boolean;
  status: AgentStatus;
  performanceScore: number; // 0-100
  completedTasks: number;
  errorCount: number;
  revisionCount: number;
  lastActiveAt: string;
}

export type TaskStatus =
  | 'Pending'
  | 'Assigned'
  | 'In Progress'
  | 'Under Review'
  | 'Revision Required'
  | 'Completed'
  | 'Blocked';

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface TaskDeliverable {
  id: string;
  title: string;
  type: 'text' | 'script' | 'blueprint' | 'prompt' | 'asset' | 'audio' | 'checklist' | 'audit';
  content: string;
  source: ResponseSource;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  projectId: string | null;
  assignedAgentId: AgentId;
  assignedBy: AgentId | 'owner';
  title: string;
  description: string;
  stage?: PipelineStageKey;
  priority: TaskPriority;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  deadline?: string;
  retries: number;
  maxRetries: number;
  deliverables: TaskDeliverable[];
  errorReports: string[];
  revisionHistory: { note: string; by: string; at: string }[];
  handoffTo?: AgentId;
}

export type MessageAttachmentType = 'image' | 'video' | 'audio' | 'file' | 'reel_link';

export interface MessageAttachment {
  id: string;
  type: MessageAttachmentType;
  name: string;
  url?: string;
  assetId?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface ChatMessage {
  id: string;
  agentId: AgentId;
  sender: 'owner' | 'agent' | 'system';
  senderAgentId?: AgentId;
  recipientAgentId?: AgentId;
  text: string;
  source: ResponseSource;
  projectId?: string | null;
  taskId?: string | null;
  attachments?: MessageAttachment[];
  createdAt: string;
  isVoiceTranscript?: boolean;
  providerLabel?: string;
}

export interface WarRoomMessage {
  id: string;
  sender: 'owner' | 'agent' | 'system';
  agentId?: AgentId;
  text: string;
  source: ResponseSource;
  providerLabel?: string;
  projectId?: string | null;
  targetAgentIds?: AgentId[];
  isVoiceTranscript?: boolean;
  createdAt: string;
}

export type PipelineStageKey =
  | 'research'
  | 'script'
  | 'quality_check'
  | 'blueprint'
  | 'prompts'
  | 'assets'
  | 'voice'
  | 'editing'
  | 'final_audit'
  | 'thumbnail'
  | 'publishing';

export type StageStatus = 'pending' | 'in_progress' | 'under_review' | 'revision_required' | 'approved' | 'blocked';

export interface ScriptVersion {
  id: string;
  version: number;
  title: string;
  hook: string;
  body: string;
  cta: string;
  creativeNotes: string;
  source: ResponseSource;
  status: 'draft' | 'approved' | 'rejected' | 'needs_revision';
  createdAt: string;
}

export interface SceneItem {
  id: string;
  sceneNumber: number;
  durationSec: number;
  dialogue: string;
  caption: string;
  voiceoverRequired: boolean;
  piyushFaceRequired: boolean;
  piyushVoiceRequired: boolean;
  aiImageRequired: boolean;
  aiVideoRequired: boolean;
  backgroundNotes: string;
  soundEffects: string;
  backgroundMusic: string;
  cameraInstructions: string;
  imagePrompt: string;
  videoPrompt: string;
  aspectRatio: '9:16' | '4:5' | '1:1';
  visualStyle: string;
  mediaAssetId?: string;
  voiceAssetId?: string;
  voiceStatus: 'not_needed' | 'pending' | 'recorded' | 'approved';
  transition: 'cut' | 'fade' | 'zoom' | 'slide';
}

export interface AuditReport {
  id: string;
  auditorAgentId: 'inspector' | 'auditor';
  targetType: 'script' | 'final_video';
  status: 'APPROVED' | 'REJECTED' | 'NEEDS REVISION';
  summary: string;
  checks: { label: string; passed: boolean; note: string }[];
  issues: string[];
  source: ResponseSource;
  createdAt: string;
}

export interface PublishingPackage {
  openingText: string;
  caption: string;
  hashtags: string[];
  keywords: string[];
  locationSuggestion: string;
  altText: string;
  coverAssetId?: string;
  coverPrompt: string;
  postingRecommendations: string;
  checklist: { id: string; label: string; done: boolean }[];
  approvedByOwner: boolean;
  approvedAt?: string;
  status: 'draft' | 'ready' | 'approved' | 'published_manually';
}

export interface ReelProject {
  id: string;
  code: string;
  title: string;
  goal: string;
  niche: string;
  referenceUrl: string;
  referenceNotes: string;
  referenceAssetIds: string[];
  isDemoData: boolean;
  status: 'active' | 'awaiting_approval' | 'completed' | 'paused';
  stageStatus: Record<PipelineStageKey, StageStatus>;
  researchReport: string;
  researchSource?: ResponseSource;
  researchLimitationsNote: string;
  scriptVersions: ScriptVersion[];
  qualityReports: AuditReport[];
  scenes: SceneItem[];
  thumbnailAssetId?: string;
  finalVideoAssetId?: string;
  finalVideoRendered: boolean;
  musicNotes: string;
  exportResolution: '1080x1920' | '720x1280';
  publishing: PublishingPackage;
  approvals: { id: string; item: string; decision: 'approved' | 'rejected' | 'revision'; note: string; at: string }[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export type MediaAssetCategory =
  | 'reference'
  | 'image'
  | 'video'
  | 'voice_recording'
  | 'music'
  | 'sfx'
  | 'thumbnail'
  | 'final_render';

export interface MediaAsset {
  id: string;
  projectId: string | null;
  sceneId?: string;
  category: MediaAssetCategory;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  blob: Blob;
  source: 'uploaded' | 'recorded' | 'rendered_in_browser' | 'generated_local';
  createdAt: string;
}

export interface ComplaintItem {
  id: string;
  projectId: string | null;
  taskId?: string | null;
  responsibleAgentId: AgentId;
  reportedBy: AgentId | 'owner';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  issueDetails: string;
  correctionAction: string;
  status: 'open' | 'correction_assigned' | 'rechecking' | 'resolved' | 'dismissed';
  createdAt: string;
  resolvedAt?: string;
}

export type NotificationType =
  | 'new_task'
  | 'input_needed'
  | 'voice_required'
  | 'asset_done'
  | 'asset_missing'
  | 'script_rejected'
  | 'video_rejected'
  | 'revision_done'
  | 'final_ready'
  | 'approval_required'
  | 'publishing_ready'
  | 'system';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  projectId?: string | null;
  agentId?: AgentId;
  read: boolean;
  createdAt: string;
}

export interface ApprovalItem {
  id: string;
  projectId: string;
  type: 'script' | 'voice_pack' | 'final_video' | 'thumbnail' | 'publishing';
  title: string;
  summary: string;
  requestedBy: AgentId;
  status: 'pending' | 'approved' | 'rejected' | 'revision_requested';
  ownerNote?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface GrowthEntry {
  id: string;
  date: string;
  reelTitle: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  avgWatchSec?: number;
  followersDelta?: number;
  notes: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  agentId: AgentId | 'owner' | 'system';
  action: string;
  detail: string;
  projectId?: string | null;
  createdAt: string;
}

export type AIProviderId = 'gemini' | 'groq' | 'openrouter' | 'ollama' | 'custom_openai';

export interface AIProviderConfig {
  id: AIProviderId;
  label: string;
  baseUrl: string;
  model: string;
  apiKey: string; // stored ONLY locally in user's browser IndexedDB; never hardcoded
  enabled: boolean;
  notes: string;
}

export interface AgencySettings {
  agencyName: string;
  ownerName: string;
  ownerInstagramHandle: string;
  defaultNiche: string;
  targetAudience: string;
  operatingMode: OperatingMode;
  activeProviderId: AIProviderId;
  providers: AIProviderConfig[];
  browserNotificationsEnabled: boolean;
  voiceAutoSpeak: boolean;
  voiceRate: number;
  voicePitch: number;
  voiceName: string;
  maxTaskRetries: number;
  autoHandoffEnabled: boolean;
  requireOwnerApprovalForScript: boolean;
  requireOwnerApprovalForPublish: boolean;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface RouteState {
  name: RouteName;
  agentId?: AgentId;
  projectId?: string;
  projectTab?: string;
}
