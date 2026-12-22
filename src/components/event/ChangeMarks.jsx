import { useState } from 'react';
import { ChevronDown, ChevronUp, History } from 'lucide-react';
import { changeLabel, formatChangeValue, timeAgo } from '../../utils/scheduleChanges';

/** Small "UPDATED" / "NEW" tag. Uses the info (blue) status colour - amber stays reserved for "live now". */
export function ChangeChip({ badge }) {
  if (!badge) return null;
  return (
    <span
      title={badge.at ? `Updated ${timeAgo(badge.at)}` : undefined}
      className="inline-flex items-center gap-1 rounded-sm bg-info/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-info"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-info" />
      {badge.kind === 'new' ? 'New' : 'Updated'}
    </span>
  );
}

/** "Time  Aug 24, 10:00 AM -> Aug 26, 2:00 PM" - old value struck through, new value bright. */
export function ChangeDetail({ badge, className = '' }) {
  if (!badge || badge.kind !== 'changed' || !badge.items?.length) return null;
  return (
    <div className={`space-y-0.5 text-[11px] ${className}`}>
      {badge.items.map((item, i) => (
        <p key={`${item.field}-${i}`} className="text-mist">
          <span className="text-info">{changeLabel(item.field)}</span>{' '}
          <span className="line-through opacity-70">{formatChangeValue(item.field, item.from)}</span>
          {' → '}
          <span className="text-chalk">{formatChangeValue(item.field, item.to)}</span>
        </p>
      ))}
    </div>
  );
}

const KIND_LABEL = { changed: 'Updated', added: 'Added', removed: 'Removed' };

export function ChangeFeed({ rows, label = 'Recent changes' }) {
  const [open, setOpen] = useState(true);
  const [showAll, setShowAll] = useState(false);
  if (!rows || rows.length === 0) return null;
  const shown = showAll ? rows : rows.slice(0, 5);
  return (
    <div className="rounded-md border border-info/30 bg-info/5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3 py-2 text-left"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-chalk">
          <History size={14} className="text-info" />
          {label}
          <span className="rounded-sm bg-info/15 px-1.5 text-[11px] text-info">{rows.length}</span>
        </span>
        {open ? <ChevronUp size={14} className="text-mist" /> : <ChevronDown size={14} className="text-mist" />}
      </button>
      {open && (
        <div className="border-t border-info/20">
          <ul className="divide-y divide-border/60">
            {shown.map((row) => (
              <li key={row.id} className="px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-sm px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                      row.kind === 'removed' ? 'bg-critical/10 text-critical' : 'bg-info/10 text-info'
                    }`}
                  >
                    {KIND_LABEL[row.kind]}
                  </span>
                  <span className="text-sm text-chalk">{row.title}</span>
                  <span className="ml-auto text-[11px] text-mist">{timeAgo(row.at)}</span>
                </div>
                {row.kind === 'changed' && (
                  <ChangeDetail badge={{ kind: 'changed', items: row.items }} className="mt-1" />
                )}
                {row.kind === 'removed' && row.was && (
                  <p className="mt-1 text-[11px] text-mist">Was {formatChangeValue('scheduledStart', row.was)}</p>
                )}
              </li>
            ))}
          </ul>
          {rows.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="w-full border-t border-info/20 px-3 py-1.5 text-xs text-info hover:underline"
            >
              {showAll ? 'Show fewer' : `Show ${rows.length - 5} more`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
