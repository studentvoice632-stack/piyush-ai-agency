import React, { useState } from 'react';
import { Bell, CheckCheck, Info } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import {
  getNotificationPermission,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from '../services/notifications';

export const NotificationsPage: React.FC = () => {
  const { notifications, settings, updateSettings, markNotificationRead, markAllNotificationsRead, navigate, toast } = useAgency();
  const [perm, setPerm] = useState(getNotificationPermission());

  const handleEnableBrowser = async () => {
    const result = await requestBrowserNotificationPermission();
    setPerm(result);
    if (result === 'granted') {
      await updateSettings({ browserNotificationsEnabled: true });
      showBrowserNotification('PIYUSH AI AGENCY', 'Browser notifications enabled successfully.');
      toast('Browser notifications enabled!', 'success');
    } else if (result === 'unsupported') {
      toast('Browser notifications are not supported in this environment.', 'warning');
    } else {
      toast('Notification permission denied by browser.', 'warning');
    }
  };

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Notifications</h1>
          <p className="page-subtitle">In-app alerts and supported browser notifications for tasks, recordings, rejections, and approvals.</p>
        </div>
        {notifications.length > 0 && (
          <button className="btn btn-secondary btn-sm" onClick={markAllNotificationsRead}>
            <CheckCheck size={15} /> Mark All Read
          </button>
        )}
      </div>

      <div className="card stack gap-3">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3>Browser Notification Status: {perm}</h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 2 }}>
              In-app notifications always work locally.
            </p>
          </div>
          {perm !== 'granted' ? (
            <button className="btn btn-primary btn-sm" onClick={handleEnableBrowser} disabled={perm === 'unsupported'}>
              <Bell size={14} /> Enable Browser Alerts
            </button>
          ) : (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => updateSettings({ browserNotificationsEnabled: !settings.browserNotificationsEnabled })}
            >
              {settings.browserNotificationsEnabled ? 'Pause Browser Popups' : 'Resume Browser Popups'}
            </button>
          )}
        </div>
        <div className="row gap-2" style={{ padding: 10, borderRadius: 10, background: 'var(--info-soft)', color: '#bae6fd', fontSize: '0.76rem' }}>
          <Info size={15} style={{ flexShrink: 0 }} />
          <span>
            Zero-Budget Limitation: True background push notifications while the app is completely closed require an online push server (FCM/Web Push backend), which cannot be guaranteed permanently at zero cost. While open or installed as a PWA, in-app badges & foreground alerts work immediately.
          </span>
        </div>
      </div>

      {notifications.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Bell size={22} /></div>
          <h3>No notifications yet</h3>
        </div>
      ) : (
        <div className="stack gap-2">
          {notifications.map((n) => (
            <button
              key={n.id}
              className="card card-compact card-interactive row-between"
              style={{
                textAlign: 'left',
                width: '100%',
                borderColor: n.read ? 'var(--border-subtle)' : 'var(--accent-border)',
              }}
              onClick={() => {
                markNotificationRead(n.id);
                if (n.projectId) navigate({ name: 'project_detail', projectId: n.projectId });
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="row gap-2">
                  {!n.read && <span className="dot dot-warning" />}
                  <strong style={{ fontSize: '0.86rem' }}>{n.title}</strong>
                  <span className="badge badge-neutral" style={{ fontSize: '0.64rem' }}>{n.type.replace('_', ' ')}</span>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 3 }}>{n.body}</p>
                <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
