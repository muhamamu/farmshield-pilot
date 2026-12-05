const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export const SEASON_STEPS = [
  ['planting', 'Planting'],
  ['emergence', 'Emergence check'],
  ['weeding', 'Weeding'],
  ['crop-check', 'Crop and pest check'],
  ['flowering', 'Flowering check'],
  ['harvest', 'Harvest'],
];

function validCalendarDate(value) {
  return typeof value === 'string' && datePattern.test(value) &&
    Number.isFinite(Date.parse(value + 'T12:00:00Z')) &&
    new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value;
}

export function saveSeasonStep(calendar = [], draft) {
  if (!Array.isArray(calendar)) throw Error('Season calendar must be a list.');
  if (!SEASON_STEPS.some(([key]) => key === draft?.kind)) throw Error('Choose a season activity.');
  if (!validCalendarDate(draft?.date)) throw Error('Choose a valid target date.');
  const next = calendar.filter(item => item.kind !== draft.kind);
  return [...next, { kind: draft.kind, date: draft.date, completed: Boolean(draft.completed) }]
    .sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}

export function toggleSeasonStep(calendar = [], kind, completed) {
  return calendar.map(item => item.kind === kind ? { ...item, completed: Boolean(completed) } : item);
}

export function seasonStepStatus(step, today) {
  if (step.completed) return 'Complete';
  if (step.date < today) return 'Past due';
  if (step.date === today) return 'Today';
  return 'Upcoming';
}
