import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ScheduleSettings from '../components/event/ScheduleSettings';
import { MapPin, Calendar, Plus, Users, CalendarPlus, Share2, SlidersHorizontal, Settings } from 'lucide-react';
import Sheet from '../components/ui/Sheet';
import Loader from '../components/ui/Loader';
import AppShell from '../layouts/AppShell';
import Panel from '../components/primitives/Panel';
import Button from '../components/primitives/Button';
import LiveNowSection from '../components/event/LiveNowSection';
import UpcomingList from '../components/event/UpcomingList';
import ScheduleAgenda from '../components/event/ScheduleAgenda';
import ExamTimetableView from '../components/event/ExamTimetableView';
import ReferenceScheduleView from '../components/event/ReferenceScheduleView';
import DayChanges from '../components/event/DayChanges';
import TimetableSearch from '../components/event/TimetableSearch';
import PeopleDirectory from '../components/event/PeopleDirectory';
import AddYearPanel from '../components/event/AddYearPanel';
import CollegePanel from '../components/event/CollegePanel';
import ExportButtons from '../components/event/ExportButtons';
import TimetableAssistant from '../components/event/TimetableAssistant';
import PrivateAccessGate from '../components/event/PrivateAccessGate';
import CreateActivityModal from '../components/event/CreateActivityModal';
import { useApi } from '../hooks/useApi';
import { getCurrentActivities, getUpcomingActivities } from '../utils/scheduleTime';
import ChatPanel from '../components/event/ChatPanel';
import PendingProposals from '../components/event/PendingProposals';
import PeopleModal from '../components/event/PeopleModal';
import BulkImportModal from '../components/event/BulkImportModal';
import EditStakeholdersModal from '../components/event/EditStakeholdersModal';
import EditDependenciesModal from '../components/event/EditDependenciesModal';

