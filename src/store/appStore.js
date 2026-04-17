import { create } from 'zustand';

const STORAGE_KEY = 'finflow-admin-session-v1';

function readSession() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export const useAppStore = create((set) => ({
  session: typeof window === 'undefined' ? null : readSession(),
  theme: typeof window !== 'undefined' ? window.localStorage.getItem('finflow-theme') ?? 'dark' : 'dark',
  toasts: [],
  setSession: (session) => {
    if (session) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(STORAGE_KEY);
    set({ session });
  },
  toggleTheme: () =>
    set((state) => {
      const theme = state.theme === 'dark' ? 'light' : 'dark';
      window.localStorage.setItem('finflow-theme', theme);
      document.documentElement.dataset.theme = theme;
      return { theme };
    }),
  pushToast: (toast) =>
    set((state) => ({
      toasts: [...state.toasts, { id: crypto.randomUUID(), tone: 'info', ...toast }],
    })),
  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
}));
