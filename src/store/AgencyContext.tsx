import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_AGENTS } from '../data/agents';
import { DEFAULT_SETTINGS, buildDemoSeed, createEmptyStageStatus } from '../data/seed';
import { generateAgentReply, getActiveProvider } from '../services/aiProvider';
import {
  generateFreeAIImage,
  generateReelCoverPng,
  generateStudioSlidePng,
} from '../services/assetGenerator';
import {
  runRealBlueprintStage,
  runRealPublishingStage,
  runRealQAStage,
  runRealScriptStage,
} from '../services/realBrain';
import {
  clearAllAgencyData,
  clearStore,
  deleteOne,
  exportFullBackup,
  getAll,
  getById,
  importFullBackup,
  putMany,
  putOne,
  type AgencySnapshot,
} from '../services/db';
import { showBrowserNotification } from '../services/notifications';
import { loadLastRoute, saveLastRoute, setOnboardedFlag } from '../services/settings';
import {
  buildBlueprintScenes,
  buildGeneratedResearchReport,
  buildGeneratedScriptVersion,
  canRetryTask,
  computeAgentScore,
  makeId,
  parseManagerCommand,
  runFinalProjectAudit,
  runScriptInspection,
} from '../services/workflowEngine';
import type {
  ActivityLog,
  AgencySettings,
  AgentConfig,
  AgentId,
  ApprovalItem,
  ChatMessage,
  ComplaintItem,
  GrowthEntry,
  MediaAsset,
  MediaAssetCategory,
  MessageAttachment,
  NotificationItem,
  NotificationType,
  OperatingMode,
  PipelineStageKey,
  ReelProject,
  ResponseSource,
  RouteState,
  SceneItem,
  ScriptVersion,
  TaskItem,
  TaskPriority,
  TaskStatus,
  WarRoomMessage,
} from '../types/agency';

export interface ToastMessage {
  id: string;
  kind: 'success' | 'error' | 'warning' | 'info';
  text: string;
}

interface CreateProjectInput {
  title: string;
  goal: string;
  niche: string;
  referenceUrl: string;
  referenceNotes: string;
  referenceFiles?: File[];
  voiceInstructionBlob?: Blob | null;
}

interface AgencyContextValue {
  ready: boolean;
  isOnline: boolean;
  route: RouteState;
  navigate: (next: RouteState) => void;
  settings: AgencySettings;
  agents: AgentConfig[];
  projects: ReelProject[];
  tasks: TaskItem[];
  messages: ChatMessage[];
  warRoomMessages: WarRoomMessage[];
  complaints: ComplaintItem[];
  notifications: NotificationItem[];
  approvals: ApprovalItem[];
  assets: MediaAsset[];
  growthEntries: GrowthEntry[];
  activities: ActivityLog[];
  toasts: ToastMessage[];
  unreadNotificationsCount: number;
  pendingApprovalsCount: number;
  toast: (text: string, kind?: ToastMessage['kind']) => void;
  dismissToast: (id: string) => void;

  // Onboarding & Settings
  completeOnboarding: (opts: {
    ownerName: string;
    agencyName: string;
    mode: OperatingMode;
    loadDemoData: boolean;
    niche: string;
  }) => Promise<void>;
  updateSettings: (patch: Partial<AgencySettings>) => Promise<void>;
  updateAgentConfig: (agentId: AgentId, patch: Partial<AgentConfig>) => Promise<void>;

  // Messaging & Voice Chat
  sendChatMessage: (opts: {
    agentId: AgentId;
    text: string;
    projectId?: string | null;
    attachments?: MessageAttachment[];
    isVoiceTranscript?: boolean;
  }) => Promise<ChatMessage | null>;
  clearAgentChat: (agentId: AgentId) => Promise<void>;
  sendWarRoomMessage: (opts: {
    text: string;
    targetAgentIds: AgentId[];
    focusedAgentId?: AgentId | null;
    projectId?: string | null;
    isVoiceTranscript?: boolean;
    onProgress?: (agentId: AgentId, index: number, total: number) => void;
    shouldStop?: () => boolean;
  }) => Promise<WarRoomMessage[]>;
  clearWarRoom: () => Promise<void>;

  // Projects & Pipeline Actions
  createReelProject: (input: CreateProjectInput) => Promise<ReelProject>;
  updateProject: (projectId: string, updater: (p: ReelProject) => ReelProject) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  runStageAction: (projectId: string, stage: PipelineStageKey) => Promise<void>;
  saveScriptVersion: (projectId: string, draft: Omit<ScriptVersion, 'id' | 'version' | 'createdAt'>) => Promise<void>;
  updateProjectScenes: (projectId: string, scenes: SceneItem[]) => Promise<void>;
  attachSceneMedia: (projectId: string, sceneId: string, file: File) => Promise<MediaAsset>;
  saveSceneVoiceRecording: (projectId: string, sceneId: string, blob: Blob, durationSec: number) => Promise<MediaAsset>;
  saveRenderedFinalVideo: (projectId: string, blob: Blob) => Promise<MediaAsset>;
  saveProjectCover: (projectId: string, file: File) => Promise<MediaAsset>;
  generateSceneAIImage: (projectId: string, sceneId: string) => Promise<MediaAsset | null>;
  generateSceneStudioSlide: (projectId: string, sceneId: string) => Promise<MediaAsset | null>;
  generateAllMissingSlides: (projectId: string) => Promise<number>;
  generateProjectCoverArt: (projectId: string, mode: 'studio' | 'ai') => Promise<MediaAsset | null>;
  runFullAutoPipeline: (projectId: string, onStep?: (label: string) => void) => Promise<void>;
  uploadAsset: (opts: {
    file: File | Blob;
    name: string;
    mimeType: string;
    projectId: string | null;
    sceneId?: string;
    category: MediaAssetCategory;
    source?: MediaAsset['source'];
    durationSec?: number;
  }) => Promise<MediaAsset>;
  deleteAsset: (assetId: string) => Promise<void>;

  // Tasks & Handoffs
  createTask: (opts: {
    projectId: string | null;
    assignedAgentId: AgentId;
    assignedBy?: AgentId | 'owner';
    title: string;
    description: string;
    priority: TaskPriority;
    stage?: PipelineStageKey;
    deadline?: string;
    handoffTo?: AgentId;
  }) => Promise<TaskItem>;
  updateTaskStatus: (taskId: string, status: TaskStatus, note?: string) => Promise<void>;
  handoffTask: (taskId: string, targetAgentId: AgentId, note?: string) => Promise<void>;
  retryTask: (taskId: string) => Promise<void>;

  // Complaints & Accountability
  createComplaint: (opts: {
    projectId: string | null;
    taskId?: string | null;
    responsibleAgentId: AgentId;
    reportedBy: AgentId | 'owner';
    severity: ComplaintItem['severity'];
    title: string;
    issueDetails: string;
    correctionAction?: string;
  }) => Promise<ComplaintItem>;
  updateComplaintStatus: (complaintId: string, status: ComplaintItem['status'], note?: string) => Promise<void>;

  // Notifications
  pushNotification: (opts: {
    type: NotificationType;
    title: string;
    body: string;
    projectId?: string | null;
    agentId?: AgentId;
  }) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  // Approvals
  requestApproval: (opts: {
    projectId: string;
    type: ApprovalItem['type'];
    title: string;
    summary: string;
    requestedBy: AgentId;
  }) => Promise<ApprovalItem>;
  decideApproval: (
    approvalId: string,
    decision: 'approved' | 'rejected' | 'revision_requested',
    note: string
  ) => Promise<void>;

  // Growth
  addGrowthEntry: (entry: Omit<GrowthEntry, 'id' | 'createdAt'>) => Promise<void>;
  deleteGrowthEntry: (id: string) => Promise<void>;

  // Backup / Reset
  exportData: (includeMedia: boolean) => Promise<AgencySnapshot>;
  importData: (snapshot: AgencySnapshot) => Promise<{ restoredMedia: number; skippedMedia: number }>;
  loadDemoSample: () => Promise<void>;
  factoryReset: () => Promise<void>;
}

const AgencyContext = createContext<AgencyContextValue | null>(null);

