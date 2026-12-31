import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';

import { auth } from './auth/auth.js';
import { requireBusiness } from './business/requireBusiness.js';
import { env } from './env.js';
import { handleErrors } from './handleErrors.js';
import { appointmentsRouter } from './routes/appointments.js';
import { businessRouter } from './routes/business.js';
import { clientsRouter } from './routes/clients.js';
import { customFieldsRouter } from './routes/customFields.js';
import { expenseCategoriesRouter } from './routes/expenseCategories.js';
import { expensesRouter } from './routes/expenses.js';
import { getMe } from './routes/me.js';
import { productsRouter } from './routes/products.js';
import { professionalsRouter } from './routes/professionals.js';
import { purchasesRouter } from './routes/purchases.js';
import { recurringExpensesRouter } from './routes/recurringExpenses.js';
import { servicesRouter } from './routes/services.js';
import { suppliersRouter } from './routes/suppliers.js';
import { postTerms } from './routes/terms.js';
import { worksRouter } from './routes/works.js';

export function createApp() {
    const app = express();

    app.use(helmet());
    // Solo el panel usa la sesión; las reservas públicas van sin credenciales.
    app.use(cors({ origin: env.WEB_APP_ORIGIN, credentials: true }));

    // Better Auth lee el cuerpo por su cuenta: va antes de express.json().
    app.all('/api/auth/*splat', toNodeHandler(auth));
    app.use(express.json());

    app.get('/health', (_req, res) => {
        res.json({ ok: true });
    });
    app.get('/me', getMe);
    app.post('/me/terms', postTerms);
    app.use('/appointments', requireBusiness, appointmentsRouter);
    app.use('/business', requireBusiness, businessRouter);
    app.use('/clients', requireBusiness, clientsRouter);
    app.use('/custom-fields', requireBusiness, customFieldsRouter);
    app.use('/expense-categories', requireBusiness, expenseCategoriesRouter);
    app.use('/expenses', requireBusiness, expensesRouter);
    app.use('/products', requireBusiness, productsRouter);
    app.use('/professionals', requireBusiness, professionalsRouter);
    app.use('/purchases', requireBusiness, purchasesRouter);
    app.use('/recurring-expenses', requireBusiness, recurringExpensesRouter);
    app.use('/services', requireBusiness, servicesRouter);
    app.use('/suppliers', requireBusiness, suppliersRouter);
    app.use('/works', requireBusiness, worksRouter);

    app.use(handleErrors);

    return app;
}
