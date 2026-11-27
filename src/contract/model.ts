/**
 * ContractData — the structured, editable form state of a contract.
 * Stored as the contract's draft (jsonb) and snapshotted with every sent version.
 * All money values are integer rials. All dates are ISO calendar dates (YYYY-MM-DD).
 */
import type { MoneyUnit } from '../lib/format';

export type FamilyId = 'graphic' | 'content' | 'uiux' | 'web' | 'software' | 'motion';

export type PersonType = 'natural' | 'legal';

export interface Party {
  personType: PersonType;
  /** Natural person: full name. Legal person: registered company name. */
  name: string;
  /** Optional trade name / studio name (natural persons). */
  tradeName: string;
  /** Natural: national code (optional). Legal: national ID «شناسه ملی». */
  nationalId: string;
  /** Legal persons: registration number (optional). */
  registrationNo: string;
  /** Legal persons: authorised signatory name and title. */
  representative: string;
  representativeTitle: string;
  email: string;
  phone: string;
  address: string;
}

export interface Deliverable {
  id: string;
  /** Key in the deliverable catalog, or null for a custom item. */
  catalogKey: string | null;
  title: string;
  /** Plain-language explanation shown to the client and printed in the contract. */
  description: string;
  qty: number;
  formats: string;
  /** final = usable output, source = editable master files, doc, code, access, service */
  kind: DeliverableKind;
}

export type DeliverableKind = 'final' | 'source' | 'doc' | 'code' | 'access' | 'service';

export type PaymentTrigger = 'signing' | 'start' | 'milestone' | 'delivery' | 'final_approval' | 'period_start' | 'date';

export interface PaymentStage {
  id: string;
  title: string;
  /** Integer percent of the total (1–100). */
  percent: number;
  trigger: PaymentTrigger;
  /** milestone id when trigger = milestone. */
  milestoneId?: string;
  /** date (ISO) when trigger = date. */
  date?: string;
  /** Days allowed for payment after the trigger event. */
  dueDays: number;
}

export interface PaymentPlan {
  id: string;
  label: string;
  stages: PaymentStage[];
}

export interface Milestone {
  id: string;
  title: string;
  /** Working timeline: days after project start. */
  dayOffset: number;
}

export type RightsModel = 'transfer' | 'exclusive_license' | 'nonexclusive_license';
export type PortfolioPolicy = 'after_publication' | 'after_date' | 'with_permission' | 'not_allowed';

export interface ClauseState {
  key: string;
  enabled: boolean;
  /** Provider-edited body (null = template text). Only for editable clauses. */
  customBody: string | null;
  customTitle: string | null;
}

export interface CustomClause {
  id: string;
  title: string;
  body: string;
}

/** An additional independent service item within one contract (spec 7.8). */
export interface ServiceItem {
  id: string;
  /** Stable subtype id from the services catalog. */
  subtypeId: string;
  /** Item title as shown in the contract table. */
  title: string;
  /** Plain-language scope note for this item. */
  note: string;
  qty: number;
}

export interface ContractData {
  schema: 1;
  family: FamilyId;
  subtype: string;
  title: string;
  parties: { provider: Party; client: Party };
  scope: {
    summary: string;
    /** Family/subtype specific answers keyed by field id. */
    fields: Record<string, string | number | boolean | string[]>;
    clientProvides: string;
    outOfScope: string;
  };
  deliverables: Deliverable[];
  timeline: {
    startMode: 'on_agreement' | 'on_prepayment' | 'date';
    startDate: string;
    durationDays: number;
    milestones: Milestone[];
    clientResponseDays: number;
  };
  revisions: {
    rounds: number;
    extraMode: 'none' | 'per_round' | 'hourly' | 'quote';
    extraFee: number; // rial
    approvalDays: number;
    deemedApproval: boolean;
    /** How one revision round is defined (plain language, shown to the client). */
    roundDefinition: string;
  };
  payment: {
    unit: MoneyUnit;
    total: number; // rial
    mode: 'fixed' | 'choice';
    plans: PaymentPlan[];
    vat: 'not_applicable' | 'included' | 'excluded';
    lateDeliveryPenalty: { enabled: boolean; percentPerDay: number; capPercent: number };
  };
  rights: {
    model: RightsModel;
    usageScope: string;
    territory: 'iran' | 'worldwide';
    durationYears: number;
    sourceFiles: 'included' | 'not_included' | 'extra_fee';
    sourceFee: number;
    portfolio: PortfolioPolicy;
    portfolioDate: string;
    credit: 'not_required' | 'required';
    thirdParty: string;
  };
  terms: {
    confidentiality: boolean;
    confidentialityYears: number;
    cancellationFeePercent: number;
    noticeCureDays: number;
    inactivityDays: number;
    dispute: 'court' | 'arbitration';
    arbitratorName: string;
    city: string;
  };
  clauses: ClauseState[];
  customClauses: CustomClause[];
  /** Optional additional service items (each independent, printed in the subject article). */
  serviceItems?: ServiceItem[];
  /** Order of article keys (template + custom). */
  order: string[];
}

export const PAYMENT_TRIGGER_LABEL: Record<PaymentTrigger, string> = {
  signing: 'هم‌زمان با ثبت توافق دو طرف',
  start: 'هنگام شروع کار',
  milestone: 'پس از تأیید یک مرحله کاری',
  delivery: 'هنگام تحویل خروجی‌های نهایی',
  final_approval: 'پس از تأیید نهایی کارفرما',
  period_start: 'در ابتدای هر دوره',
  date: 'در تاریخ معین',
};

export const RIGHTS_LABEL: Record<RightsModel, string> = {
  transfer: 'واگذاری حقوق مادی به کارفرما پس از تسویه کامل',
  exclusive_license: 'مجوز استفاده انحصاری در محدوده مشخص',
  nonexclusive_license: 'مجوز استفاده غیرانحصاری در محدوده مشخص',
};

export const PORTFOLIO_LABEL: Record<PortfolioPolicy, string> = {
  after_publication: 'مجاز پس از انتشار عمومی اثر توسط کارفرما',
  after_date: 'مجاز از تاریخ معین',
  with_permission: 'فقط با اجازه کتبی کارفرما در هر مورد',
  not_allowed: 'مجاز نیست',
};
