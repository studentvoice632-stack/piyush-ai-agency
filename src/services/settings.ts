import type { RouteState } from '../types/agency';

const KEYS = {
  LAST_ROUTE: 'piyush_agency_last_route',
  ONBOARDED: 'piyush_agency_onboarded',
  VOICE_MUTED: 'piyush_agency_voice_muted',
  PWA_PROMPT_DISMISSED: 'piyush_agency_pwa_dismissed',
};

export function saveLastRoute(route: RouteState): void {
  try {
    localStorage.setItem(KEYS.LAST_ROUTE, JSON.stringify(route));
  } catch {
    // ignore quota errors
  }
}

export function loadLastRoute(): RouteState {
  try {
    const raw = localStorage.getItem(KEYS.LAST_ROUTE);
    if (!raw) return { name: 'dashboard' };
    const parsed = JSON.parse(raw) as RouteState;
    return parsed?.name ? parsed : { name: 'dashboard' };
  } catch {
    return { name: 'dashboard' };
  }
}

export function setOnboardedFlag(value: boolean): void {
  try {
    localStorage.setItem(KEYS.ONBOARDED, value ? '1' : '0');
  } catch {
    // ignore
  }
}

export function getOnboardedFlag(): boolean {
  try {
    return localStorage.getItem(KEYS.ONBOARDED) === '1';
  } catch {
    return false;
  }
}

export function setVoiceMuted(muted: boolean): void {
  try {
    localStorage.setItem(KEYS.VOICE_MUTED, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

export function getVoiceMuted(): boolean {
  try {
    return localStorage.getItem(KEYS.VOICE_MUTED) === '1';
  } catch {
    return false;
  }
}
