/** El día y la hora que marca el reloj del negocio en ese instante. En `weekday`, 1 es lunes y 7 es domingo. */
export function localMoment(at: Date, timeZone: string): { date: string; weekday: number; time: string } {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        })
            .formatToParts(at)
            .map(({ type, value }) => [type, value]),
    );
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    return { date, weekday: new Date(`${date}T00:00:00Z`).getUTCDay() || 7, time: `${parts.hour}:${parts.minute}` };
}
