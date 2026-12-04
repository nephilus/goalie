import type { DecisionLabel } from '../shared/work-assessment';
import type { UseWorkAssessmentsResult } from './use-work-assessments';

export const decisionLabels: Record<DecisionLabel, string> = {
  needed: 'Decision needed',
  not_evidenced: 'No outstanding decision evidenced',
  unclear: 'Unclear',
};
export const decisionBadgeLabels: Record<DecisionLabel, string> = {
  needed: 'Needs decision',
  not_evidenced: 'Ok',
  unclear: 'Unclear',
};

/** Include the literal badge text for speech control and the full qualified meaning. */
export function decisionAccessibleLabel(decision: DecisionLabel): string {
  const visible = decisionBadgeLabels[decision], full = decisionLabels[decision];
  return visible === full ? full : `${visible} (${full})`;
}

type DecisionAssessment = Pick<UseWorkAssessmentsResult,
  'entriesByItemId' | 'scopeItemIds' | 'pendingIds' | 'errorsByItemId' | 'refreshRequiredIds'>;

/** A saved result is a classification only while its input and scope are current. */
export function currentDecisionLabel(itemId: string, assessment?: DecisionAssessment): DecisionLabel | null {
  if (!assessment || !assessment.scopeItemIds.has(itemId) || assessment.pendingIds.has(itemId) ||
    assessment.errorsByItemId.has(itemId) || assessment.refreshRequiredIds.has(itemId)) return null;
  const entry = assessment.entriesByItemId.get(itemId);
  return entry?.state === 'current' && entry.currentInputKey !== null &&
    entry.currentInputKey === entry.assessment?.inputKey ? entry.assessment.labels.decision : null;
}