export default function EventPage() {
  const { eventId } = useParams();
  const apiFetch = useApi();
  const navigate = useNavigate();
  const [showSettings, setShowSettings] = useState(false);

  const [schedule, setSchedule] = useState(null);
  const [activities, setActivities] = useState([]);
  const [referenceEntries, setReferenceEntries] = useState([]);
  const [viewerRole, setViewerRole] = useState(null);
  const [viewerId, setViewerId] = useState(null);
  const [status, setStatus] = useState('loading');
  const [accessCode, setAccessCode] = useState(() => new URLSearchParams(window.location.search).get('code'));
  const [showCollege, setShowCollege] = useState(false);
  const [attemptedCode, setAttemptedCode] = useState(() => new URLSearchParams(window.location.search).has('code'));
  const [view, setView] = useState('event');
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const [showDirectory, setShowDirectory] = useState(false);
  const [showYear, setShowYear] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [editingStakeholdersFor, setEditingStakeholdersFor] = useState(null);
  const [editingDependenciesFor, setEditingDependenciesFor] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [changes, setChanges] = useState({});
  const [removedItems, setRemovedItems] = useState([]);
  const [showTools, setShowTools] = useState(false);
  const closeTools = useCallback(() => setShowTools(false), []);
  const loadedFor = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatus((s) => (s === 'ready' ? s : 'loading'));
      try {
        const query = accessCode ? `?accessCode=${encodeURIComponent(accessCode)}` : '';
        const scheduleRes = await apiFetch(`/api/schedules/${eventId}${query}`);
        const activitiesRes = await apiFetch(`/api/schedules/${eventId}/activities${query}`);
        const referenceEntriesRes = await apiFetch(`/api/schedules/${eventId}/reference-entries${query}`);
        let changeMap = {};
        let removedList = [];
        try {
          const changesRes = await apiFetch(`/api/schedules/${eventId}/changes${query}`);
          changeMap = changesRes?.changes || {};
          removedList = changesRes?.removed || [];
        } catch {
          // Change history is an enhancement - never block the schedule on it.
        }
        if (cancelled) return;
        setSchedule(scheduleRes.schedule);
        setViewerRole(scheduleRes.viewerRole);
        setViewerId(scheduleRes.viewerId);
        setActivities(activitiesRes);
        setReferenceEntries(referenceEntriesRes);
        setChanges(changeMap);
        setRemovedItems(removedList);
        loadedFor.current = eventId;
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        // A failed refresh keeps the timetable already on screen.
        setStatus((s) => (err.status === 403 ? 'denied' : s === 'ready' && loadedFor.current === eventId ? s : 'error'));
      }
    }
    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, accessCode, refreshTick]);

  const liveNow = useMemo(() => getCurrentActivities(activities), [activities]);
  const upcoming = useMemo(() => getUpcomingActivities(activities), [activities]);
  const isMember = Boolean(viewerRole);
  const canEdit = viewerRole === 'owner' || viewerRole === 'manager'; // mirrors backend's requireRole('manager') floor exactly
  // A year coordinator cannot add whole years, so the button is not offered to them.
  const limited = Boolean(schedule?.members?.find((m) => String(m.userId) === String(viewerId))?.years?.length);
  const hasActivities = activities.length > 0;
  const hasReferenceEntries = referenceEntries.length > 0;
  const isTimetable = referenceEntries.some((e) => e.entryType === 'recurring_weekly')
    && !referenceEntries.some((e) => e.metadata?.some((m) => /^\s*menu\s*:/i.test(m)));
  const canAsk = isMember && (canEdit || !isTimetable);
  const isExamLike = (schedule?.sourceDocumentType || '').toLowerCase().includes('exam');
  const visibleActivities = useMemo(
    () => (view === 'mine' ? activities.filter((a) => a.stakeholders?.some((s) => s.userId === viewerId)) : activities),
    [view, activities, viewerId]
  );

  if (status === 'loading') return <Loader text="Opening the timetable…" />;
  if (status === 'denied') {
    return <PrivateAccessGate showError={attemptedCode} onSubmitCode={(code) => { setAttemptedCode(true); setAccessCode(code); }} />;
  }
  if (status === 'error') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ink px-6 text-center text-sm text-mist">
        <p>We couldn&apos;t open this timetable. It may have been removed, or your connection dropped.</p>
        <button type="button" onClick={() => { setStatus('loading'); setRefreshTick((t) => t + 1); }} className="min-h-11 rounded-lg border border-border px-5 text-chalk hover:border-amber">Try again</button>
      </div>
    );
  }

  const tools = isTimetable && canEdit ? [
    { label: 'People and notifications', hint: 'Add teachers and students', icon: Users, run: () => setShowDirectory(true) },
    !limited && { label: 'Add a year', hint: 'Build another year alongside this one', icon: CalendarPlus, run: () => setShowYear(true) },
    { label: 'Share and departments', hint: 'Links and who can edit', icon: Share2, run: () => setShowCollege(true) },
  ].filter(Boolean) : [];
  const downloads = { scheduleId: eventId, accessCode: accessCode || schedule.accessCode, name: schedule.name };

  return (
    <AppShell
      topBarContent={
        <>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">{schedule.name}</h1>
            <p className="truncate text-xs text-mist">{[schedule.status, schedule.location].filter(Boolean).join(' · ')}</p>
          </div>
          {!isMember && <span className="shrink-0 text-xs text-mist">Public view</span>}
          {viewerRole === 'owner' && (
            <button type="button" onClick={() => setShowSettings(true)} aria-label="Timetable settings: who can see it, or delete it" title="Settings and delete"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-mist transition hover:rotate-45 hover:bg-panel-raised hover:text-chalk">
              <Settings size={18} />
            </button>
          )}
        </>
      }
      inspector={
        <div className="space-y-4">
          <Panel>
            <h3 className="text-sm font-medium text-mist mb-3">Event details</h3>
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2"><MapPin size={14} className="text-mist" /> {schedule.location || 'No location set'}</p>
              <p className="flex items-center gap-2"><Calendar size={14} className="text-mist" /> {schedule.status}</p>
              {(schedule.sourceContext?.orgName || schedule.sourceContext?.academicTerm) && (
                <p className="text-xs text-mist">{[schedule.sourceContext.orgName, schedule.sourceContext.academicTerm].filter(Boolean).join(' · ')}</p>
              )}
            </div>
          </Panel>
          {!isMember && <Panel><p className="text-sm text-mist">Sign in to see your personal schedule, get notified of changes, and message MARSHAL directly.</p></Panel>}
        </div>
      }
      onChatClick={canAsk ? () => setChatOpen(true) : undefined}
    >
      <div className="space-y-4 sm:space-y-6">
        {isTimetable && <TimetableSearch scheduleId={eventId} entries={referenceEntries} accessCode={accessCode} refreshKey={refreshTick} />}
        <PendingProposals scheduleId={eventId} canDecide={canEdit} onDecided={() => setRefreshTick((t) => t + 1)} />

        {isTimetable && (
          <>
            <div className="hidden flex-wrap items-center justify-end gap-2 md:flex">
              {tools.map(({ label, icon: Icon, run }) => <Button key={label} variant="secondary" size="sm" onClick={run}><Icon size={14} /> {label}</Button>)}
              <ExportButtons {...downloads} />
            </div>
            <button type="button" onClick={() => setShowTools(true)} className="flex min-h-12 w-full items-center gap-3 rounded-lg border border-border bg-panel px-4 text-left text-sm transition active:scale-[0.98] md:hidden">
              <SlidersHorizontal size={18} className="text-amber" />
              <span className="flex-1">{tools.length ? 'Manage, share and download' : 'Download or print'}</span>
            </button>
          </>
        )}
        {showTools && (
          <Sheet title="Timetable tools" onClose={closeTools}>
            <div className="space-y-2">
              {tools.map(({ label, hint, icon: Icon, run }) => (
                <button key={label} type="button" onClick={() => { setShowTools(false); run(); }} className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-border px-4 text-left transition hover:border-amber/70 active:scale-[0.98]">
                  <Icon size={18} className="shrink-0 text-amber" />
                  <span className="min-w-0"><span className="block text-sm">{label}</span><span className="block text-xs text-mist">{hint}</span></span>
                </button>
              ))}
              <p className="pt-3 text-xs text-mist">Download or print</p>
              <ExportButtons {...downloads} stacked />
            </div>
          </Sheet>
        )}
        {showSettings && <ScheduleSettings schedule={schedule} onClose={() => setShowSettings(false)}
          onChanged={(saved) => setSchedule((s) => ({ ...s, visibility: saved.visibility, accessCode: saved.accessCode }))}
          onDeleted={() => navigate('/schedules', { replace: true })} />}
        {showCollege && <CollegePanel scheduleId={eventId} onClose={() => setShowCollege(false)} onChanged={() => setRefreshTick((t) => t + 1)} />}
        {showDirectory && <PeopleDirectory scheduleId={eventId} isOwner={viewerRole === 'owner'} onClose={() => setShowDirectory(false)} />}
        {showYear && <AddYearPanel scheduleId={eventId} entries={referenceEntries} isOwner={viewerRole === 'owner'}
          onClose={() => setShowYear(false)} onChanged={() => setRefreshTick((t) => t + 1)} />}
        {isTimetable && <DayChanges key={refreshTick} scheduleId={eventId} canEdit={canEdit} entries={referenceEntries} accessCode={accessCode} />}
        {hasReferenceEntries && <ReferenceScheduleView referenceEntries={referenceEntries} schedule={schedule} changes={changes} />}
        {isExamLike && hasActivities && <ExamTimetableView activities={activities} schedule={schedule} changes={changes} removed={removedItems} />}
        {hasActivities && !isExamLike && (
          <>
            <section>
              <h2 className="mb-3 text-sm font-medium text-mist">Happening now</h2>
              <LiveNowSection activities={liveNow} viewerId={viewerId} />
            </section>
            <section className="grid grid-cols-1 lg:grid-cols-4 gap-4">
              <div className="lg:col-span-1"><UpcomingList activities={upcoming} /></div>
              <div className="min-w-0 lg:col-span-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  {isMember ? (
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant={view === 'event' ? 'primary' : 'secondary'} onClick={() => setView('event')}>Event schedule</Button>
                      <Button size="sm" variant={view === 'mine' ? 'primary' : 'secondary'} onClick={() => setView('mine')}>My schedule</Button>
                    </div>
                  ) : <div />}
                  {canEdit && (
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => setShowAddActivity(true)}>
                        <Plus size={14} /> Add activity
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setShowPeople(true)}>People</Button>
                      <Button size="sm" variant="secondary" onClick={() => setShowBulkImport(true)}>Bulk import</Button>
                    </div>
                  )}
                </div>
                <ScheduleAgenda
                  activities={isMember ? visibleActivities : activities}
                  schedule={schedule}
                  changes={changes}
                  removed={view === 'mine' ? [] : removedItems}
                  canEdit={canEdit}
                  onManageStakeholders={setEditingStakeholdersFor}
                  onManageDependencies={setEditingDependenciesFor}
                />
              </div>
            </section>
          </>
        )}
      </div>

      {showAddActivity && (
        <CreateActivityModal
          scheduleId={eventId}
          onClose={() => setShowAddActivity(false)}
          onCreated={(newActivity) => {
            setActivities((prev) => [...prev, newActivity]);
            setShowAddActivity(false);
          }}
        />
      )}
      {showPeople && <PeopleModal scheduleId={eventId} viewerRole={viewerRole} onClose={() => setShowPeople(false)} />}
      {showBulkImport && <BulkImportModal scheduleId={eventId} onClose={() => setShowBulkImport(false)} onImported={() => setRefreshTick((t) => t + 1)} />}
      {editingStakeholdersFor && (
        <EditStakeholdersModal
          scheduleId={eventId}
          activity={editingStakeholdersFor}
          onClose={() => setEditingStakeholdersFor(null)}
          onSaved={() => { setEditingStakeholdersFor(null); setRefreshTick((t) => t + 1); }}
        />
      )}
      {editingDependenciesFor && (
        <EditDependenciesModal
          scheduleId={eventId}
          activity={editingDependenciesFor}
          onClose={() => setEditingDependenciesFor(null)}
          onSaved={() => { setEditingDependenciesFor(null); setRefreshTick((t) => t + 1); }}
        />
      )}
      {chatOpen && (isTimetable && canEdit
        ? <TimetableAssistant scheduleId={eventId} entries={referenceEntries}
            onClose={() => setChatOpen(false)} onChanged={() => setRefreshTick((t) => t + 1)} />
        : <ChatPanel scheduleId={eventId} onClose={() => setChatOpen(false)} />)}
    </AppShell>
  );
}
