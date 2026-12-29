import {
    createProfessionalSchema,
    professionalsQuerySchema,
    updateProfessionalSchema,
    type CreateProfessional,
    type ProfessionalAccess,
    type TimeOffValues,
    type UpdateProfessional,
} from '@kala_app/shared';
import { z } from 'zod';

import { assertFeature, assertOwner, assertWithinLimit, assertWritable } from '../access/assert.js';
import type { Ctx } from '../business/context.js';
import { ConflictError } from '../ConflictError.js';
import { type Tx, withBusiness } from '../db/withBusiness.js';
import { sendInvitationEmail } from '../email/sendInvitationEmail.js';
import { replaceImage } from '../storage/replaceImage.js';
import {
    cancelInvitations,
    createInvitation,
    findMemberId,
    findPendingInvitations,
    isMember,
} from './invitationRepository.js';
import { Professional } from './models/Professional.js';
import { ProfessionalSchedule } from './models/ProfessionalSchedule.js';
import { TimeOff } from './models/TimeOff.js';
import {
    countActive,
    deleteTimeOff,
    findForUpdate,
    findProfile,
    isUserLinked,
    listProfessionals,
    lockTeam,
    professionalExists,
    replaceSchedule,
    saveProfessional,
    saveTimeOff,
} from './professionalRepository.js';

// Todo es solo para la dueña, también las consultas: incluyen teléfonos y comisiones del equipo.

const viewer = (ctx: Ctx) => ({ userId: ctx.userId, now: new Date() });

export async function getProfessionals(ctx: Ctx, query: z.input<typeof professionalsQuerySchema>) {
    assertOwner(ctx);
    const filters = professionalsQuerySchema.parse(query);
    return withBusiness(ctx.businessId, (tx) => listProfessionals(tx, filters, viewer(ctx)));
}

/** Los lugares del plan y si quien consulta ya es profesional. */
export async function getTeamSummary(ctx: Ctx) {
    assertOwner(ctx);
    return withBusiness(ctx.businessId, async (tx) => ({
        active: await countActive(tx),
        limit: ctx.access.limits.professionals,
        includesMe: await isUserLinked(tx, ctx.userId),
    }));
}

/** null si el negocio no tiene esa profesional. */
export async function getProfessional(ctx: Ctx, id: string) {
    assertOwner(ctx);
    const professionalId = z.uuid().parse(id);
    return withBusiness(ctx.businessId, (tx) => findProfile(tx, professionalId, viewer(ctx)));
}

export async function createProfessional(ctx: Ctx, input: CreateProfessional) {
    assertOwner(ctx);
    assertWritable(ctx);
    const { schedule, access, ...values } = createProfessionalSchema.parse(input);
    if (values.commissionPct !== null) assertFeature(ctx, 'commissions');
    const professional = Professional.create({ ...values, isActive: true });

    const { profile, invitation } = await withBusiness(ctx.businessId, async (tx) => {
        await lockTeam(tx, ctx.businessId);
        assertWithinLimit(ctx, 'professionals', await countActive(tx));
        const { linked, invitation } = await giveAccess(tx, ctx, professional, access);
        await saveProfessional(tx, ctx.businessId, linked);
        await replaceSchedule(tx, ctx.businessId, ProfessionalSchedule.create(professional.id, schedule));
        return { profile: (await findProfile(tx, professional.id, viewer(ctx)))!, invitation };
    });
    if (invitation) await notify(invitation);
    return profile;
}

/** null si el negocio no tiene esa profesional. */
export async function updateProfessional(ctx: Ctx, id: string, input: UpdateProfessional) {
    assertOwner(ctx);
    assertWritable(ctx);
    const professionalId = z.uuid().parse(id);
    const { schedule, access, ...changes } = updateProfessionalSchema.parse(input);

    const result = await withBusiness(ctx.businessId, async (tx) => {
        await lockTeam(tx, ctx.businessId);
        const current = await findForUpdate(tx, professionalId);
        if (!current) return null;
        const edited = current.edit(changes);
        // Quien bajó de plan puede seguir editando una ficha que ya tenía comisión.
        if (edited.commissionPct !== null && edited.commissionPct !== current.commissionPct) assertFeature(ctx, 'commissions');
        if (edited.isActive && !current.isActive) assertWithinLimit(ctx, 'professionals', await countActive(tx));

        const { linked, invitation } = await giveAccess(tx, ctx, edited, access);
        await saveProfessional(tx, ctx.businessId, linked);
        if (schedule) await replaceSchedule(tx, ctx.businessId, ProfessionalSchedule.create(professionalId, schedule));
        return { profile: (await findProfile(tx, professionalId, viewer(ctx)))!, invitation };
    });
    if (result?.invitation) await notify(result.invitation);
    return result?.profile ?? null;
}

