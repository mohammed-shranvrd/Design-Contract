import { DELIVERABLES } from '../catalog/deliverables';
import { familyById, subtypeOf, type FieldValue } from '../catalog/families';
import type { ContractData, FamilyId, Party } from './model';
import { planFromPreset, uid } from './payment';
import { ARTICLE_TEMPLATES, defaultOrder } from './articles';
import { LEGACY_SUBTYPE } from '../catalog/families';

export function emptyParty(): Party {
  return { personType: 'natural', name: '', tradeName: '', nationalId: '', registrationNo: '', representative: '', representativeTitle: '', email: '', phone: '', address: '' };
}

export function defaultFields(family: FamilyId, subtype: string): Record<string, FieldValue> {
  const fam = familyById(family)!;
  const out: Record<string, FieldValue> = {};
  for (const f of fam.fields) {
    if (f.subtypes && !f.subtypes.includes(subtype)) continue;
    if (f.default !== undefined) out[f.id] = Array.isArray(f.default) ? [...f.default] : f.default;
    else out[f.id] = f.type === 'multiselect' ? [] : f.type === 'boolean' ? false : f.type === 'number' ? 0 : '';
  }
  return out;
}

export function deliverablesFor(family: FamilyId, subtype: string) {
  const fam = familyById(family)!;
  return subtypeOf(fam, subtype).deliverables.map((key) => {
    const d = DELIVERABLES[key];
    return { id: uid('dl'), catalogKey: key, title: d.title, description: d.description, qty: d.defaultQty ?? 1, formats: d.formats, kind: d.kind };
  });
}

export function newContractData(family: FamilyId, subtype: string, provider?: Party): ContractData {
  const fam = familyById(family)!;
  const st = subtypeOf(fam, LEGACY_SUBTYPE[family]?.[subtype] ?? subtype);
  const milestones = fam.defaults.milestones.map((m) => ({ id: uid('ms'), ...m }));
  return {
    schema: 1,
    family,
    subtype: st.id,
    title: st.title,
    parties: { provider: provider ? { ...emptyParty(), ...provider } : emptyParty(), client: emptyParty() },
    scope: { summary: '', fields: defaultFields(family, st.id), clientProvides: '', outOfScope: '' },
    deliverables: deliverablesFor(family, st.id),
    timeline: { startMode: 'on_prepayment', startDate: '', durationDays: fam.defaults.durationDays, milestones, clientResponseDays: 3 },
    revisions: { rounds: fam.defaults.rounds, extraMode: 'quote', extraFee: 0, approvalDays: 5, deemedApproval: true, roundDefinition: '' },
    payment: {
      unit: 'toman',
      total: 0,
      mode: 'fixed',
      plans: [planFromPreset(milestones.length ? 'p304030' : 'p50', milestones[0]?.id)],
      vat: 'not_applicable',
      lateDeliveryPenalty: { enabled: false, percentPerDay: 0.5, capPercent: 10 },
    },
    rights: {
      model: fam.defaults.rights,
      usageScope: '',
      territory: 'worldwide',
      durationYears: 30,
      sourceFiles: deliverablesFor(family, st.id).some((dl) => dl.kind === 'source') ? 'included' : 'not_included',
      sourceFee: 0,
      portfolio: 'after_publication',
      portfolioDate: '',
      credit: 'not_required',
      thirdParty: '',
    },
    terms: {
      confidentiality: true,
      confidentialityYears: 2,
      cancellationFeePercent: 20,
      noticeCureDays: 7,
      inactivityDays: 30,
      dispute: 'court',
      arbitratorName: '',
      city: '',
    },
    clauses: ARTICLE_TEMPLATES.map((a) => ({ key: a.key, enabled: a.defaultEnabled, customBody: null, customTitle: null })),
    customClauses: [],
    serviceItems: [],
    order: defaultOrder(),
  };
}

/** Upgrades older/partial drafts so the editor can always rely on every key existing. */
export function hydrate(data: ContractData): ContractData {
  // Retired subtype ids map onto their current equivalents so old drafts keep working.
  const subtype = (LEGACY_SUBTYPE[data.family as FamilyId] as Record<string, string> | undefined)?.[data.subtype] ?? data.subtype;
  const normalized: ContractData = { ...data, subtype: subtype as ContractData['subtype'] };
  const base = newContractData(normalized.family, normalized.subtype);
  const merged: ContractData = {
    ...base,
    ...normalized,
    parties: { provider: { ...base.parties.provider, ...data.parties?.provider }, client: { ...base.parties.client, ...data.parties?.client } },
    scope: { ...base.scope, ...data.scope, fields: { ...base.scope.fields, ...(data.scope?.fields ?? {}) } },
    timeline: { ...base.timeline, ...data.timeline },
    revisions: { ...base.revisions, ...data.revisions },
    payment: { ...base.payment, ...data.payment, lateDeliveryPenalty: { ...base.payment.lateDeliveryPenalty, ...data.payment?.lateDeliveryPenalty } },
    rights: { ...base.rights, ...data.rights },
    terms: { ...base.terms, ...data.terms },
    deliverables: data.deliverables ?? base.deliverables,
    customClauses: data.customClauses ?? [],
    serviceItems: data.serviceItems ?? [],
  };
  // clause states for any new template
  const known = new Set((data.clauses ?? []).map((c) => c.key));
  merged.clauses = [...(data.clauses ?? []), ...base.clauses.filter((c) => !known.has(c.key))];
  // order: keep provider order, add missing keys before "final", drop unknown
  const valid = new Set([...ARTICLE_TEMPLATES.map((a) => a.key), ...merged.customClauses.map((c) => c.id)]);
  const order = (data.order ?? []).filter((k) => valid.has(k));
  for (const k of [...defaultOrder(), ...merged.customClauses.map((c) => c.id)]) {
    if (!order.includes(k)) {
      const fi = order.indexOf('final');
      if (fi >= 0) order.splice(fi, 0, k);
      else order.push(k);
    }
  }
  // parties first, final last
  merged.order = ['parties', ...order.filter((k) => k !== 'parties' && k !== 'final'), 'final'];
  return merged;
}
