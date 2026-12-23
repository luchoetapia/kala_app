import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { organization } from 'better-auth/plugins';

import { db } from '../db/client.js';
import * as authSchema from '../db/schema/auth.js';
import { sendEmail } from '../email/send-email.js';
import { env } from '../env.js';

export const auth = betterAuth({
    baseURL: env.API_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.WEB_APP_ORIGIN],
    // Better Auth lo apaga solo en las pruebas; explícito, se prueba igual que en producción.
    advanced: { disableOriginCheck: false },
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
                text: `Para activar tu cuenta, entrá a:\n${url}`,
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
            allowUserToCreateOrganization: env.OPEN_SIGNUP,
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
