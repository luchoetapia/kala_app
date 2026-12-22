import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { organization } from 'better-auth/plugins';

import { db } from '../db/client.js';
import * as authSchema from '../db/schema/auth.js';
import { env } from '../env.js';

export const auth = betterAuth({
    baseURL: env.API_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.WEB_APP_ORIGIN],
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
    user: { modelName: 'users' },
    session: { modelName: 'sessions' },
    account: { modelName: 'accounts' },
    verification: { modelName: 'verifications' },
    emailAndPassword: { enabled: true, requireEmailVerification: true },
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
