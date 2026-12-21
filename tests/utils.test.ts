import { describe, expect, it } from "vitest";
import { addDays, daysBetween, formatBR, formatMinutes, formatTime, isISODate, parseBR, todayISO, weekday } from "@/lib/dates";
import { formatBRL, parseBRL } from "@/lib/money";
import { isValidCPF, percent } from "@/lib/validation";

describe("datas (padrão brasileiro, fuso de Brasília)", () => {
  it("formata e lê DD/MM/AAAA", () => {
    expect(formatBR("2026-12-21")).toBe("21/12/2026");
    expect(parseBR("21/12/2026")).toBe("2026-12-21");
    expect(parseBR("31/02/2026")).toBeNull();
    expect(formatBR(null)).toBe("—");
  });
  it("usa o dia de Brasília, não o UTC", () => {
    // 02:30 UTC de 22/12 = 23:30 de 21/12 em Brasília
    expect(todayISO(Date.UTC(2026, 11, 22, 2, 30))).toBe("2026-12-21");
    expect(formatTime(Date.UTC(2026, 11, 22, 2, 30))).toBe("23:30");
  });
  it("soma dias, inclusive virando mês e ano", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-31", 30)).toBe("2026-03-02");
    expect(daysBetween("2026-12-21", "2027-01-20")).toBe(30);
  });
  it("dia da semana e validação", () => {
    expect(weekday("2026-12-21")).toBe(1); // segunda-feira
    expect(isISODate("2026-13-01")).toBe(false);
  });
  it("minutos em formato curto", () => {
    expect(formatMinutes(45)).toBe("45min");
    expect(formatMinutes(240)).toBe("4h");
    expect(formatMinutes(200)).toBe("3h20");
  });
});

describe("dinheiro em R$ (centavos)", () => {
  it("formata", () => {
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
    expect(formatBRL(0)).toBe("R$ 0,00");
  });
  it("lê formatos comuns e rejeita inválidos", () => {
    expect(parseBRL("1.234,56")).toBe(123456);
    expect(parseBRL("R$ 10")).toBe(1000);
    expect(parseBRL("99.9")).toBe(9990);
    expect(parseBRL("abc")).toBeNull();
    expect(parseBRL("")).toBeNull();
  });
});

describe("validações", () => {
  it("CPF", () => {
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("52998224724")).toBe(false);
    expect(isValidCPF("111.111.111-11")).toBe(false);
  });
  it("percentual com uma casa e sem dividir por zero", () => {
    expect(percent(2, 3)).toBe(66.7);
    expect(percent(0, 0)).toBeNull();
  });
});
