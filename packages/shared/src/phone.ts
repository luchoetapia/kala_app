// En Argentina, 11 es el único código de área de dos dígitos. Estos son los de tres; los demás tienen cuatro.
const THREE_DIGIT_AREAS =
    /^(22[013]|23[067]|249|26[01346]|280|29[14789]|336|34[1235]|35[138]|36[24]|37[069]|38[013578]|348)/;

const areaLength = (local: string) => (local.startsWith('11') ? 2 : THREE_DIGIT_AREAS.test(local) ? 3 : 4);

/** Lo deja como lo usa WhatsApp, +5491155550101. Entiende 0, 15 y +54; de otro país tiene que empezar con +. null si no es un teléfono. */
export function normalizePhone(text: string): string | null {
    if (/[^\d\s()+.-]/.test(text)) return null;
    const digits = text.replace(/\D/g, '');
    if (text.trim().startsWith('+') && !digits.startsWith('54')) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : null;

    let local = digits.replace(/^(00)?54/, '').replace(/^9/, '').replace(/^0/, '');
    const area = areaLength(local);
    if (local.length === 12 && local.slice(area, area + 2) === '15') local = local.slice(0, area) + local.slice(area + 2);
    return /^[123]\d{9}$/.test(local) ? `+549${local}` : null;
}

/** 11 5555-0101. El de otro país se ve entero. */
export function formatPhone(phone: string): string {
    const local = /^\+549(\d{10})$/.exec(phone)?.[1];
    if (!local) return phone;
    const area = areaLength(local);
    return `${local.slice(0, area)} ${local.slice(area, -4)}-${local.slice(-4)}`;
}
