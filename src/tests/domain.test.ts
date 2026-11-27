import { describe, expect, it } from "vitest";
import { newContractData, hydrate, validateContract, renderVariants, stageAmounts, percentSum, planFromPreset, validatePlan, PLAN_PRESETS } from "../lib/contract";
import { faDigits, isoToJalali, jalaliToIso, formatMoney, numberToWords, todayIso } from "../lib/format";
import { FAMILIES, visibleFields } from "../catalog/families";

/** Build a fully valid contract for render/validate tests. */
function validContract() {
  const d = newContractData("graphic", "logo");
  d.title = "طراحی لوگوی کافه نارنج";
  d.parties.provider.name = "علی رضایی";
  d.parties.provider.email = "ali@example.com";
  d.parties.client.name = "سارا محمدی";
  d.parties.client.email = "sara@example.com";
  d.payment.total = 30_000_000; // ۳۰ میلیون ریال = ۳ میلیون تومان
  d.payment.plans = [planFromPreset("p50")];
  d.scope.summary = "طراحی لوگو با سه پیش‌نویس و دو نوبت اصلاح";
  d.scope.fields = { ...d.scope.fields, brand: "کافه نارنج" };
  d.timeline.milestones = [{ id: "ms1", title: "پیش‌نویس اول", dayOffset: 7 }];
  return d;
}

describe("defaults & hydrate", () => {
  it("creates a complete new contract for each family", () => {
    for (const fam of FAMILIES) {
      const d = newContractData(fam.id as any, fam.subtypes[0].id);
      expect(d.schema).toBe(1);
      expect(d.clauses.length).toBeGreaterThan(0);
      expect(d.deliverables.length).toBeGreaterThan(0);
      expect(d.payment.plans.length).toBe(1);
      expect(Object.keys(d.scope.fields).length).toBeGreaterThan(0);
    }
  });

  it("hydrate fills missing keys and preserves user data", () => {
    const d = validContract();
    const partial = JSON.parse(JSON.stringify(d)) as any;
    delete partial.revisions;
    delete partial.payment.lateDeliveryPenalty;
    const h = hydrate(partial);
    expect(h.revisions.rounds).toBeGreaterThan(0);
    expect(h.payment.lateDeliveryPenalty.capPercent).toBeGreaterThan(0);
    expect(h.parties.client.name).toBe("سارا محمدی");
  });
});

describe("validateContract", () => {
  it("valid contract has no issues", () => {
    expect(validateContract(validContract())).toEqual([]);
  });

  it("flags missing names, emails, title, and total", () => {
    const d = validContract();
    d.parties.client.name = "";
    d.parties.provider.email = "not-an-email";
    d.title = "";
    d.payment.total = 0;
    const issues = validateContract(d);
    const msgs = issues.map((i) => i.message).join(" | ");
    expect(msgs).toContain("کارفرما");
    expect(msgs).toContain("ارائه‌دهنده");
    expect(msgs).toContain("عنوان");
    expect(issues.some((i) => i.section === "money")).toBe(true);
  });

  it("rejects invalid Iranian national codes but accepts valid ones", () => {
    const d = validContract();
    d.parties.client.nationalId = "0012345678"; // invalid checksum
    expect(validateContract(d).some((i) => i.message.includes("کد ملی"))).toBe(true);
    d.parties.client.nationalId = "0012345679"; // valid checksum
    expect(validateContract(d).some((i) => i.message.includes("کد ملی"))).toBe(false);
  });

  it("money issues appear when plan percentages do not sum to 100", () => {
    const d = validContract();
    d.payment.plans = [{ id: "p1", label: "غلط", stages: [{ id: "s1", title: "", percent: 60, trigger: "delivery", dueDays: 0 }] }];
    const issues = validateContract(d);
    expect(issues.some((i) => i.section === "money")).toBe(true);
  });
});

describe("payment helpers", () => {
  it("stageAmounts splits the total by percent", () => {
    const plan = planFromPreset("p304030", "ms1");
    const amounts = stageAmounts(1_000_000, plan);
    expect(amounts.map((a) => a.amount)).toEqual([300_000, 400_000, 300_000]);
    expect(percentSum(plan)).toBe(100);
  });

  it("validatePlan rejects percent drift and unknown milestones", () => {
    const plan = planFromPreset("p304030", "ms1");
    expect(validatePlan(plan, 1000, ["ms1"])).toEqual([]);
    expect(validatePlan(plan, 1000, []).length).toBeGreaterThan(0);
    const bad = { ...plan, stages: [{ ...plan.stages[0], percent: 120 }] };
    expect(validatePlan(bad, 1000, ["ms1"]).length).toBeGreaterThan(0);
  });

  it("all presets exist and validate", () => {
    expect(PLAN_PRESETS.length).toBeGreaterThanOrEqual(3);
    for (const p of PLAN_PRESETS) {
      const plan = planFromPreset(p.id);
      expect(percentSum(plan)).toBe(100);
    }
  });
});

