import { env } from '../env.js';
import { sendEmail } from './sendEmail.js';

type Invitation = { id: string; email: string; businessName: string; inviterName: string };

export const sendInvitationEmail = ({ id, email, businessName, inviterName }: Invitation) =>
    sendEmail({
        to: email,
        subject: `${inviterName} te invitó a ${businessName} en Kala`,
        text: `Para sumarte al equipo, entrá con este email a:\n${env.WEB_APP_ORIGIN}/invitacion/${id}`,
    });
