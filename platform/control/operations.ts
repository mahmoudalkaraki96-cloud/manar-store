const dayPattern = /^\d{4}-\d{2}-\d{2}$/;

export function licenseDates(starts: unknown, expires: unknown) {
  if (typeof starts !== 'string' || typeof expires !== 'string' ||
      ![starts, expires].every(value => dayPattern.test(value) &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value) || starts > expires) return null;
  return {starts, expires};
}