describe("renderVariants", () => {
  it("fixed mode produces one variant keyed by plan id", () => {
    const d = validContract();
    const variants = renderVariants(d, { refCode: "DC-TEST-TEST" });
    const keys = Object.keys(variants);
    expect(keys.length).toBe(1);
    expect(keys[0]).toBe(d.payment.plans[0].id);
    const doc = variants[keys[0]];
    expect(doc.title).toContain("لوگو");
    expect(doc.articles.length).toBeGreaterThan(5);
    expect(doc.articles[0].num).toBe(1);
    expect(doc.meta.some(([, v]) => v === "DC-TEST-TEST")).toBe(true);
  });

  it("choice mode produces one variant per plan with choice metadata", () => {
    const d = validContract();
    d.payment.mode = "choice";
    d.payment.plans = [planFromPreset("p50"), planFromPreset("p304030", "ms1")];
    const variants = renderVariants(d, { refCode: "DC-TEST-TEST" });
    expect(Object.keys(variants).length).toBe(2);
    for (const doc of Object.values(variants)) {
      expect(doc.choice).toBeDefined();
      expect(doc.choice!.key.length).toBeGreaterThan(0);
    }
  });

  it("edited clause is flagged and custom clause appears in order", () => {
    const d = validContract();
    const target = d.clauses.find((c) => c.key === "confidentiality");
    d.clauses = d.clauses.map((c) => (c.key === target!.key ? { ...c, customBody: "متن ویرایش‌شده آزمایشی." } : c));
    const cid = "cc_test";
    d.customClauses = [{ id: cid, title: "شرط ویژه آزمایش", body: "این یک بند اختصاصی است." }];
    d.order = [...d.order, cid];
    const doc = Object.values(renderVariants(d, { refCode: "X" }))[0];
    const edited = doc.articles.find((a) => a.key === target!.key)!;
    expect(edited.origin).toBe("edited");
    const custom = doc.articles.find((a) => a.key === cid)!;
    expect(custom.origin).toBe("custom");
    expect(custom.title).toBe("شرط ویژه آزمایش");
  });

  it("confidentiality toggle hides the article", () => {
    const d = validContract();
    const docOn = Object.values(renderVariants(d, { refCode: "X" }))[0];
    const confKey = "confidentiality";
    expect(docOn.articles.some((a) => a.key === confKey)).toBe(true);
    d.terms.confidentiality = false;
    const docOff = Object.values(renderVariants(d, { refCode: "X" }))[0];
    expect(docOff.articles.some((a) => a.key === confKey)).toBe(false);
  });
});

describe("format helpers", () => {
  it("jalali round-trips", () => {
    const iso = "2026-11-27";
    const j = isoToJalali(iso)!;
    expect(j.jy).toBe(1405);
    expect(jalaliToIso(j)).toBe(iso);
  });

  it("faDigits converts latin digits", () => {
    expect(faDigits(123)).toBe("۱۲۳");
    expect(faDigits("4x5")).toBe("۴x۵");
  });

  it("formatMoney shows unit and rial equivalent", () => {
    const s = formatMoney(30_000_000, "toman");
    expect(s).toContain("تومان");
    expect(s).toContain("۳۰٬۰۰۰٬۰۰۰ ریال");
    const r = formatMoney(5_000_000, "rial", false);
    expect(r).toContain("ریال");
  });

  it("numberToWords handles round numbers", () => {
    expect(numberToWords(1_000_000)).toContain("میلیون");
    expect(numberToWords(0)).toBe("صفر");
  });

  it("todayIso returns a valid ISO date", () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("visibleFields", () => {
  it("respects subtype filtering", () => {
    const fam = FAMILIES.find((f) => f.id === "graphic")!;
    const fields = visibleFields(fam, fam.subtypes[0].id, {});
    expect(Array.isArray(fields)).toBe(true);
  });
});
