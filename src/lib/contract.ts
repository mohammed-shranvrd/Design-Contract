// Convenience barrel for the contract domain used across the app.
export type {
  ContractData,
  Party,
  PersonType,
  Deliverable,
  DeliverableKind,
  PaymentTrigger,
  PaymentStage,
  PaymentPlan,
  Milestone,
  RightsModel,
  PortfolioPolicy,
  ClauseState,
  CustomClause,
  FamilyId,
} from "../contract/model";
export { PAYMENT_TRIGGER_LABEL, RIGHTS_LABEL, PORTFOLIO_LABEL } from "../contract/model";
export { emptyParty, defaultFields, newContractData, hydrate, deliverablesFor } from "../contract/defaults";
export { validateContract, type Issue, type SectionId } from "../contract/validate";
export { resolveArticles, renderVariants, renderVariant, type RenderMeta } from "../contract/render";
export {
  stageAmounts,
  percentSum,
  validatePlan,
  planFromPreset,
  PLAN_PRESETS,
  uid,
} from "../contract/payment";
export { familyById, subtypeOf, visibleFields, FAMILIES, optLabel } from "../catalog/families";
export type { FieldDef, FieldValue, FieldType } from "../catalog/families";
export { DELIVERABLES, DELIVERABLE_KIND_LABEL } from "../catalog/deliverables";
export type { DeliverableDef } from "../catalog/deliverables";
