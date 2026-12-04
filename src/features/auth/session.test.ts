import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_PASSWORD, DEMO_USERS } from "@/infrastructure/mocks/users";
import { homeFor, session } from "./session";

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => {
  session.logout();
  vi.useRealTimers();
});

describe("Autenticação demonstrativa", () => {
  it.each(DEMO_USERS)("autentica $role e restaura a sessão individual de $id", async (user) => {
    const pending = session.login(user.email, DEMO_PASSWORD);
    await vi.runAllTimersAsync();
    expect(await pending).toEqual(user);
    session.restore();
    expect(session.get()).toEqual(user);
    expect(homeFor(user.role)).toBe(
      ["cirurgiao", "anestesista", "medico", "enfermagem_circulante", "chefia_enfermagem"].includes(
        user.role,
      )
        ? "/minhas-cirurgias"
        : "/cirurgias",
    );
    session.logout();
    expect(session.get()).toBeNull();
  });
  it("rejeita senha incorreta", async () => {
    const pending = session.login(DEMO_USERS[0]!.email, "incorreta");
    await vi.runAllTimersAsync();
    expect(await pending).toBeNull();
    expect(session.get()).toBeNull();
  });
  it("ignora sessão com JSON corrompido", () => {
    localStorage.setItem("conciliacao:sessao", "{");
    expect(() => session.restore()).not.toThrow();
    expect(session.get()).toBeNull();
  });
  it("cadastros clínicos não herdam a identidade dos profissionais de demonstração", async () => {
    const pending = session.register(
      "Profissional novo",
      "novo@demo.hospital",
      "demo1234",
      "cirurgiao",
    );
    await vi.runAllTimersAsync();
    const user = await pending;
    expect(user.surgeonId).toBe(user.id);
    expect(DEMO_USERS.some((demo) => demo.surgeonId === user.surgeonId)).toBe(false);
  });
});
