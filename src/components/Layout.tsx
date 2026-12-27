import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bot,
  CheckSquare,
  Film,
  FolderKanban,
  Home,
  Inbox,
  Library,
  Mic,
  Send,
  Settings,
  ShieldAlert,
  TrendingUp,
  User,
  Users,
  WifiOff,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import type { RouteName } from '../types/agency';

const ROUTE_TITLES: Record<RouteName, string> = {
  dashboard: 'Command Dashboard',
  agents: 'AI Agent Team',
  agent_profile: 'Agent Profile',
  agent_chat: 'Agent Chat',
  war_room: 'Team War Room',
  projects: 'Projects',
  project_detail: 'Project Workspace',
  inbox: 'Reel Inbox',
  tasks: 'Task Center',
  notifications: 'Notifications',
  complaints: 'Complaint Center',
  assets: 'Asset Library',
  studio: 'Recording Studio',
  editor: 'Video Editor',
  approvals: 'Approval Center',
  publishing: 'Publishing Center',
  growth: 'Growth Analytics',
  settings: 'Owner Settings',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    navigate,
    settings,
    isOnline,
    unreadNotificationsCount,
    pendingApprovalsCount,
    tasks,
    complaints,
    agents,
  } = useAgency();

  const openTasksCount = tasks.filter((t) => t.status !== 'Completed').length;
  const openComplaintsCount = complaints.filter((c) => c.status !== 'resolved' && c.status !== 'dismissed').length;
  const isChatMode = route.name === 'agent_chat' || route.name === 'war_room';
  const showBack = ['agent_profile', 'agent_chat', 'war_room', 'project_detail', 'notifications', 'tasks', 'complaints', 'assets', 'studio', 'editor', 'approvals', 'publishing', 'growth'].includes(route.name);

  const activeAgent = route.agentId ? agents.find((a) => a.id === route.agentId) : null;
  const headerTitle = route.name === 'agent_chat' && activeAgent ? activeAgent.name : ROUTE_TITLES[route.name];
  const headerSubtitle = route.name === 'agent_chat' && activeAgent ? `${activeAgent.code} · ${activeAgent.role}` : route.name === 'war_room' ? 'Group Chat with All Agents' : settings.agencyName;

  const sidebarNav = [
    {
      label: 'Agency',
      items: [
        { name: 'dashboard' as RouteName, label: 'Dashboard', icon: Home },
        { name: 'war_room' as RouteName, label: 'Team War Room', icon: Users },
        { name: 'inbox' as RouteName, label: 'Reel Inbox', icon: Inbox },
        { name: 'agents' as RouteName, label: 'Agent Team (13)', icon: Users },
        { name: 'projects' as RouteName, label: 'Projects', icon: FolderKanban },
      ],
    },
    {
      label: 'Production',
      items: [
        { name: 'tasks' as RouteName, label: 'Task Center', icon: CheckSquare, count: openTasksCount },
        { name: 'studio' as RouteName, label: 'Recording Studio', icon: Mic },
        { name: 'editor' as RouteName, label: 'Video Editor', icon: Film },
        { name: 'assets' as RouteName, label: 'Asset Library', icon: Library },
      ],
    },
    {
      label: 'Quality & Growth',
      items: [
        { name: 'approvals' as RouteName, label: 'Approvals', icon: ShieldAlert, count: pendingApprovalsCount },
        { name: 'complaints' as RouteName, label: 'Complaints', icon: AlertTriangle, count: openComplaintsCount },
        { name: 'publishing' as RouteName, label: 'Publishing', icon: Send },
        { name: 'growth' as RouteName, label: 'Growth Analytics', icon: TrendingUp },
      ],
    },
    {
      label: 'Owner',
      items: [
        { name: 'notifications' as RouteName, label: 'Notifications', icon: Bell, count: unreadNotificationsCount },
        { name: 'settings' as RouteName, label: 'Owner Settings', icon: Settings },
      ],
    },
  ];

  const handleBack = () => {
    if (route.name === 'agent_chat' || route.name === 'agent_profile') {
      navigate({ name: 'agents' });
    } else if (route.name === 'project_detail') {
      navigate({ name: 'projects' });
    } else {
      navigate({ name: 'dashboard' });
    }
  };

  return (
    <div className="app-shell">
      {/* Desktop Sidebar Rail */}
      <aside className="desktop-sidebar" aria-label="Agency navigation">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <img src="./icon-192.png" alt="PIYUSH AI AGENCY" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="sidebar-brand-title">{settings.agencyName}</div>
            <div className="sidebar-brand-sub">Founder: {settings.ownerName}</div>
          </div>
        </div>

        {sidebarNav.map((group) => (
          <div key={group.label}>
            <div className="sidebar-section-label">{group.label}</div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active =
                route.name === item.name ||
                (item.name === 'agents' && (route.name === 'agent_profile' || route.name === 'agent_chat')) ||
                (item.name === 'projects' && route.name === 'project_detail');
              return (
                <button
                  key={item.name}
                  className={`sidebar-link ${active ? 'active' : ''}`}
                  onClick={() => navigate({ name: item.name })}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {item.count ? <span className="count-pill">{item.count}</span> : null}
                </button>
              );
            })}
          </div>
        ))}
      </aside>

      {/* Main Content Area */}
      <div className="app-content-area">
        <header className="app-header">
          <div className="header-left">
            {showBack ? (
              <button className="btn-icon" onClick={handleBack} aria-label="Go back">
                <ArrowLeft size={20} />
              </button>
            ) : (
              <div className="brand-mark">
                <img src="./icon-192.png" alt="PA" />
              </div>
            )}
            <div className="header-title-group">
              <div className="header-title">{headerTitle}</div>
              <div className="header-subtitle">{headerSubtitle}</div>
            </div>
          </div>

          <div className="header-actions">
            {!isOnline && (
              <span className="badge badge-warning" title="Working offline with IndexedDB">
                <WifiOff size={12} /> Offline
              </span>
            )}
            <span
              className={`badge ${
                settings.operatingMode === 'real_ai'
                  ? 'badge-success'
                  : settings.operatingMode === 'manual'
                    ? 'badge-info'
                    : 'badge-warning'
              }`}
              style={{ cursor: 'pointer' }}
              onClick={() => navigate({ name: 'settings' })}
            >
              {settings.operatingMode === 'real_ai' ? 'AI' : settings.operatingMode === 'manual' ? 'MANUAL' : 'DEMO'}
            </span>
            <button
              className="btn-icon"
              onClick={() => navigate({ name: 'notifications' })}
              aria-label="Open notifications"
            >
              <Bell size={19} />
              {unreadNotificationsCount > 0 && (
                <span
                  className="nav-badge"
                  style={{ top: 4, right: 3 }}
                >
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className={`main-viewport ${isChatMode ? 'chat-mode' : ''}`}>
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="bottom-nav" aria-label="Primary mobile navigation">
          {[
            { name: 'dashboard' as RouteName, label: 'Home', icon: Home },
            { name: 'war_room' as RouteName, label: 'Team', icon: Users },
            { name: 'agents' as RouteName, label: 'Agents', icon: Bot },
            { name: 'projects' as RouteName, label: 'Projects', icon: FolderKanban, badge: pendingApprovalsCount },
            { name: 'settings' as RouteName, label: 'Profile', icon: User, badge: unreadNotificationsCount },
          ].map((tab) => {
            const Icon = tab.icon;
            const active =
              route.name === tab.name ||
              (tab.name === 'agents' && (route.name === 'agent_profile' || route.name === 'agent_chat')) ||
              (tab.name === 'projects' && route.name === 'project_detail');
            return (
              <button
                key={tab.name}
                className={`bottom-nav-item ${active ? 'active' : ''}`}
                onClick={() => navigate({ name: tab.name })}
              >
                <Icon size={20} strokeWidth={active ? 2.3 : 1.9} />
                <span>{tab.label}</span>
                {tab.badge ? <span className="nav-badge">{tab.badge > 9 ? '9+' : tab.badge}</span> : null}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
