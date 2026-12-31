import type { AgendaConflict } from '@kala_app/shared';

type ConflictCode =
    | 'already_has_user'
    | 'user_taken'
    | 'already_invited'
    | 'field_in_use'
    | 'needs_confirmation'
    | 'client_unavailable'
    | 'service_unavailable'
    | 'professional_unavailable'
    | 'appointment_closed'
    | 'invalid_status_change'
    | 'client_has_history'
    | 'too_many_photos'
    | 'expense_closed'
    | 'category_protected'
    | 'category_unavailable'
    | 'product_in_use'
    | 'movement_closed'
    | 'product_unavailable'
    | 'purchase_closed'
    | 'expense_from_purchase';

/** El pedido es válido, pero choca con lo que ya hay guardado. */
export class ConflictError extends Error {
    constructor(
        readonly code: ConflictCode,
        readonly details: { conflicts?: AgendaConflict[] } = {},
    ) {
        super(code);
    }
}
