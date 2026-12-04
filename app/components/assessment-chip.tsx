import { Sparkles } from 'lucide-react';
import { decisionBadgeLabels, decisionLabels } from '../lib/work-assessment-display';
import type { DecisionLabel } from '../shared/work-assessment';
import { Badge } from './ui/badge';

type AssessmentChipProps = { state: 'current'; decision: DecisionLabel } | { state: 'pending' | 'failed' | 'refresh' };

/** Keep the Jev mark and classification wording identical across work surfaces. */
export function AssessmentChip(props: AssessmentChipProps) {
  const text = props.state === 'current' ? decisionBadgeLabels[props.decision] :
    props.state === 'pending' ? 'Updating…' : props.state === 'failed' ? 'Assessment failed' : 'Refresh needed';
  const title = props.state === 'current' ? `Goalie: ${decisionLabels[props.decision]}` : text;
  return <Badge className={`field-provenance assessment-chip assessment-${props.state}`} title={title} variant="outline"><Sparkles aria-hidden="true" /><span>{text}</span></Badge>;
}
