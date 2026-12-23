import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { organization } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import { z } from 'zod';

import { slugSchema, timezoneSchema } from '../business/businessSchema.js';
import { db } from '../db/client.js';
import { subscriptions } from '../db/schema/access.js';
import * as authSchema from '../db/schema/auth.js';
import { withBusiness } from '../db/withBusiness.js';
import { sendEmail } from '../email/sendEmail.js';
import { env } from '../env.js';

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

const businessFields = z.object({ slug: slugSchema.optional(), timezone: timezoneSchema.optional() });

async function validateBusiness({ organization }: { organization: Record<string, unknown> }) {
    const { error } = businessFields.safeParse(organization);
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
    plugins: [
        organization({
            allowUserToCreateOrganization: () => env.OPEN_SIGNUP,
            // Borrar un negocio arrastra todos sus datos: no se ofrece por la API.
            disableOrganizationDeletion: true,
            requireEmailVerificationOnInvitation: true,
            ac,
            roles,
            organizationHooks: {
                beforeCreateOrganization: validateBusiness,
                beforeUpdateOrganization: validateBusiness,
                // Nace en solo lectura hasta que se defina la prueba gratis.
                afterCreateOrganization: async ({ organization: { id } }) => {
                    await withBusiness(id, (tx) =>
                        tx.insert(subscriptions).values({ businessId: id, planKey: 'esencial', fullAccessUntil: new Date() }),
                    );
                },
            },
            sendInvitationEmail: ({ id, email, organization, inviter }) =>
                sendEmail({
                    to: email,
                    subject: `${inviter.user.name} te invitó a ${organization.name} en Kala`,
                    text: `Para sumarte al equipo, entrá con este email a:\n${env.WEB_APP_ORIGIN}/invitacion/${id}`,
                }),
            schema: {
                organization: {
                    modelName: 'businesses',
                    additionalFields: {
                        industry: { type: 'string', required: false },
                        timezone: {
                            type: 'string',
                            required: true,
                            defaultValue: 'America/Argentina/Buenos_Aires',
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
