import { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin, Calendar, Plus, Users } from 'lucide-react';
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
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setStatus(err.status === 403 ? 'denied' : 'error');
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

  if (status === 'loading') {
    return <div className="flex h-screen items-center justify-center bg-ink text-mist text-sm">Loading...</div>;
  }
  if (status === 'denied') {
    return <PrivateAccessGate showError={attemptedCode} onSubmitCode={(code) => { setAttemptedCode(true); setAccessCode(code); }} />;
  }
  if (status === 'error') {
    return <div className="flex h-screen items-center justify-center bg-ink text-mist text-sm">Couldn't load this event. It may not exist, or the server may be unreachable.</div>;
  }

  return (
    <AppShell
      topBarContent={
        <>
          <div>
            <h1 className="text-sm font-semibold">{schedule.name}</h1>
            <p className="text-xs text-mist">{schedule.status} · {schedule.location}</p>
          </div>
          {canAsk && <Button variant="primary" size="sm" onClick={() => setChatOpen(true)}>Report a problem</Button>}
          {!isMember && <span className="text-xs text-mist">Public view</span>}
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
      <div className="space-y-6">
        <PendingProposals scheduleId={eventId} canDecide={canEdit} onDecided={() => setRefreshTick((t) => t + 1)} />

        {isTimetable && canEdit && (
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowDirectory(true)}><Users size={14} /> People and notifications</Button>
            {!limited && <Button variant="secondary" size="sm" onClick={() => setShowYear(true)}>Add a year</Button>}
            <Button variant="secondary" size="sm" onClick={() => setShowCollege(true)}>Share and departments</Button>
          </div>
        )}
        {isTimetable && <ExportButtons scheduleId={eventId} accessCode={accessCode || schedule.accessCode} name={schedule.name} />}
        {showCollege && <CollegePanel scheduleId={eventId} onClose={() => setShowCollege(false)} onChanged={() => setRefreshTick((t) => t + 1)} />}
        {showDirectory && <PeopleDirectory scheduleId={eventId} isOwner={viewerRole === 'owner'} onClose={() => setShowDirectory(false)} />}
        {showYear && <AddYearPanel scheduleId={eventId} entries={referenceEntries} isOwner={viewerRole === 'owner'}
          onClose={() => setShowYear(false)} onChanged={() => setRefreshTick((t) => t + 1)} />}
        {isTimetable && <TimetableSearch scheduleId={eventId} entries={referenceEntries} accessCode={accessCode} refreshKey={refreshTick} />}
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