/** `body` es el archivo; null quita la foto. Devuelve null si el negocio no tiene esa profesional. */
export async function setPhoto(ctx: Ctx, id: string, body: unknown) {
    assertOwner(ctx);
    assertWritable(ctx);
    const professionalId = z.uuid().parse(id);
    return replaceImage(`${ctx.businessId}/professionals`, body, (path) =>
        withBusiness(ctx.businessId, async (tx) => {
            const current = await findForUpdate(tx, professionalId);
            if (!current) return null;
            await saveProfessional(tx, ctx.businessId, current.withPhoto(path));
            return { previous: current.photoPath, result: (await findProfile(tx, professionalId, viewer(ctx)))! };
        }),
    );
}

/** null si el negocio no tiene esa profesional. */
export async function addTimeOff(ctx: Ctx, id: string, values: Omit<TimeOffValues, 'professionalId'>) {
    assertOwner(ctx);
    assertWritable(ctx);
    const absence = TimeOff.create({ ...values, professionalId: z.uuid().parse(id) });
    return withBusiness(ctx.businessId, async (tx) => {
        if (!(await professionalExists(tx, absence.professionalId!))) return null;
        await saveTimeOff(tx, ctx.businessId, absence);
        return absence;
    });
}

/** false si esa profesional no tiene esa ausencia. */
export async function removeTimeOff(ctx: Ctx, id: string, timeOffId: string) {
    assertOwner(ctx);
    assertWritable(ctx);
    const professionalId = z.uuid().parse(id);
    const absenceId = z.uuid().parse(timeOffId);
    return withBusiness(ctx.businessId, (tx) => deleteTimeOff(tx, professionalId, absenceId));
}

/** Si falla el envío, lo guardado queda: responder con error haría que lo carguen dos veces. Se reenvía invitando de nuevo. */
async function notify(invitation: Parameters<typeof sendInvitationEmail>[0]) {
    try {
        await sendInvitationEmail(invitation);
    } catch (error) {
        console.error(`No se mandó la invitación ${invitation.id}:`, error);
    }
}

/** Le asigna el usuario si ya es del equipo; si no, deja lista la invitación. El email se manda después de guardar. */
async function giveAccess(tx: Tx, ctx: Ctx, professional: Professional, access: ProfessionalAccess | undefined) {
    if (!access) return { linked: professional };
    if (professional.userId && (await isMember(tx, ctx.businessId, professional.userId))) {
        throw new ConflictError('already_has_user');
    }

    const userId = access.type === 'me' ? ctx.userId : await findMemberId(tx, ctx.businessId, access.email);
    if (userId && userId !== professional.userId && (await isUserLinked(tx, userId))) throw new ConflictError('user_taken');

    const pending = access.type === 'email' ? await findPendingInvitations(tx, ctx.businessId, access.email) : [];
    if (pending.some((i) => i.professionalId && i.professionalId !== professional.id)) throw new ConflictError('already_invited');
    // Invitar de nuevo reemplaza la anterior: sirve para reenviarla o corregir el email.
    const replaced = [...pending.map((i) => i.id), ...(professional.invitationId ? [professional.invitationId] : [])];
    if (replaced.length) await cancelInvitations(tx, ctx.businessId, replaced);

    if (access.type === 'me' || userId) return { linked: professional.withUser(userId!) };
    const invitation = await createInvitation(tx, ctx.businessId, ctx.userId, access.email);
    return { linked: professional.withInvitation(invitation.id), invitation };
}
