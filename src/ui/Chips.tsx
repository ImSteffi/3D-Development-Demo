import {SALE_STATUS, STAGES, type SaleStatus, type Stage} from '../data';

export function StageChip({stage}: {stage: Stage}) {
  const s = STAGES.find(x => x.id === stage)!;
  return <span className="chip"><i style={{background: s.color}} aria-hidden="true" />{s.label}</span>;
}
export function StatusChip({status}: {status: SaleStatus}) {
  const s = SALE_STATUS[status];
  return <span className={`chip chip--${status === 'müüdud' ? 'muted' : 'status'}`}><i style={{background: s.color}} aria-hidden="true" />{s.label}</span>;
}
export function StageLegend({className = ''}: {className?: string}) {
  return (
    <ul className={`legend ${className}`} aria-label="Hoonete etapid mudelil">
      {STAGES.map(s => <li key={s.id}><i style={{background: s.color}} aria-hidden="true" />{s.label}</li>)}
    </ul>
  );
}
