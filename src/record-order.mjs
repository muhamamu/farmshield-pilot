function createdAtMicroseconds(value) {
  const timestamp = String(value || '');
  const match = timestamp.match(/^(.+?)(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/);
  if (match) {
    const milliseconds = Date.parse(`${match[1]}${match[3]}`);
    if (!Number.isFinite(milliseconds)) return Number.NEGATIVE_INFINITY;
    const fraction = Number(`${match[2] || ''}000000`.slice(0, 6));
    return milliseconds * 1000 + fraction;
  }
  const milliseconds = Date.parse(timestamp);
  return Number.isFinite(milliseconds) ? milliseconds * 1000 : Number.NEGATIVE_INFINITY;
}

export function compareNewestFirst(left, right) {
  const leftTime = createdAtMicroseconds(left?.created_at);
  const rightTime = createdAtMicroseconds(right?.created_at);
  if (leftTime !== rightTime) return leftTime > rightTime ? -1 : 1;
  const leftId = String(left?.id || '');
  const rightId = String(right?.id || '');
  return leftId === rightId ? 0 : leftId > rightId ? -1 : 1;
}
