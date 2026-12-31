import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware, getOAuthState } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { organization } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { businessFieldsSchema, DEFAULT_TIMEZONE } from '../business/businessSchema.js';
import { getMemberships } from '../business/context.js';
import { generateSlug } from '../business/generateSlug.js';
import { db } from '../db/client.js';
import { subscriptions } from '../db/schema/access.js';
import * as authSchema from '../db/schema/auth.js';
import { withBusiness } from '../db/withBusiness.js';
import { sendEmail } from '../email/sendEmail.js';
import { sendInvitationEmail } from '../email/sendInvitationEmail.js';
import { env } from '../env.js';
import { createInitialCategories } from '../expenses/initialCategories.js';
import { linkInvitedUser } from '../professionals/professionalRepository.js';
import { acceptTerms } from '../terms/termsService.js';

const ac = createAccessControl({
    organization: ['update'],
    member: ['create', 'update', 'delete'],
    invitation: ['create', 'cancel'],
});
const roles = {
    owner: ac.newRole({
        organization: ['update'],
        member: ['create', 'update', 'delete'],
        invitation: ['create', 'cancel'],
    }),
    professional: ac.newRole({}),
};

const TRIAL_MS = 14 * 24 * 60 * 60 * 1000;

async function validateBusiness({ organization }: { organization: Record<string, unknown> }) {
    const { error } = businessFieldsSchema.safeParse(organization);
    if (error) throw new APIError('BAD_REQUEST', { code: 'INVALID_BUSINESS', message: z.prettifyError(error) });
}

export const auth = betterAuth({
    baseURL: env.API_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.WEB_APP_ORIGIN],
    advanced: {
        // Better Auth lo apaga solo en las pruebas; explícito, se prueba igual que en producción.
        disableOriginCheck: false,
        // Sin la IP real, todas las personas compartirían el mismo límite de intentos.
        ...(env.CLIENT_IP_HEADER && { ipAddress: { ipAddressHeaders: [env.CLIENT_IP_HEADER] } }),
    },
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
    user: { modelName: 'users' },
    session: { modelName: 'sessions' },
    account: { modelName: 'accounts' },
    verification: { modelName: 'verifications' },
    emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: ({ user, url }) =>
            sendEmail({
                to: user.email,
                subject: 'Cambiá tu contraseña de Kala',
                text: `Para elegir una contraseña nueva, entrá a:\n${url}\n\nSi no lo pediste, ignorá este mensaje.`,
            }),
        // La respuesta no revela que el email ya existe; se le avisa solo a su dueña.
        onExistingUserSignUp: ({ user }) =>
            sendEmail({
                to: user.email,
                subject: 'Ya tenés una cuenta en Kala',
                text: 'Alguien intentó registrarse con este email. Si fuiste vos, iniciá sesión o recuperá tu contraseña.',
            }),
    },
    emailVerification: {
        sendOnSignIn: true,
        autoSignInAfterVerification: true,
        sendVerificationEmail: ({ user, url }) =>
            sendEmail({
                to: user.email,
                subject: 'Verificá tu email en Kala',
                text: `Para activar tu cuenta, entrá a:\n${url}\n\nSi no creaste una cuenta en Kala, no abras el enlace.`,
            }),
    },
    socialProviders: {
        ...(env.GOOGLE_CLIENT_ID && {
            google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
        }),
        // Meta no confirma que el email esté verificado, así que lo verificamos nosotros.
        ...(env.FACEBOOK_CLIENT_ID && {
            facebook: {
                clientId: env.FACEBOOK_CLIENT_ID,
                clientSecret: env.FACEBOOK_CLIENT_SECRET,
                requireEmailVerification: true,
            },
        }),
    },
    databaseHooks: {
        user: {
            create: {
                // La casilla del registro llega en el cuerpo o, con Google y Facebook, en el estado de OAuth.
                after: async ({ id }, ctx) => {
                    try {
                        await acceptTerms(id, ctx?.body?.termsVersion ?? (await getOAuthState())?.termsVersion);
                    } catch (error) {
                        // La cuenta ya existe: se le vuelve a pedir al ingresar.
                        console.error('No se guardó la aceptación de los términos:', error);
                    }
                },
            },
        },
    },
    hooks: {
        // Al crear un negocio no se le pide el subdominio, pero la base lo necesita.
        before: createAuthMiddleware(async ({ path, body }) => {
            if (path !== '/organization/create' || typeof body?.name !== 'string') return;
            return {
                context: {
                    body: {
                        slug: body.slug ?? (await generateSlug(body.name)),
                        timezone: body.timezone ?? DEFAULT_TIMEZONE,
                    },
                },
            };
        }),
    },
    plugins: [
        organization({
            allowUserToCreateOrganization: () => env.OPEN_SIGNUP,
            // Un negocio propio por cuenta, para que no se encadenen pruebas gratis.
            organizationLimit: async ({ id }) => (await getMemberships(id)).some((b) => b.role === 'owner'),
            // Borrar un negocio arrastra todos sus datos: no se ofrece por la API.
            disableOrganizationDeletion: true,
            requireEmailVerificationOnInvitation: true,
            ac,
            roles,
            organizationHooks: {
                beforeCreateOrganization: validateBusiness,
                beforeUpdateOrganization: validateBusiness,
                // Antes y no después: si falla, la invitación sigue pendiente y se puede volver a aceptar.
                beforeAcceptInvitation: ({ invitation, user }) =>
                    withBusiness(invitation.organizationId, (tx) => linkInvitedUser(tx, invitation.id, user.id)),
                afterCreateOrganization: async ({ organization: { id } }) => {
                    const fullAccessUntil = new Date(Date.now() + TRIAL_MS);
                    try {
                        await withBusiness(id, async (tx) => {
                            await tx.insert(subscriptions).values({ businessId: id, planKey: 'esencial', fullAccessUntil });
                            await createInitialCategories(tx, id);
                        });
                    } catch (error) {
                        // Sin suscripción quedaría inservible, y por el límite no podría crear otro.
                        await db.delete(authSchema.businesses).where(eq(authSchema.businesses.id, id));
                        throw error;
                    }
                },
            },
            sendInvitationEmail: ({ id, email, organization, inviter }) =>
                sendInvitationEmail({ id, email, businessName: organization.name, inviterName: inviter.user.name }),
            schema: {
                organization: {
                    modelName: 'businesses',
                    additionalFields: {
                        industries: { type: 'string[]', required: true, defaultValue: [] },
                        primaryColor: { type: 'string', required: false },
                        secondaryColor: { type: 'string', required: false },
                        // La define la API al subirlo, nunca quien edita el negocio.
                        logoSmall: { type: 'string', required: false, input: false },
                        timezone: {
                            type: 'string',
                            required: true,
                            defaultValue: DEFAULT_TIMEZONE,
                        },
                    },
                },
                member: { modelName: 'memberships', fields: { organizationId: 'businessId' } },
                invitation: { modelName: 'invitations', fields: { organizationId: 'businessId' } },
                session: { fields: { activeOrganizationId: 'activeBusinessId' } },
            },
        }),
    ],
});
