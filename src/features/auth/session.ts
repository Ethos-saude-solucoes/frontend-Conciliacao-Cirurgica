import { useSyncExternalStore } from "react";
import { isLinkedSurgeryRole, type Role, type User } from "@/domain/models/types";
import { DEMO_PASSWORD, DEMO_USERS } from "@/infrastructure/mocks/users";

const KEY = "conciliacao:sessao";
let current: User | null = null;
const registered: { user: User; password: string }[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function homeFor(role: Role) {
  return isLinkedSurgeryRole(role) ? "/minhas-cirurgias" : "/cirurgias";
}

export const session = {
  get: () => current,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  restore() {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(KEY);
      current = raw ? (JSON.parse(raw) as User) : null;
    } catch {
      current = null;
    }
    emit();
  },
  /** Simulated authentication only. */
  async login(email: string, password: string): Promise<User | null> {
    await new Promise((r) => setTimeout(r, 450));
    const e = email.trim().toLowerCase();
    const demo = DEMO_USERS.find((u) => u.email === e);
    const user =
      demo && password === DEMO_PASSWORD
        ? demo
        : (registered.find((r) => r.user.email === e && r.password === password)?.user ?? null);
    if (user) {
      current = user;
      window.localStorage.setItem(KEY, JSON.stringify(user));
      emit();
    }
    return user;
  },
  async register(name: string, email: string, password: string, role: Role) {
    await new Promise((r) => setTimeout(r, 450));
    const e = email.trim().toLowerCase();
    if (DEMO_USERS.some((u) => u.email === e) || registered.some((r) => r.user.email === e)) {
      throw new Error("Já existe um cadastro com este e-mail.");
    }
    const id = `u-${crypto.randomUUID()}`;
    const user: User = {
      id,
      name: name.trim(),
      email: e,
      role,
      // New accounts must not inherit the surgeries of a different demo professional.
      ...(role === "cirurgiao" || role === "medico" ? { surgeonId: id } : {}),
      ...(role === "anestesista" ? { anesthetistId: id } : {}),
    };
    registered.push({ user, password });
    return user;
  },
  logout() {
    current = null;
    window.localStorage.removeItem(KEY);
    emit();
  },
};

export function useSession() {
  return useSyncExternalStore(session.subscribe, session.get, () => null);
}
