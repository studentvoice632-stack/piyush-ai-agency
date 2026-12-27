import React from 'react';
import { AgencyProvider, useAgency } from './store/AgencyContext';
import { Layout } from './components/Layout';
import { ToastStack } from './components/Toast';
import { WelcomePage } from './pages/WelcomePage';
import { DashboardPage } from './pages/DashboardPage';
import { AgentsPage } from './pages/AgentsPage';
import { AgentProfilePage } from './pages/AgentProfilePage';
import { AgentChatPage } from './pages/AgentChatPage';
import { WarRoomPage } from './pages/WarRoomPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ReelInboxPage } from './pages/ReelInboxPage';
import { TasksPage } from './pages/TasksPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ComplaintsPage } from './pages/ComplaintsPage';
import { AssetLibraryPage } from './pages/AssetLibraryPage';
import { RecordingStudioPage } from './pages/RecordingStudioPage';
import { VideoEditorPage } from './pages/VideoEditorPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { PublishingCenterPage } from './pages/PublishingCenterPage';
import { GrowthAnalyticsPage } from './pages/GrowthAnalyticsPage';
import { OwnerSettingsPage } from './pages/OwnerSettingsPage';

const AgencyRouter: React.FC = () => {
  const { ready, settings, route } = useAgency();

  if (!ready) {
    return (
      <div className="welcome-screen">
        <div className="stack gap-3" style={{ alignItems: 'center' }}>
          <div className="brand-mark" style={{ width: 52, height: 52, borderRadius: 14 }}>
            <img src="./icon-192.png" alt="Loading" />
          </div>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>Loading local agency vault…</p>
        </div>
      </div>
    );
  }

  if (!settings.onboardingCompleted) {
    return (
      <>
        <WelcomePage />
        <ToastStack />
      </>
    );
  }

  const renderPage = () => {
    switch (route.name) {
      case 'dashboard': return <DashboardPage />;
      case 'agents': return <AgentsPage />;
      case 'agent_profile': return <AgentProfilePage />;
      case 'agent_chat': return <AgentChatPage />;
      case 'war_room': return <WarRoomPage />;
      case 'projects': return <ProjectsPage />;
      case 'project_detail': return <ProjectDetailPage />;
      case 'inbox': return <ReelInboxPage />;
      case 'tasks': return <TasksPage />;
      case 'notifications': return <NotificationsPage />;
      case 'complaints': return <ComplaintsPage />;
      case 'assets': return <AssetLibraryPage />;
      case 'studio': return <RecordingStudioPage />;
      case 'editor': return <VideoEditorPage />;
      case 'approvals': return <ApprovalsPage />;
      case 'publishing': return <PublishingCenterPage />;
      case 'growth': return <GrowthAnalyticsPage />;
      case 'settings': return <OwnerSettingsPage />;
      default: return <DashboardPage />;
    }
  };

  return (
    <Layout>
      {renderPage()}
      <ToastStack />
    </Layout>
  );
};

export function App() {
  return (
    <AgencyProvider>
      <AgencyRouter />
    </AgencyProvider>
  );
}

export default App;