export const AgencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [route, setRoute] = useState<RouteState>(() => loadLastRoute());
  const [settings, setSettings] = useState<AgencySettings>(DEFAULT_SETTINGS);
  const [agents, setAgents] = useState<AgentConfig[]>(DEFAULT_AGENTS);
  const [projects, setProjects] = useState<ReelProject[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [warRoomMessages, setWarRoomMessages] = useState<WarRoomMessage[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [growthEntries, setGrowthEntries] = useState<GrowthEntry[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toastTimers = useRef<Record<string, number>>({});
  const projectsRef = useRef<ReelProject[]>(projects);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);

  const toast = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    const id = makeId('tst');
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      delete toastTimers.current[id];
    }, 3600);
    toastTimers.current[id] = timer;
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (toastTimers.current[id]) {
      window.clearTimeout(toastTimers.current[id]);
      delete toastTimers.current[id];
    }
  }, []);

  const navigate = useCallback((next: RouteState) => {
    setRoute(next);
    saveLastRoute(next);
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    });
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Hydrate everything from IndexedDB
  const hydrateFromDB = useCallback(async () => {
    try {
      const [
        storedSettings,
        storedAgents,
        storedProjects,
        storedTasks,
        storedMessages,
        storedWarRoom,
        storedComplaints,
        storedNotifications,
        storedApprovals,
        storedAssets,
        storedGrowth,
        storedActivities,
      ] = await Promise.all([
        getById<{ id: string; value: AgencySettings }>('meta', 'settings'),
        getAll<AgentConfig>('agents'),
        getAll<ReelProject>('projects'),
        getAll<TaskItem>('tasks'),
        getAll<ChatMessage>('messages'),
        getAll<WarRoomMessage>('war_room'),
        getAll<ComplaintItem>('complaints'),
        getAll<NotificationItem>('notifications'),
        getAll<ApprovalItem>('approvals'),
        getAll<MediaAsset>('assets'),
        getAll<GrowthEntry>('growth'),
        getAll<ActivityLog>('activities'),
      ]);

      if (storedSettings?.value) {
        // Merge provider list & auto-migrate retired Gemini model IDs
        const mergedProviders = DEFAULT_SETTINGS.providers.map((dp) => {
          const existing = storedSettings.value.providers?.find((p) => p.id === dp.id);
          if (!existing) return dp;
          const merged = { ...dp, ...existing };
          if (merged.id === 'gemini' && /^gemini-(1\.0|1\.5|2\.0)-/i.test(merged.model.trim())) {
            merged.model = 'gemini-3.5-flash-lite';
          }
          return merged;
        });
        setSettings({ ...DEFAULT_SETTINGS, ...storedSettings.value, providers: mergedProviders });
      } else {
        setSettings(DEFAULT_SETTINGS);
      }

      if (storedAgents.length > 0) {
        // Keep all 13 default agents present even after schema updates
        const byId = new Map(storedAgents.map((a) => [a.id, a]));
        const merged = DEFAULT_AGENTS.map((da) => (byId.has(da.id) ? { ...da, ...byId.get(da.id)! } : da));
        setAgents(merged);
      } else {
        await putMany('agents', DEFAULT_AGENTS);
        setAgents(DEFAULT_AGENTS);
      }

      setProjects(storedProjects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setTasks(storedTasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setMessages(storedMessages.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      setWarRoomMessages(storedWarRoom.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
      setComplaints(storedComplaints.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setNotifications(storedNotifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setApprovals(storedApprovals.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setAssets(storedAssets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setGrowthEntries(storedGrowth.sort((a, b) => b.date.localeCompare(a.date)));
      setActivities(storedActivities.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    } catch (err) {
      console.error('Failed to hydrate IndexedDB:', err);
      toast('Storage error — using in-memory defaults.', 'warning');
    } finally {
      setReady(true);
    }
  }, [toast]);

  useEffect(() => {
    hydrateFromDB();
  }, [hydrateFromDB]);

  const logActivity = useCallback(async (agentId: ActivityLog['agentId'], action: string, detail: string, projectId?: string | null) => {
    const entry: ActivityLog = {
      id: makeId('act'),
      agentId,
      action,
      detail,
      projectId: projectId ?? null,
      createdAt: new Date().toISOString(),
    };
    setActivities((prev) => [entry, ...prev].slice(0, 80));
    await putOne('activities', entry);
  }, []);

  const pushNotification = useCallback(
    async (opts: {
      type: NotificationType;
      title: string;
      body: string;
      projectId?: string | null;
      agentId?: AgentId;
    }) => {
      const item: NotificationItem = {
        id: makeId('ntf'),
        type: opts.type,
        title: opts.title,
        body: opts.body,
        projectId: opts.projectId ?? null,
        agentId: opts.agentId,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [item, ...prev]);
      await putOne('notifications', item);
      if (settings.browserNotificationsEnabled) {
        showBrowserNotification(opts.title, opts.body);
      }
    },
    [settings.browserNotificationsEnabled]
  );

  const updateSettings = useCallback(async (patch: Partial<AgencySettings>) => {
    setSettings((prev) => {
      const next: AgencySettings = { ...prev, ...patch, updatedAt: new Date().toISOString() };
      putOne('meta', { id: 'settings', value: next }).catch(console.error);
      return next;
    });
  }, []);

  const updateAgentConfig = useCallback(async (agentId: AgentId, patch: Partial<AgentConfig>) => {
    setAgents((prev) => {
      const next = prev.map((a) => (a.id === agentId ? { ...a, ...patch } : a));
      const updated = next.find((a) => a.id === agentId);
      if (updated) putOne('agents', updated).catch(console.error);
      return next;
    });
  }, []);

  const loadDemoSample = useCallback(async () => {
    const seed = buildDemoSeed();
    await Promise.all([
      putMany('projects', seed.projects),
      putMany('tasks', seed.tasks),
      putMany('messages', seed.messages),
      putMany('complaints', seed.complaints),
      putMany('notifications', seed.notifications),
      putMany('approvals', seed.approvals),
      putMany('growth', seed.growthEntries),
      putMany('activities', seed.activities),
    ]);
    setProjects(seed.projects);
    setTasks(seed.tasks);
    setMessages(seed.messages);
    setComplaints(seed.complaints);
    setNotifications(seed.notifications);
    setApprovals(seed.approvals);
    setGrowthEntries(seed.growthEntries);
    setActivities(seed.activities);
    toast('Loaded clearly labeled Demo Mode sample project (REEL-001).', 'success');
  }, [toast]);

  const completeOnboarding = useCallback(
    async (opts: {
      ownerName: string;
      agencyName: string;
      mode: OperatingMode;
      loadDemoData: boolean;
      niche: string;
    }) => {
      const nextSettings: AgencySettings = {
        ...settings,
        ownerName: opts.ownerName.trim() || 'Piyush',
        agencyName: opts.agencyName.trim() || 'PIYUSH AI AGENCY',
        operatingMode: opts.mode,
        defaultNiche: opts.niche.trim() || settings.defaultNiche,
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      };
      setSettings(nextSettings);
      setOnboardedFlag(true);
      await putOne('meta', { id: 'settings', value: nextSettings });
      await putMany('agents', DEFAULT_AGENTS);
      setAgents(DEFAULT_AGENTS);

      if (opts.loadDemoData && projects.length === 0) {
        await loadDemoSample();
      } else if (messages.length === 0) {
        const welcomeMsg: ChatMessage = {
          id: makeId('msg'),
          agentId: 'manager',
          sender: 'agent',
          senderAgentId: 'manager',
          text:
            opts.mode === 'manual'
              ? `Welcome, ${nextSettings.ownerName}. Manual Mode is active—no AI APIs will be called. Use structured templates, upload media, record voice clips, and manage your Reel workflow freely.`
              : `Welcome, ${nextSettings.ownerName}. ${nextSettings.agencyName} is online in ${
                  opts.mode === 'real_ai' ? 'Real AI Mode (configure your free provider in Settings)' : 'Demo Mode'
                }. Submit a Reel in the Inbox to begin!`,
          source: opts.mode === 'manual' ? 'manual_template' : opts.mode === 'demo' ? 'demo_simulated' : 'system',
          createdAt: new Date().toISOString(),
        };
        setMessages([welcomeMsg]);
        await putOne('messages', welcomeMsg);
      }
      navigate({ name: 'dashboard' });
    },
    [settings, projects.length, messages.length, loadDemoSample, navigate]
  );

  const uploadAsset = useCallback(
    async (opts: {
      file: File | Blob;
      name: string;
      mimeType: string;
      projectId: string | null;
      sceneId?: string;
      category: MediaAssetCategory;
      source?: MediaAsset['source'];
      durationSec?: number;
    }): Promise<MediaAsset> => {
      const asset: MediaAsset = {
        id: makeId('ast'),
        projectId: opts.projectId,
        sceneId: opts.sceneId,
        category: opts.category,
        name: opts.name,
        mimeType: opts.mimeType || opts.file.type || 'application/octet-stream',
        sizeBytes: opts.file.size,
        durationSec: opts.durationSec,
        blob: opts.file,
        source: opts.source ?? 'uploaded',
        createdAt: new Date().toISOString(),
      };
      setAssets((prev) => [asset, ...prev]);
      await putOne('assets', asset);
      return asset;
    },
    []
  );

  const deleteAsset = useCallback(
    async (assetId: string) => {
      setAssets((prev) => prev.filter((a) => a.id !== assetId));
      await deleteOne('assets', assetId);
      // Unlink references in projects
      setProjects((prev) => {
        const next = prev.map((p) => {
          let changed = false;
          const scenes = p.scenes.map((s) => {
            if (s.mediaAssetId === assetId) {
              changed = true;
              return { ...s, mediaAssetId: undefined };
            }
            if (s.voiceAssetId === assetId) {
              changed = true;
              return { ...s, voiceAssetId: undefined, voiceStatus: 'pending' as const };
            }
            return s;
          });
          const thumbnailAssetId = p.thumbnailAssetId === assetId ? ((changed = true), undefined) : p.thumbnailAssetId;
          const finalVideoAssetId = p.finalVideoAssetId === assetId ? ((changed = true), undefined) : p.finalVideoAssetId;
          if (!changed) return p;
          const updated: ReelProject = {
            ...p,
            scenes,
            thumbnailAssetId,
            finalVideoAssetId,
            finalVideoRendered: p.finalVideoAssetId === assetId ? false : p.finalVideoRendered,
            updatedAt: new Date().toISOString(),
          };
          putOne('projects', updated).catch(console.error);
          return updated;
        });
        return next;
      });
      toast('Asset deleted from local storage.', 'info');
    },
    [toast]
  );

  const updateProject = useCallback(async (projectId: string, updater: (p: ReelProject) => ReelProject) => {
    const nextList = projectsRef.current
      .map((p) => {
        if (p.id !== projectId) return p;
        const updated = { ...updater(p), updatedAt: new Date().toISOString() };
        putOne('projects', updated).catch(console.error);
        return updated;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    projectsRef.current = nextList;
    setProjects(nextList);
  }, []);

  const deleteProject = useCallback(
    async (projectId: string) => {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      await deleteOne('projects', projectId);
      const relatedTasks = tasks.filter((t) => t.projectId === projectId);
      for (const t of relatedTasks) await deleteOne('tasks', t.id);
      setTasks((prev) => prev.filter((t) => t.projectId !== projectId));
      toast('Project deleted.', 'info');
    },
    [tasks, toast]
  );

  const createTask = useCallback(
    async (opts: {
      projectId: string | null;
      assignedAgentId: AgentId;
      assignedBy?: AgentId | 'owner';
      title: string;
      description: string;
      priority: TaskPriority;
      stage?: PipelineStageKey;
      deadline?: string;
      handoffTo?: AgentId;
    }): Promise<TaskItem> => {
      const num = tasks.length + 101;
      const task: TaskItem = {
        id: `TSK-${num}`,
        projectId: opts.projectId,
        assignedAgentId: opts.assignedAgentId,
        assignedBy: opts.assignedBy ?? 'owner',
        title: opts.title,
        description: opts.description,
        stage: opts.stage,
        priority: opts.priority,
        status: 'Assigned',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deadline: opts.deadline,
        retries: 0,
        maxRetries: settings.maxTaskRetries || 3,
        deliverables: [],
        errorReports: [],
        revisionHistory: [],
        handoffTo: opts.handoffTo,
      };
      setTasks((prev) => [task, ...prev]);
      await putOne('tasks', task);
      await logActivity(opts.assignedBy ?? 'owner', `Assigned ${task.id}`, `${opts.title} → ${opts.assignedAgentId}`, opts.projectId);
      await pushNotification({
        type: 'new_task',
        title: `New Task: ${task.id}`,
        body: `${opts.title} assigned to ${opts.assignedAgentId.toUpperCase()}`,
        projectId: opts.projectId,
        agentId: opts.assignedAgentId,
      });
      return task;
    },
    [tasks.length, settings.maxTaskRetries, logActivity, pushNotification]
  );

  const updateTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus, note?: string) => {
      let targetTask: TaskItem | undefined;
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== taskId) return t;
          const revisionHistory = note
            ? [...t.revisionHistory, { note, by: 'owner/workflow', at: new Date().toISOString() }]
            : t.revisionHistory;
          const updated: TaskItem = { ...t, status, updatedAt: new Date().toISOString(), revisionHistory };
          targetTask = updated;
          putOne('tasks', updated).catch(console.error);
          return updated;
        })
      );
      if (targetTask) {
        await logActivity(targetTask.assignedAgentId, `Task ${targetTask.id} → ${status}`, note || targetTask.title, targetTask.projectId);
        // Auto-handoff if completed and configured
        if (status === 'Completed' && targetTask.handoffTo && settings.autoHandoffEnabled) {
          const nextAgent = targetTask.handoffTo;
          const alreadyExists = tasks.some(
            (t) => t.projectId === targetTask!.projectId && t.assignedAgentId === nextAgent && t.status !== 'Completed'
          );
          if (!alreadyExists) {
            await createTask({
              projectId: targetTask.projectId,
              assignedAgentId: nextAgent,
              assignedBy: targetTask.assignedAgentId,
              title: `Follow-up from ${targetTask.id}: ${targetTask.title}`,
              description: `Automatic handoff after ${targetTask.assignedAgentId} completed ${targetTask.id}.`,
              priority: targetTask.priority,
            });
          }
        }
      }
    },
    [logActivity, settings.autoHandoffEnabled, tasks, createTask]
  );

  const handoffTask = useCallback(
    async (taskId: string, targetAgentId: AgentId, note?: string) => {
      const existing = tasks.find((t) => t.id === taskId);
      if (!existing) return;
      const updated: TaskItem = {
        ...existing,
        assignedAgentId: targetAgentId,
        assignedBy: existing.assignedAgentId,
        status: 'Assigned',
        updatedAt: new Date().toISOString(),
        revisionHistory: [
          ...existing.revisionHistory,
          { note: note || `Handed off to ${targetAgentId}`, by: existing.assignedAgentId, at: new Date().toISOString() },
        ],
      };
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      await putOne('tasks', updated);

      // Leave an inter-agent note in target agent's chat memory
      const handoffMsg: ChatMessage = {
        id: makeId('msg'),
        agentId: targetAgentId,
        sender: 'system',
        senderAgentId: existing.assignedAgentId,
        recipientAgentId: targetAgentId,
        text: `Handoff received from ${existing.assignedAgentId.toUpperCase()} — [${existing.id}] ${existing.title}${note ? `\nNote: ${note}` : ''}`,
        source: 'system',
        projectId: existing.projectId,
        taskId: existing.id,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, handoffMsg]);
      await putOne('messages', handoffMsg);
      await logActivity(existing.assignedAgentId, `Handed off ${existing.id}`, `→ ${targetAgentId.toUpperCase()}`, existing.projectId);
      toast(`Task ${existing.id} handed off to ${targetAgentId.toUpperCase()}.`, 'success');
    },
    [tasks, logActivity, toast]
  );

  const createComplaint = useCallback(
    async (opts: {
      projectId: string | null;
      taskId?: string | null;
      responsibleAgentId: AgentId;
      reportedBy: AgentId | 'owner';
      severity: ComplaintItem['severity'];
      title: string;
      issueDetails: string;
      correctionAction?: string;
    }): Promise<ComplaintItem> => {
      const item: ComplaintItem = {
        id: `CMP-${String(complaints.length + 1).padStart(3, '0')}`,
        projectId: opts.projectId,
        taskId: opts.taskId ?? null,
        responsibleAgentId: opts.responsibleAgentId,
        reportedBy: opts.reportedBy,
        severity: opts.severity,
        title: opts.title,
        issueDetails: opts.issueDetails,
        correctionAction: opts.correctionAction ?? 'Pending correction assignment.',
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      setComplaints((prev) => [item, ...prev]);
      await putOne('complaints', item);
      await logActivity(opts.reportedBy, `Filed ${item.id}`, `${opts.title} (against ${opts.responsibleAgentId})`, opts.projectId);
      await pushNotification({
        type: opts.severity === 'critical' || opts.severity === 'high' ? 'script_rejected' : 'input_needed',
        title: `Complaint ${item.id}: ${opts.title}`,
        body: `Assigned accountability to ${opts.responsibleAgentId.toUpperCase()}. Manager notified.`,
        projectId: opts.projectId,
        agentId: opts.responsibleAgentId,
      });
      return item;
    },
    [complaints.length, logActivity, pushNotification]
  );

  const updateComplaintStatus = useCallback(
    async (complaintId: string, status: ComplaintItem['status'], note?: string) => {
      let target: ComplaintItem | undefined;
      setComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          const updated: ComplaintItem = {
            ...c,
            status,
            correctionAction: note ? note : c.correctionAction,
            resolvedAt: status === 'resolved' ? new Date().toISOString() : c.resolvedAt,
          };
          target = updated;
          putOne('complaints', updated).catch(console.error);
          return updated;
        })
      );
      if (target) {
        if (status === 'correction_assigned') {
          await createTask({
            projectId: target.projectId,
            assignedAgentId: target.responsibleAgentId,
            assignedBy: 'manager',
            title: `Fix ${target.id}: ${target.title}`,
            description: `${target.issueDetails}\nRequired Action: ${note || target.correctionAction}`,
            priority: target.severity === 'critical' ? 'Urgent' : 'High',
          });
        }
        await logActivity('manager', `Complaint ${target.id} → ${status}`, note || target.title, target.projectId);
      }
    },
    [createTask, logActivity]
  );

  const retryTask = useCallback(
    async (taskId: string) => {
      const existing = tasks.find((t) => t.id === taskId);
      if (!existing) return;
      if (!canRetryTask(existing)) {
        const blocked: TaskItem = {
          ...existing,
          status: 'Blocked',
          errorReports: [...existing.errorReports, `Retry limit (${existing.maxRetries}) reached. Escalated to AI Manager.`],
          updatedAt: new Date().toISOString(),
        };
        setTasks((prev) => prev.map((t) => (t.id === taskId ? blocked : t)));
        await putOne('tasks', blocked);
        await createComplaint({
          projectId: existing.projectId,
          taskId: existing.id,
          responsibleAgentId: existing.assignedAgentId,
          reportedBy: 'manager',
          severity: 'high',
          title: `Loop/Retry Escalation on ${existing.id}`,
          issueDetails: `Task exceeded max retries (${existing.maxRetries}). Manual owner or Manager intervention required.`,
        });
        toast(`Retry limit reached — escalated ${existing.id} to AI Manager.`, 'warning');
        return;
      }

      const retried: TaskItem = {
        ...existing,
        retries: existing.retries + 1,
        status: 'In Progress',
        updatedAt: new Date().toISOString(),
        revisionHistory: [
          ...existing.revisionHistory,
          { note: `Retry #${existing.retries + 1} of ${existing.maxRetries}`, by: 'manager', at: new Date().toISOString() },
        ],
      };
      setTasks((prev) => prev.map((t) => (t.id === taskId ? retried : t)));
      await putOne('tasks', retried);
      toast(`Retrying ${existing.id} (${retried.retries}/${retried.maxRetries}).`, 'info');
    },
    [tasks, createComplaint, toast]
  );

  const requestApproval = useCallback(
    async (opts: {
      projectId: string;
      type: ApprovalItem['type'];
      title: string;
      summary: string;
      requestedBy: AgentId;
    }): Promise<ApprovalItem> => {
      const item: ApprovalItem = {
        id: makeId('apr'),
        projectId: opts.projectId,
        type: opts.type,
        title: opts.title,
        summary: opts.summary,
        requestedBy: opts.requestedBy,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      setApprovals((prev) => [item, ...prev]);
      await putOne('approvals', item);
      await pushNotification({
        type: 'approval_required',
        title: `Approval Required: ${opts.title}`,
        body: opts.summary,
        projectId: opts.projectId,
        agentId: opts.requestedBy,
      });
      return item;
    },
    [pushNotification]
  );

  const decideApproval = useCallback(
    async (approvalId: string, decision: 'approved' | 'rejected' | 'revision_requested', note: string) => {
      const existing = approvals.find((a) => a.id === approvalId);
      if (!existing) return;
      const updated: ApprovalItem = {
        ...existing,
        status: decision,
        ownerNote: note,
        decidedAt: new Date().toISOString(),
      };
      setApprovals((prev) => prev.map((a) => (a.id === approvalId ? updated : a)));
      await putOne('approvals', updated);

      await updateProject(existing.projectId, (p) => {
        const mappedDecision = decision === 'revision_requested' ? 'revision' : decision;
        const approvalsHistory = [
          { id: makeId('aph'), item: existing.title, decision: mappedDecision as 'approved' | 'rejected' | 'revision', note, at: new Date().toISOString() },
          ...p.approvals,
        ];
        let publishing = p.publishing;
        let status = p.status;
        if (existing.type === 'publishing' && decision === 'approved') {
          publishing = { ...p.publishing, approvedByOwner: true, approvedAt: new Date().toISOString(), status: 'approved' };
          status = 'completed';
        }
        return { ...p, approvals: approvalsHistory, publishing, status, completedAt: status === 'completed' ? new Date().toISOString() : p.completedAt };
      });

      if (decision !== 'approved') {
        await createComplaint({
          projectId: existing.projectId,
          responsibleAgentId: existing.requestedBy,
          reportedBy: 'owner',
          severity: decision === 'rejected' ? 'high' : 'medium',
          title: `Owner ${decision === 'rejected' ? 'Rejected' : 'Requested Revision on'}: ${existing.title}`,
          issueDetails: note || 'Owner requested changes before approval.',
          correctionAction: `Revise and resubmit ${existing.title}.`,
        });
      }

      await logActivity('owner', `Approval ${decision}`, `${existing.title}${note ? ` — ${note}` : ''}`, existing.projectId);
      toast(`Marked "${existing.title}" as ${decision.replace('_', ' ')}.`, decision === 'approved' ? 'success' : 'warning');
    },
    [approvals, updateProject, createComplaint, logActivity, toast]
  );

  const createReelProject = useCallback(
    async (input: CreateProjectInput): Promise<ReelProject> => {
      const id = makeId('proj');
      const code = `REEL-${String(projects.length + 1).padStart(3, '0')}`;
      const refAssetIds: string[] = [];

      if (input.referenceFiles?.length) {
        for (const f of input.referenceFiles) {
          const asset = await uploadAsset({
            file: f,
            name: f.name,
            mimeType: f.type,
            projectId: id,
            category: 'reference',
            source: 'uploaded',
          });
          refAssetIds.push(asset.id);
        }
      }

      if (input.voiceInstructionBlob) {
        const va = await uploadAsset({
          file: input.voiceInstructionBlob,
          name: `${code}-voice-brief.webm`,
          mimeType: input.voiceInstructionBlob.type || 'audio/webm',
          projectId: id,
          category: 'voice_recording',
          source: 'recorded',
        });
        refAssetIds.push(va.id);
      }

      const stageStatus = createEmptyStageStatus();
      stageStatus.research = 'in_progress';

      const project: ReelProject = {
        id,
        code,
        title: input.title.trim() || `Untitled Reel ${code}`,
        goal: input.goal.trim() || 'High retention & practical value',
        niche: input.niche.trim() || settings.defaultNiche,
        referenceUrl: input.referenceUrl.trim(),
        referenceNotes: input.referenceNotes.trim(),
        referenceAssetIds: refAssetIds,
        isDemoData: settings.operatingMode === 'demo',
        status: 'active',
        stageStatus,
        researchReport: '',
        researchLimitationsNote:
          input.referenceUrl && !input.referenceFiles?.length && !input.referenceNotes
            ? 'Bare Instagram URL supplied — external Reels cannot be directly scraped without API access. Please upload screenshots, video, or notes.'
            : '',
        scriptVersions: [],
        qualityReports: [],
        scenes: [],
        finalVideoRendered: false,
        musicNotes: 'Use royalty-free audio from Instagram Audio Library.',
        exportResolution: '1080x1920',
        publishing: {
          openingText: '',
          caption: '',
          hashtags: ['#ContentCreatorIndia', '#InstagramReels'],
          keywords: [],
          locationSuggestion: '',
          altText: '',
          coverPrompt: '',
          postingRecommendations: 'Review audience active window in Instagram Insights and track saves/watch time after 48h.',
          checklist: [
            { id: 'c1', label: 'All voiceover clips recorded & reviewed', done: false },
            { id: 'c2', label: 'Visual assets uploaded for every scene', done: false },
            { id: 'c3', label: 'Final 9:16 video rendered & audited', done: false },
            { id: 'c4', label: 'Grid-safe Reel cover attached', done: false },
            { id: 'c5', label: 'Caption, hashtags & alt text proofread', done: false },
            { id: 'c6', label: 'Owner (Piyush) final approval granted', done: false },
          ],
          approvedByOwner: false,
          status: 'draft',
        },
        approvals: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      projectsRef.current = [project, ...projectsRef.current];
      setProjects(projectsRef.current);
      await putOne('projects', project);

      // Start Researcher workflow automatically
      await createTask({
        projectId: id,
        assignedAgentId: 'researcher',
        assignedBy: 'manager',
        title: `Research Reference for ${code}`,
        description: `Analyze submitted notes/media for "${project.title}". Flag inaccessible URLs honestly.`,
        priority: 'High',
        stage: 'research',
        handoffTo: 'strategist',
      });

      await logActivity('owner', `Created ${code}`, project.title, id);
      toast(`${code} created & assigned to Researcher.`, 'success');
      return project;
    },
    [projects.length, settings.defaultNiche, settings.operatingMode, uploadAsset, createTask, logActivity, toast]
  );

  const runStageAction = useCallback(
    async (projectId: string, stage: PipelineStageKey) => {
      const project = projectsRef.current.find((p) => p.id === projectId);
      if (!project) return;
      const source: ResponseSource =
        settings.operatingMode === 'real_ai' && getActiveProvider(settings)
          ? 'real_ai'
          : settings.operatingMode === 'demo'
            ? 'demo_simulated'
            : 'manual_template';

      if (stage === 'research') {
        let report = buildGeneratedResearchReport(project, source === 'real_ai' ? 'demo_simulated' : source);
        let finalSource: ResponseSource = source;
        if (source === 'real_ai') {
          const agent = agents.find((a) => a.id === 'researcher')!;
          const res = await generateAgentReply({
            agent,
            userMessage: `Write a structured Instagram Reel research report for "${project.title}". Goal: ${project.goal}. Niche: ${project.niche}. Reference URL: ${project.referenceUrl || 'none'}. Notes: ${project.referenceNotes || 'none'}. Never claim you watched an inaccessible Instagram URL.`,
            history: [],
            settings,
            project,
            allTasks: tasks,
            allProjects: projects,
            growthEntries,
          });
          if (res.error) {
            toast(res.error, 'error');
            return;
          }
          report = res.text;
          finalSource = res.source;
        }
        await updateProject(projectId, (p) => ({
          ...p,
          researchReport: report,
          researchSource: finalSource,
          stageStatus: { ...p.stageStatus, research: 'approved', script: p.stageStatus.script === 'pending' ? 'in_progress' : p.stageStatus.script },
        }));
        await logActivity('researcher', 'Completed research report', project.code, projectId);
        toast(`Research report saved for ${project.code}. Handed off to Strategist.`, 'success');
        return;
      }

      if (stage === 'script') {
        let draft = buildGeneratedScriptVersion(project, source === 'real_ai' ? 'demo_simulated' : source);
        if (source === 'real_ai') {
          try {
            draft = await runRealScriptStage({ settings, agents, project, tasks, projects, growthEntries });
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Real AI script generation failed.', 'error');
            return;
          }
        }
        await updateProject(projectId, (p) => ({
          ...p,
          scriptVersions: [...p.scriptVersions, draft],
          stageStatus: { ...p.stageStatus, script: 'approved', quality_check: 'in_progress' },
        }));
        await logActivity('strategist', `Drafted Script v${draft.version}`, `${project.code} (${draft.source})`, projectId);
        toast(`Script v${draft.version} saved for ${project.code}. Ready for Quality Inspector.`, 'success');
        return;
      }

      if (stage === 'quality_check') {
        let qa = runScriptInspection(project, source === 'real_ai' ? 'manual_template' : source);
        if (source === 'real_ai') {
          try {
            qa = await runRealQAStage({ settings, agents, project, tasks, projects, growthEntries });
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Real AI QA failed.', 'error');
            return;
          }
        }
        await updateProject(projectId, (p) => ({
          ...p,
          qualityReports: [qa, ...p.qualityReports],
          scriptVersions: p.scriptVersions.map((s, i) =>
            i === p.scriptVersions.length - 1
              ? { ...s, status: qa.status === 'APPROVED' ? 'approved' : qa.status === 'REJECTED' ? 'rejected' : 'needs_revision' }
              : s
          ),
          stageStatus: {
            ...p.stageStatus,
            quality_check: qa.status === 'APPROVED' ? 'approved' : 'revision_required',
            blueprint: qa.status === 'APPROVED' ? 'in_progress' : p.stageStatus.blueprint,
          },
        }));
        if (qa.status !== 'APPROVED') {
          await createComplaint({
            projectId,
            responsibleAgentId: 'strategist',
            reportedBy: 'inspector',
            severity: qa.status === 'REJECTED' ? 'high' : 'medium',
            title: `Script QA ${qa.status} (${project.code})`,
            issueDetails: qa.issues.join('; ') || qa.summary,
            correctionAction: 'Revise script hook/body/CTA and resubmit for QA.',
          });
          toast(`Quality Inspector flagged issues (${qa.status}) — complaint filed.`, 'warning');
        } else {
          if (settings.requireOwnerApprovalForScript) {
            await requestApproval({
              projectId,
              type: 'script',
              title: `${project.code} Script Approval`,
              summary: 'Quality Inspector approved the script. Confirm before moving to production.',
              requestedBy: 'inspector',
            });
          }
          toast(`Script passed Quality Inspector QA!`, 'success');
        }
        return;
      }

      if (stage === 'blueprint' || stage === 'prompts') {
        let scenes = project.scenes.length > 0 ? project.scenes : buildBlueprintScenes(project);
        if (stage === 'blueprint' && source === 'real_ai') {
          try {
            scenes = await runRealBlueprintStage({ settings, agents, project, tasks, projects, growthEntries });
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Real AI blueprint failed.', 'error');
            return;
          }
        }
        await updateProject(projectId, (p) => ({
          ...p,
          scenes,
          stageStatus: {
            ...p.stageStatus,
            blueprint: 'approved',
            prompts: stage === 'prompts' ? 'approved' : p.stageStatus.prompts === 'pending' ? 'in_progress' : p.stageStatus.prompts,
            assets: stage === 'prompts' ? 'in_progress' : p.stageStatus.assets,
            voice: stage === 'prompts' ? 'in_progress' : p.stageStatus.voice,
          },
        }));
        if (stage === 'prompts') {
          await pushNotification({
            type: 'voice_required',
            title: `Voice Recording Needed (${project.code})`,
            body: `${scenes.filter((s) => s.piyushVoiceRequired).length} scenes ready in Recording Studio.`,
            projectId,
            agentId: 'voice',
          });
        }
        toast(stage === 'blueprint' ? `Generated ${scenes.length} scene blueprint cards.` : `Visual prompts locked for ${scenes.length} scenes.`, 'success');
        return;
      }

      if (stage === 'assets') {
        const missing = project.scenes.filter((s) => !s.mediaAssetId).length;
        if (missing > 0) {
          toast(`${missing} scene(s) still have NO real media uploaded. Creator 2 will not mark this complete.`, 'warning');
          await updateProject(projectId, (p) => ({
            ...p,
            stageStatus: { ...p.stageStatus, assets: 'in_progress' },
          }));
          return;
        }
        await updateProject(projectId, (p) => ({ ...p, stageStatus: { ...p.stageStatus, assets: 'approved' } }));
        toast('All scene visual assets verified & approved!', 'success');
        return;
      }

      if (stage === 'voice') {
        const missing = project.scenes.filter((s) => s.piyushVoiceRequired && !s.voiceAssetId).length;
        if (missing > 0) {
          toast(`${missing} required voice clip(s) missing. Record them in Recording Studio first.`, 'warning');
          return;
        }
        await updateProject(projectId, (p) => ({ ...p, stageStatus: { ...p.stageStatus, voice: 'approved' } }));
        toast('All voice recordings verified! Manager notified.', 'success');
        return;
      }

      if (stage === 'editing') {
        navigate({ name: 'editor', projectId });
        return;
      }

      if (stage === 'final_audit') {
        const audit = runFinalProjectAudit(project, source === 'real_ai' ? 'manual_template' : source);
        await updateProject(projectId, (p) => ({
          ...p,
          qualityReports: [audit, ...p.qualityReports],
          stageStatus: {
            ...p.stageStatus,
            final_audit: audit.status === 'APPROVED' ? 'approved' : 'revision_required',
          },
        }));
        if (audit.status !== 'APPROVED') {
          await createComplaint({
            projectId,
            responsibleAgentId: 'editor',
            reportedBy: 'auditor',
            severity: 'high',
            title: `Final Audit Blocked (${project.code})`,
            issueDetails: audit.issues.join(' | '),
            correctionAction: 'Upload missing assets/voices and render final video before re-audit.',
          });
          toast(`Final Audit blocked: ${audit.issues.length} missing item(s).`, 'warning');
        } else {
          await requestApproval({
            projectId,
            type: 'final_video',
            title: `${project.code} Final Release`,
            summary: 'All Final Auditor checks passed. Ready for owner approval.',
            requestedBy: 'auditor',
          });
          toast('Final Audit PASSED! Sent to Approval Center.', 'success');
        }
        return;
      }

      if (stage === 'thumbnail') {
        const prompt = `Bold 2–4 word headline "${project.title.slice(0, 22).toUpperCase()}", obsidian matte dark background, warm studio brass accent light, centered safe inside 4:5 Instagram profile grid crop, photorealistic, high contrast.`;
        await updateProject(projectId, (p) => ({
          ...p,
          publishing: { ...p.publishing, coverPrompt: prompt },
          stageStatus: { ...p.stageStatus, thumbnail: p.thumbnailAssetId ? 'approved' : 'under_review' },
        }));
        toast('Reel cover prompt prepared by Thumbnail Artist.', 'success');
        return;
      }

      if (stage === 'publishing') {
        if (source === 'real_ai') {
          try {
            const kit = await runRealPublishingStage({ settings, agents, project, tasks, projects, growthEntries });
            await updateProject(projectId, (p) => ({
              ...p,
              publishing: {
                ...p.publishing,
                openingText: kit.openingText,
                caption: kit.caption,
                hashtags: kit.hashtags,
                keywords: kit.keywords,
                altText: kit.altText,
                coverPrompt: kit.coverPrompt,
                status: 'ready',
              },
              stageStatus: { ...p.stageStatus, publishing: 'under_review' },
            }));
            await logActivity('publisher', 'Generated Real AI publishing kit', project.code, projectId);
            toast('Real AI publishing kit generated!', 'success');
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Publishing kit AI generation failed.', 'error');
          }
        }
        navigate({ name: 'publishing', projectId });
      }
    },
    [projects, settings, agents, tasks, growthEntries, updateProject, logActivity, toast, createComplaint, requestApproval, pushNotification, navigate]
  );

  const saveScriptVersion = useCallback(
    async (projectId: string, draft: Omit<ScriptVersion, 'id' | 'version' | 'createdAt'>) => {
      await updateProject(projectId, (p) => {
        const version = p.scriptVersions.length + 1;
        const item: ScriptVersion = {
          ...draft,
          id: makeId('scr'),
          version,
          createdAt: new Date().toISOString(),
        };
        return {
          ...p,
          scriptVersions: [...p.scriptVersions, item],
          stageStatus: { ...p.stageStatus, script: 'under_review' },
        };
      });
      toast('New script version saved.', 'success');
    },
    [updateProject, toast]
  );

  const updateProjectScenes = useCallback(
    async (projectId: string, scenes: SceneItem[]) => {
      await updateProject(projectId, (p) => ({ ...p, scenes }));
    },
    [updateProject]
  );

  const attachSceneMedia = useCallback(
    async (projectId: string, sceneId: string, file: File): Promise<MediaAsset> => {
      const cat: MediaAssetCategory = file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'music' : 'image';
      const asset = await uploadAsset({
        file,
        name: file.name,
        mimeType: file.type,
        projectId,
        sceneId,
        category: cat,
        source: 'uploaded',
      });
      await updateProject(projectId, (p) => {
        const scenes = p.scenes.map((s) => (s.id === sceneId ? { ...s, mediaAssetId: asset.id } : s));
        const allAttached = scenes.length > 0 && scenes.every((s) => !!s.mediaAssetId);
        return {
          ...p,
          scenes,
          stageStatus: { ...p.stageStatus, assets: allAttached ? 'approved' : 'in_progress' },
        };
      });
      toast(`Attached "${file.name}" to scene.`, 'success');
      return asset;
    },
    [uploadAsset, updateProject, toast]
  );

  const saveSceneVoiceRecording = useCallback(
    async (projectId: string, sceneId: string, blob: Blob, durationSec: number): Promise<MediaAsset> => {
      const proj = projects.find((p) => p.id === projectId);
      const scn = proj?.scenes.find((s) => s.id === sceneId);
      const asset = await uploadAsset({
        file: blob,
        name: `${proj?.code ?? 'REEL'}-scene-${scn?.sceneNumber ?? 'X'}-voice.webm`,
        mimeType: blob.type || 'audio/webm',
        projectId,
        sceneId,
        category: 'voice_recording',
        source: 'recorded',
        durationSec,
      });
      await updateProject(projectId, (p) => {
        const scenes = p.scenes.map((s) =>
          s.id === sceneId ? { ...s, voiceAssetId: asset.id, voiceStatus: 'recorded' as const } : s
        );
        const allDone = scenes.filter((s) => s.piyushVoiceRequired).every((s) => !!s.voiceAssetId);
        if (allDone) {
          pushNotification({
            type: 'revision_done',
            title: `All Voice Recordings Ready (${p.code})`,
            body: `Voice Coordinator notified AI Manager — ready for editing!`,
            projectId,
            agentId: 'voice',
          }).catch(console.error);
        }
        return {
          ...p,
          scenes,
          stageStatus: { ...p.stageStatus, voice: allDone ? 'approved' : 'in_progress' },
        };
      });
      toast('Voice recording saved to project!', 'success');
      return asset;
    },
    [projects, uploadAsset, updateProject, pushNotification, toast]
  );

  const saveRenderedFinalVideo = useCallback(
    async (projectId: string, blob: Blob): Promise<MediaAsset> => {
      const proj = projects.find((p) => p.id === projectId);
      const asset = await uploadAsset({
        file: blob,
        name: `${proj?.code ?? 'REEL'}-storyboard-render.webm`,
        mimeType: blob.type || 'video/webm',
        projectId,
        category: 'final_render',
        source: 'rendered_in_browser',
      });
      await updateProject(projectId, (p) => ({
        ...p,
        finalVideoAssetId: asset.id,
        finalVideoRendered: true,
        stageStatus: { ...p.stageStatus, editing: 'approved', final_audit: 'in_progress' },
      }));
      await pushNotification({
        type: 'final_ready',
        title: `Rendered WebM Ready (${proj?.code ?? 'REEL'})`,
        body: 'In-browser storyboard video saved to Asset Library. Ready for Final Audit.',
        projectId,
        agentId: 'editor',
      });
      toast('Storyboard WebM rendered & saved to project!', 'success');
      return asset;
    },
    [projects, uploadAsset, updateProject, pushNotification, toast]
  );

  const saveProjectCover = useCallback(
    async (projectId: string, file: File): Promise<MediaAsset> => {
      const asset = await uploadAsset({
        file,
        name: file.name,
        mimeType: file.type,
        projectId,
        category: 'thumbnail',
        source: 'uploaded',
      });
      await updateProject(projectId, (p) => ({
        ...p,
        thumbnailAssetId: asset.id,
        publishing: { ...p.publishing, coverAssetId: asset.id },
        stageStatus: { ...p.stageStatus, thumbnail: 'approved' },
      }));
      toast('Reel cover saved to project.', 'success');
      return asset;
    },
    [uploadAsset, updateProject, toast]
  );

  const generateSceneAIImage = useCallback(
    async (projectId: string, sceneId: string): Promise<MediaAsset | null> => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      const scn = proj?.scenes.find((s) => s.id === sceneId);
      if (!proj || !scn) return null;
      try {
        toast(`Creator 2 generating AI image for Scene ${scn.sceneNumber}...`, 'info');
        const { blob } = await generateFreeAIImage(scn.imagePrompt || scn.dialogue, 720, 1280);
        const asset = await uploadAsset({
          file: blob,
          name: `${proj.code}-scene-${scn.sceneNumber}-ai.jpg`,
          mimeType: blob.type || 'image/jpeg',
          projectId,
          sceneId,
          category: 'image',
          source: 'generated_local',
        });
        await updateProject(projectId, (p) => {
          const scenes = p.scenes.map((s) => (s.id === sceneId ? { ...s, mediaAssetId: asset.id } : s));
          const allAttached = scenes.length > 0 && scenes.every((s) => !!s.mediaAssetId);
          return { ...p, scenes, stageStatus: { ...p.stageStatus, assets: allAttached ? 'approved' : 'in_progress' } };
        });
        await logActivity('creator2', 'Generated real AI image', `${proj.code} Scene ${scn.sceneNumber}`, projectId);
        toast(`Real AI image saved for Scene ${scn.sceneNumber}!`, 'success');
        return asset;
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Free AI image generation failed.', 'warning');
        return null;
      }
    },
    [projects, uploadAsset, updateProject, logActivity, toast]
  );

  const generateSceneStudioSlide = useCallback(
    async (projectId: string, sceneId: string): Promise<MediaAsset | null> => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      const scn = proj?.scenes.find((s) => s.id === sceneId);
      if (!proj || !scn) return null;
      try {
        const blob = await generateStudioSlidePng({
          sceneNumber: scn.sceneNumber,
          totalScenes: proj.scenes.length,
          headline: scn.caption,
          bodyText: scn.dialogue,
          projectCode: proj.code,
          durationSec: scn.durationSec,
        });
        const asset = await uploadAsset({
          file: blob,
          name: `${proj.code}-scene-${scn.sceneNumber}-slide.png`,
          mimeType: 'image/png',
          projectId,
          sceneId,
          category: 'image',
          source: 'generated_local',
        });
        await updateProject(projectId, (p) => {
          const scenes = p.scenes.map((s) => (s.id === sceneId ? { ...s, mediaAssetId: asset.id } : s));
          const allAttached = scenes.length > 0 && scenes.every((s) => !!s.mediaAssetId);
          return { ...p, scenes, stageStatus: { ...p.stageStatus, assets: allAttached ? 'approved' : 'in_progress' } };
        });
        await logActivity('creator2', 'Created Studio Slide PNG', `${proj.code} Scene ${scn.sceneNumber}`, projectId);
        toast(`1080×1920 Studio Slide created for Scene ${scn.sceneNumber}!`, 'success');
        return asset;
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Studio slide creation failed.', 'error');
        return null;
      }
    },
    [projects, uploadAsset, updateProject, logActivity, toast]
  );

  const generateAllMissingSlides = useCallback(
    async (projectId: string): Promise<number> => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return 0;
      const missing = proj.scenes.filter((s) => !s.mediaAssetId);
      let created = 0;
      for (const scn of missing) {
        const a = await generateSceneStudioSlide(projectId, scn.id);
        if (a) created++;
      }
      if (created > 0) {
        toast(`Creator 2 created ${created} real 1080×1920 Studio Slide PNG(s)!`, 'success');
      }
      return created;
    },
    [projects, generateSceneStudioSlide, toast]
  );

  const generateProjectCoverArt = useCallback(
    async (projectId: string, mode: 'studio' | 'ai'): Promise<MediaAsset | null> => {
      const proj = projectsRef.current.find((p) => p.id === projectId);
      if (!proj) return null;
      try {
        let blob: Blob;
        let mime: string;
        let ext: string;
        if (mode === 'ai') {
          toast('Thumbnail Artist generating free AI Reel cover...', 'info');
          const prompt = proj.publishing.coverPrompt || `High contrast minimalist vertical Instagram Reel cover for ${proj.title}, dark obsidian matte background, warm golden rim light, zero text`;
          const res = await generateFreeAIImage(prompt, 720, 1280);
          blob = res.blob;
          mime = blob.type || 'image/jpeg';
          ext = 'jpg';
        } else {
          blob = await generateReelCoverPng({
            title: proj.title,
            subtitle: proj.niche || 'Creator Breakdown',
            projectCode: proj.code,
          });
          mime = 'image/png';
          ext = 'png';
        }
        const asset = await uploadAsset({
          file: blob,
          name: `${proj.code}-cover.${ext}`,
          mimeType: mime,
          projectId,
          category: 'thumbnail',
          source: 'generated_local',
        });
        await updateProject(projectId, (p) => ({
          ...p,
          thumbnailAssetId: asset.id,
          publishing: { ...p.publishing, coverAssetId: asset.id },
          stageStatus: { ...p.stageStatus, thumbnail: 'approved' },
        }));
        await logActivity('thumbnail', mode === 'ai' ? 'Generated AI cover image' : 'Created Studio Cover PNG', proj.code, projectId);
        toast(`Reel cover (${mode === 'ai' ? 'AI' : '1080×1920 Studio PNG'}) saved!`, 'success');
        return asset;
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Cover generation failed.', 'warning');
        return null;
      }
    },
    [projects, uploadAsset, updateProject, logActivity, toast]
  );

  const runFullAutoPipeline = useCallback(
    async (projectId: string, onStep?: (label: string) => void) => {
      const steps: { stage: PipelineStageKey; label: string }[] = [
        { stage: 'research', label: 'Agent 01 · Researcher analyzing reference...' },
        { stage: 'script', label: 'Agent 02 · Strategist writing script...' },
        { stage: 'quality_check', label: 'Agent 03 · Quality Inspector auditing script...' },
        { stage: 'blueprint', label: 'Agent 04 · Video Planner building scenes...' },
        { stage: 'prompts', label: 'Agent 05 · Creator 1 locking visual prompts...' },
      ];
      for (const st of steps) {
        onStep?.(st.label);
        await runStageAction(projectId, st.stage);
      }
      onStep?.('Agent 06 · Creator 2 rendering real 1080×1920 Studio Slides...');
      await generateAllMissingSlides(projectId);
      onStep?.('10. Thumbnail Artist — 4:5 safe Reel Cover PNG ban rahi hai...');
      await generateProjectCoverArt(projectId, 'studio');
      onStep?.('11. Publishing Manager — Caption & Hashtags ready ho rahe hain...');
      const latestProj = projectsRef.current.find((p) => p.id === projectId);
      if (latestProj) {
        const isReal = settings.operatingMode === 'real_ai' && !!getActiveProvider(settings);
        if (isReal) {
          try {
            const kit = await runRealPublishingStage({ settings, agents, project: latestProj, tasks, projects, growthEntries });
            await updateProject(projectId, (p) => ({
              ...p,
              publishing: {
                ...p.publishing,
                openingText: kit.openingText,
                caption: kit.caption,
                hashtags: kit.hashtags,
                keywords: kit.keywords,
                altText: kit.altText,
                coverPrompt: kit.coverPrompt,
                status: 'ready',
              },
              stageStatus: { ...p.stageStatus, publishing: 'under_review' },
            }));
          } catch {
            // keep existing draft if publishing API fails
          }
        } else {
          await updateProject(projectId, (p) => ({
            ...p,
            publishing: {
              ...p.publishing,
              openingText: p.publishing.openingText || `${p.title} — yeh miss mat karna!`,
              caption:
                p.publishing.caption ||
                `${p.title}\n\nIs Reel mein poora practical breakdown hai — save karke rakh lo taaki baad mein kaam aaye.`,
              hashtags:
                p.publishing.hashtags.length > 2
                  ? p.publishing.hashtags
                  : ['#ContentCreatorIndia', '#InstagramReels', '#PiyushAIAgency', '#CreatorTips', '#ReelsIndia'],
              status: 'ready',
            },
            stageStatus: { ...p.stageStatus, publishing: 'under_review' },
          }));
        }
      }
      await logActivity('manager', 'Completed Full Auto-Pipeline', projectId, projectId);
      toast('Pipe Complete! Neeche END POINT mein poora output ready hai.', 'success');
      onStep?.('');
    },
    [runStageAction, generateAllMissingSlides, generateProjectCoverArt, logActivity, toast, projects, settings, agents, tasks, growthEntries, updateProject]
  );

  const sendChatMessage = useCallback(
    async (opts: {
      agentId: AgentId;
      text: string;
      projectId?: string | null;
      attachments?: MessageAttachment[];
      isVoiceTranscript?: boolean;
    }): Promise<ChatMessage | null> => {
      const agent = agents.find((a) => a.id === opts.agentId);
      if (!agent) return null;
      if (!agent.enabled) {
        toast(`${agent.name} is currently disabled in Owner Settings.`, 'warning');
        return null;
      }

      const ownerMsg: ChatMessage = {
        id: makeId('msg'),
        agentId: opts.agentId,
        sender: 'owner',
        text: opts.text,
        source: 'owner',
        projectId: opts.projectId ?? null,
        attachments: opts.attachments,
        isVoiceTranscript: opts.isVoiceTranscript,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, ownerMsg]);
      await putOne('messages', ownerMsg);

      const project = opts.projectId ? projects.find((p) => p.id === opts.projectId) ?? null : projects[0] ?? null;

      // Execute real in-app Manager commands if speaking to AI Manager
      let systemActionNote = '';
      if (opts.agentId === 'manager') {
        const cmd = parseManagerCommand(opts.text);
        if (cmd.targetAgentId && cmd.taskTitle) {
          const newTask = await createTask({
            projectId: project?.id ?? null,
            assignedAgentId: cmd.targetAgentId,
            assignedBy: 'manager',
            title: cmd.taskTitle,
            description: cmd.taskDescription ?? opts.text,
            priority: 'High',
            stage: cmd.stage,
          });
          // Drop cross-agent instruction into target agent's conversation history too
          const crossMsg: ChatMessage = {
            id: makeId('msg'),
            agentId: cmd.targetAgentId,
            sender: 'system',
            senderAgentId: 'manager',
            recipientAgentId: cmd.targetAgentId,
            text: `Instruction from AI Manager (${newTask.id}): ${opts.text}`,
            source: 'system',
            projectId: project?.id ?? null,
            taskId: newTask.id,
            createdAt: new Date().toISOString(),
          };
          setMessages((prev) => [...prev, crossMsg]);
          await putOne('messages', crossMsg);
          systemActionNote = `\n\n✅ Action executed: Created ${newTask.id} and assigned to ${cmd.targetAgentId.toUpperCase()}.`;
        }
      }

      const history = messages.filter((m) => m.agentId === opts.agentId);
      const attachmentSummary = opts.attachments?.map((a) => `${a.type}:${a.name}`).join(', ');
      const result = await generateAgentReply({
        agent,
        userMessage: opts.text,
        history,
        settings,
        project,
        allTasks: tasks,
        allProjects: projects,
        growthEntries,
        attachmentSummary,
      });

      const agentMsg: ChatMessage = {
        id: makeId('msg'),
        agentId: opts.agentId,
        sender: 'agent',
        senderAgentId: opts.agentId,
        text: `${result.text}${systemActionNote}`,
        source: result.source,
        providerLabel: result.providerLabel,
        projectId: opts.projectId ?? project?.id ?? null,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, agentMsg]);
      await putOne('messages', agentMsg);
      await updateAgentConfig(opts.agentId, { lastActiveAt: new Date().toISOString() });
      return agentMsg;
    },
    [agents, messages, projects, settings, tasks, growthEntries, toast, createTask, updateAgentConfig]
  );

  const clearAgentChat = useCallback(
    async (agentId: AgentId) => {
      const toRemove = messages.filter((m) => m.agentId === agentId);
      for (const m of toRemove) await deleteOne('messages', m.id);
      setMessages((prev) => prev.filter((m) => m.agentId !== agentId));
      toast('Conversation history cleared for this agent.', 'info');
    },
    [messages, toast]
  );

  const sendWarRoomMessage = useCallback(
    async (opts: {
      text: string;
      targetAgentIds: AgentId[];
      focusedAgentId?: AgentId | null;
      projectId?: string | null;
      isVoiceTranscript?: boolean;
      onProgress?: (agentId: AgentId, index: number, total: number) => void;
      shouldStop?: () => boolean;
    }): Promise<WarRoomMessage[]> => {
      const trimmed = opts.text.trim();
      if (!trimmed) return [];

      const lower = trimmed.toLowerCase();
      // Only let all agents reply when Boss EXPLICITLY asks the whole group
      const wantsEveryone =
        /\b(sab|sabhi|sabko|sablog|all team|everyone|roll call|poori team|puri team|team report|all agents|poora team|pura team)\b/i.test(lower) ||
        /(सब\s*लोग|सभी|सबको|पूरी\s*टीम|सब\s*बताओ)/.test(trimmed);

      // 1) Explicit @mentions always win
      const atMentioned = agents
        .filter((a) => {
          if (!a.enabled) return false;
          const shortName = a.name.toLowerCase().replace(/\s+/g, '');
          const firstWord = a.name.toLowerCase().split(' ')[0];
          return (
            lower.includes(`@${a.id}`) ||
            lower.includes(`@${shortName}`) ||
            (firstWord.length >= 4 && lower.includes(`@${firstWord}`)) ||
            (a.id === 'publisher' && lower.includes('@publish'))
          );
        })
        .map((a) => a.id);

      // 2) Natural-name targeting — BOTH English/Hinglish AND Hindi Devanagari!
      const naturalKeywords: { id: AgentId; pattern: RegExp }[] = [
        { id: 'manager', pattern: /\b(ai manager|manager|head|boss ka assistant)\b|(मैनेजर|मेनेजर)/i },
        { id: 'researcher', pattern: /\b(researcher|research|risarch)\b|(रिसर्च|रिसर्चर)/i },
        { id: 'strategist', pattern: /\b(strategist|script writer|script|skript)\b|(स्ट्रेटजिस्ट|स्क्रिप्ट|राइटर|कंटेंट)/i },
        { id: 'inspector', pattern: /\b(inspector|quality check|qa)\b|(इंस्पेक्टर|क्वालिटी|चेक)/i },
        { id: 'planner', pattern: /\b(planner|blueprint|plan)\b|(प्लानर|ब्लूप्रिंट|प्लान)/i },
        { id: 'creator1', pattern: /\b(creator ?1|creative director|prompt|prompts)\b|(क्रिएटर\s*1|क्रिएटर\s*वन|डायरेक्टर|प्रॉम्प्ट)/i },
        { id: 'creator2', pattern: /\b(creator ?2|asset producer|assets|image)\b|(क्रिएटर\s*2|क्रिएटर\s*टू|इमेज|फोटो)/i },
        { id: 'voice', pattern: /\b(voice coordinator|voice|recording|audio|awaaz|awaz)\b|(वॉइस|आवाज़|आवाज|रिकॉर्डिंग|ऑडियो)/i },
        { id: 'editor', pattern: /\b(video editor|editor|caption|captions|render|editing)\b|(एडिटर|एडिटिंग|कैप्शन|वीडियो\s*एडिटर)/i },
        { id: 'auditor', pattern: /\b(final auditor|auditor|audit)\b|(ऑडिटर|ऑडिट)/i },
        { id: 'thumbnail', pattern: /\b(thumbnail|cover|poster)\b|(थंबनेल|कवर|पोस्टर)/i },
        { id: 'publisher', pattern: /\b(publishing manager|publisher|publish|hashtag|upload)\b|(पब्लिश|पब्लिशर|हैशटैग|अपलोड)/i },
        { id: 'growth', pattern: /\b(growth advisor|growth|analytics|views)\b|(ग्रोथ|एनालिटिक्स|व्यूज)/i },
      ];

      const naturalMatched = wantsEveryone
        ? []
        : naturalKeywords
            .filter((k) => k.pattern.test(trimmed))
            .map((k) => k.id);

      // Keep enabled list safe
      const enabledIds = agents.filter((a) => a.enabled).map((a) => a.id);

      // STRICT 1-SPEAKER DEFAULT RULE:
      // Never dump 10-13 replies unless Boss explicitly asked everyone or @mentioned multiple!
      let finalTargets: AgentId[];
      if (wantsEveryone) {
        finalTargets = (opts.targetAgentIds.length > 0 ? opts.targetAgentIds : enabledIds).filter((id) =>
          enabledIds.includes(id)
        );
      } else if (atMentioned.length > 0) {
        finalTargets = atMentioned;
      } else if (naturalMatched.length > 0) {
        // If user says 1 agent name, ONLY that 1 replies. If multiple named, max 2 unless "sab".
        finalTargets = naturalMatched.slice(0, 2).filter((id) => enabledIds.includes(id));
      } else if (opts.focusedAgentId && enabledIds.includes(opts.focusedAgentId)) {
        // Reply STRICTLY from the agent Piyush tapped/locked onto!
        finalTargets = [opts.focusedAgentId];
      } else {
        // Default single point of contact: AI Manager (never spam 13 agents!)
        const fallback = enabledIds.includes('manager') ? 'manager' : enabledIds[0];
        finalTargets = fallback ? [fallback] : [];
      }

      if (finalTargets.length === 0) {
        toast('Select at least one enabled agent in the War Room.', 'warning');
        return [];
      }

      const project = opts.projectId ? projects.find((p) => p.id === opts.projectId) ?? null : projects[0] ?? null;

      // Detect if Boss is ordering execution ("karo", "kardo", "complete", "likho", "banao", "check karo", "run")
      const isActionOrder = /\b(karo|kardo|complete|finish|likho|banao|run|check karo|draft|generate|bana do|kar do|update karo|fix karo)\b/i.test(lower);
      const isQuestionOnly = /\b(kiye|kiya|hua|hui|kya|status|report|batao|bata)\b/i.test(lower) && !/\b(karo|kardo|likho|banao|kar do|bana do|run)\b/i.test(lower);

      const ownerMsg: WarRoomMessage = {
        id: makeId('wrm'),
        sender: 'owner',
        text: trimmed,
        source: 'owner',
        projectId: project?.id ?? null,
        targetAgentIds: finalTargets,
        isVoiceTranscript: opts.isVoiceTranscript,
        createdAt: new Date().toISOString(),
      };
      setWarRoomMessages((prev) => [...prev, ownerMsg]);
      await putOne('war_room', ownerMsg);

      const replies: WarRoomMessage[] = [];
      const priorRoomContext = warRoomMessages.slice(-8);

      for (let i = 0; i < finalTargets.length; i++) {
        if (opts.shouldStop?.()) break;
        const targetId = finalTargets[i];
        const agent = agents.find((a) => a.id === targetId);
        if (!agent) continue;

        opts.onProgress?.(targetId, i + 1, finalTargets.length);

        let actionConfirmation = '';
        if (project && isActionOrder && !isQuestionOnly) {
          const stageMap: Partial<Record<AgentId, PipelineStageKey>> = {
            researcher: 'research',
            strategist: 'script',
            inspector: 'quality_check',
            planner: 'blueprint',
            creator1: 'prompts',
            thumbnail: 'thumbnail',
            auditor: 'final_audit',
          };
          const stage = stageMap[targetId];
          if (stage) {
            await runStageAction(project.id, stage);
            // Also mark matching open task Completed if auto-action succeeded for non-blocked stages
            if (stage !== 'final_audit' && stage !== 'quality_check') {
              const related = tasks.find(
                (t) => t.projectId === project.id && t.assignedAgentId === targetId && t.status !== 'Completed'
              );
              if (related) {
                await updateTaskStatus(related.id, 'Completed', `Executed from Team War Room by Boss Piyush`);
              }
            }
            actionConfirmation = `\n\n✅ Action Executed: "${stage.replace('_', ' ')}" updated in ${project.code}!`;
          }
        }

        const roomHistoryAsChat: ChatMessage[] = [
          ...priorRoomContext.map((wm) => ({
            id: wm.id,
            agentId: targetId,
            sender: wm.sender,
            text:
              wm.sender === 'agent' && wm.agentId
                ? `[${agents.find((x) => x.id === wm.agentId)?.name ?? wm.agentId}]: ${wm.text}`
                : wm.text,
            source: wm.source,
            createdAt: wm.createdAt,
          })),
          ...replies.map((rm) => ({
            id: rm.id,
            agentId: targetId,
            sender: 'agent' as const,
            text: `[${agents.find((x) => x.id === rm.agentId)?.name ?? rm.agentId}]: ${rm.text}`,
            source: rm.source,
            createdAt: rm.createdAt,
          })),
        ];

        const res = await generateAgentReply({
          agent,
          userMessage: trimmed,
          history: roomHistoryAsChat,
          settings,
          project,
          allTasks: tasks,
          allProjects: projects,
          growthEntries,
          isGroupRoom: true,
        });

        const replyMsg: WarRoomMessage = {
          id: makeId('wrm'),
          sender: 'agent',
          agentId: targetId,
          text: `${res.text}${actionConfirmation}`,
          source: res.source,
          providerLabel: res.providerLabel,
          projectId: project?.id ?? null,
          createdAt: new Date().toISOString(),
        };
        replies.push(replyMsg);
        setWarRoomMessages((prev) => [...prev, replyMsg]);
        await putOne('war_room', replyMsg);
      }

      if (replies.length > 0) {
        await logActivity('manager', 'War Room broadcast', `${replies.length} agent(s) replied to "${trimmed.slice(0, 60)}"`, project?.id ?? null);
      }
      return replies;
    },
    [agents, projects, warRoomMessages, settings, tasks, growthEntries, toast, logActivity, runStageAction, updateTaskStatus]
  );

  const clearWarRoom = useCallback(async () => {
    await clearStore('war_room');
    setWarRoomMessages([]);
    toast('Team War Room history cleared.', 'info');
  }, [toast]);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id !== id) return n;
        const u = { ...n, read: true };
        putOne('notifications', u).catch(console.error);
        return u;
      })
    );
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(updated);
    await putMany('notifications', updated);
    toast('All notifications marked read.', 'info');
  }, [notifications, toast]);

  const addGrowthEntry = useCallback(
    async (entry: Omit<GrowthEntry, 'id' | 'createdAt'>) => {
      const item: GrowthEntry = { ...entry, id: makeId('grw'), createdAt: new Date().toISOString() };
      setGrowthEntries((prev) => [item, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
      await putOne('growth', item);
      toast('Real Instagram metrics logged.', 'success');
    },
    [toast]
  );

  const deleteGrowthEntry = useCallback(async (id: string) => {
    setGrowthEntries((prev) => prev.filter((e) => e.id !== id));
    await deleteOne('growth', id);
  }, []);

  const exportData = useCallback(async (includeMedia: boolean) => exportFullBackup(includeMedia), []);

  const importData = useCallback(
    async (snapshot: AgencySnapshot) => {
      const result = await importFullBackup(snapshot);
      await hydrateFromDB();
      toast(`Backup restored (${result.restoredMedia} media file(s)).`, 'success');
      return result;
    },
    [hydrateFromDB, toast]
  );

  const factoryReset = useCallback(async () => {
    await clearAllAgencyData();
    setOnboardedFlag(false);
    setProjects([]);
    setTasks([]);
    setMessages([]);
    setWarRoomMessages([]);
    setComplaints([]);
    setNotifications([]);
    setApprovals([]);
    setAssets([]);
    setGrowthEntries([]);
    setActivities([]);
    setAgents(DEFAULT_AGENTS);
    setSettings(DEFAULT_SETTINGS);
    navigate({ name: 'dashboard' });
    toast('Agency local data cleared.', 'info');
  }, [navigate, toast]);

  // Dynamically recompute agent performance scores from live tasks + complaints
  const enrichedAgents = useMemo(() => {
    return agents.map((a) => {
      const stats = computeAgentScore(a, tasks, complaints);
      return {
        ...a,
        performanceScore: stats.score,
        completedTasks: stats.completed,
        errorCount: stats.totalComplaints,
        status: !a.enabled ? 'disabled' : stats.openComplaints > 0 ? 'error' : a.status,
      };
    });
  }, [agents, tasks, complaints]);

  const unreadNotificationsCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);
  const pendingApprovalsCount = useMemo(() => approvals.filter((a) => a.status === 'pending').length, [approvals]);

  const value: AgencyContextValue = {
    ready,
    isOnline,
    route,
    navigate,
    settings,
    agents: enrichedAgents,
    projects,
    tasks,
    messages,
    warRoomMessages,
    complaints,
    notifications,
    approvals,
    assets,
    growthEntries,
    activities,
    toasts,
    unreadNotificationsCount,
    pendingApprovalsCount,
    toast,
    dismissToast,
    completeOnboarding,
    updateSettings,
    updateAgentConfig,
    sendChatMessage,
    clearAgentChat,
    sendWarRoomMessage,
    clearWarRoom,
    createReelProject,
    updateProject,
    deleteProject,
    runStageAction,
    saveScriptVersion,
    updateProjectScenes,
    attachSceneMedia,
    saveSceneVoiceRecording,
    saveRenderedFinalVideo,
    saveProjectCover,
    generateSceneAIImage,
    generateSceneStudioSlide,
    generateAllMissingSlides,
    generateProjectCoverArt,
    runFullAutoPipeline,
    uploadAsset,
    deleteAsset,
    createTask,
    updateTaskStatus,
    handoffTask,
    retryTask,
    createComplaint,
    updateComplaintStatus,
    pushNotification,
    markNotificationRead,
    markAllNotificationsRead,
    requestApproval,
    decideApproval,
    addGrowthEntry,
    deleteGrowthEntry,
    exportData,
    importData,
    loadDemoSample,
    factoryReset,
  };

  return <AgencyContext.Provider value={value}>{children}</AgencyContext.Provider>;
};

export function useAgency(): AgencyContextValue {
  const ctx = useContext(AgencyContext);
  if (!ctx) throw new Error('useAgency must be used inside AgencyProvider');
  return ctx;
}
