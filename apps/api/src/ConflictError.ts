/** El pedido es válido, pero choca con lo que ya hay guardado. */
export class ConflictError extends Error {
    constructor(readonly code: 'already_has_user' | 'user_taken' | 'already_invited' | 'field_in_use') {
        super(code);
    }
}
