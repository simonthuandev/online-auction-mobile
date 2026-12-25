import * as SecureStore from 'expo-secure-store';

const STORAGE_KEY = 'oa_notif_toast_mute';

export type NotificationMutePreset =
  | '15m'
  | '1h'
  | '8h'
  | '24h'
  | 'until_reopened'
  | 'off';

export interface NotificationMuteState {
  mode: 'off' | 'until' | 'forever';
  untilMs?: number;
}

export interface MutePresetOption {
  preset: NotificationMutePreset;
  label: string;
  description: string;
}

export const MUTE_PRESET_OPTIONS: MutePresetOption[] = [
  {
    preset: '15m',
    label: 'Ẩn trong 15 phút',
    description: 'Tạm ẩn popup thông báo đẩy trong 15 phút.',
  },
  {
    preset: '1h',
    label: 'Ẩn trong 1 giờ',
    description: 'Tạm ẩn popup thông báo đẩy trong 1 giờ.',
  },
  {
    preset: '8h',
    label: 'Ẩn trong 8 giờ',
    description: 'Tạm ẩn popup thông báo đẩy trong 8 giờ.',
  },
  {
    preset: '24h',
    label: 'Ẩn trong 24 giờ',
    description: 'Tạm ẩn popup thông báo đẩy trong 24 giờ.',
  },
  {
    preset: 'until_reopened',
    label: 'Cho đến khi mở lại',
    description: 'Giữ ẩn popup cho đến khi bạn tự bật lại.',
  },
  {
    preset: 'off',
    label: 'Bật lại thông báo đẩy',
    description: 'Hiển thị popup & rung khi có thông báo mới.',
  },
];

const DEFAULT_STATE: NotificationMuteState = { mode: 'off' };
const DURATION_MS: Record<Exclude<NotificationMutePreset, 'until_reopened' | 'off'>, number> = {
  '15m': 15 * 60_000,
  '1h': 60 * 60_000,
  '8h': 8 * 60 * 60_000,
  '24h': 24 * 60 * 60_000,
};

let cachedState: NotificationMuteState = DEFAULT_STATE;
let hasHydrated = false;
const listeners = new Set<(state: NotificationMuteState) => void>();

function normalizeState(raw: unknown): NotificationMuteState {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE;
  const candidate = raw as Partial<NotificationMuteState>;
  if (candidate.mode === 'forever') {
    return { mode: 'forever' };
  }
  if (
    candidate.mode === 'until' &&
    typeof candidate.untilMs === 'number' &&
    Number.isFinite(candidate.untilMs) &&
    candidate.untilMs > Date.now()
  ) {
    return { mode: 'until', untilMs: candidate.untilMs };
  }
  return DEFAULT_STATE;
}

function notifyListeners(state: NotificationMuteState): void {
  for (const listener of listeners) {
    try {
      listener(state);
    } catch {
      // Ignore subscriber errors
    }
  }
}

async function persistState(state: NotificationMuteState): Promise<void> {
  try {
    if (state.mode === 'off') {
      await SecureStore.deleteItemAsync(STORAGE_KEY);
    } else {
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Gracefully ignore storage errors
  }
}

export async function hydrateNotificationMuteState(): Promise<NotificationMuteState> {
  if (hasHydrated) {
    return getNotificationMuteState();
  }

  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      cachedState = normalizeState(parsed);
      if (cachedState.mode === 'off') {
        await SecureStore.deleteItemAsync(STORAGE_KEY);
      }
    } else {
      cachedState = DEFAULT_STATE;
    }
  } catch {
    cachedState = DEFAULT_STATE;
  }

  hasHydrated = true;
  notifyListeners(cachedState);
  return cachedState;
}

export function getNotificationMuteState(): NotificationMuteState {
  if (
    cachedState.mode === 'until' &&
    (typeof cachedState.untilMs !== 'number' || cachedState.untilMs <= Date.now())
  ) {
    cachedState = DEFAULT_STATE;
    void persistState(DEFAULT_STATE);
    notifyListeners(cachedState);
  }
  return cachedState;
}

export function isNotificationToastMuted(): boolean {
  const current = getNotificationMuteState();
  return current.mode === 'forever' || current.mode === 'until';
}

export async function setNotificationMutePreset(
  preset: NotificationMutePreset
): Promise<NotificationMuteState> {
  let next: NotificationMuteState;
  if (preset === 'off') {
    next = DEFAULT_STATE;
  } else if (preset === 'until_reopened') {
    next = { mode: 'forever' };
  } else {
    next = {
      mode: 'until',
      untilMs: Date.now() + DURATION_MS[preset],
    };
  }

  cachedState = next;
  hasHydrated = true;
  await persistState(next);
  notifyListeners(next);
  return next;
}

export function subscribeNotificationMute(
  listener: (state: NotificationMuteState) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function formatMuteStatusLabel(state: NotificationMuteState): string {
  if (state.mode === 'forever') {
    return 'Đang ẩn popup';
  }
  if (state.mode === 'until' && typeof state.untilMs === 'number') {
    const remainingMs = state.untilMs - Date.now();
    if (remainingMs <= 0) return 'Thông báo đẩy bật';
    const remainingMinutes = Math.ceil(remainingMs / 60_000);
    if (remainingMinutes < 60) {
      return `Ẩn còn ${remainingMinutes}p`;
    }
    const remainingHours = Math.ceil(remainingMinutes / 60);
    return `Ẩn còn ${remainingHours}g`;
  }
  return 'Thông báo đẩy bật';
}
