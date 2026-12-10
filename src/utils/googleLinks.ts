export function buildGoogleMapsAreaUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${lat.toFixed(4)},${lng.toFixed(4)}`
  )}`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat.toFixed(4)},${lng.toFixed(4)}`
  )}`;
}

export function buildGoogleCalendarReminderUrl(params: {
  title: string;
  details: string;
  location?: string;
}): string {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60 * 1000);

  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const search = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.title,
    details: params.details,
    dates: `${fmt(start)}/${fmt(end)}`,
  });

  if (params.location) {
    search.set('location', params.location);
  }

  return `https://calendar.google.com/calendar/render?${search.toString()}`;
}
