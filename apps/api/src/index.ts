import { createApp } from './app.js';
import { assertRlsActive } from './db/assertRlsActive.js';
import { db } from './db/client.js';
import { env } from './env.js';

await assertRlsActive(db);

createApp().listen(env.PORT, () => console.log(`API en http://localhost:${env.PORT}`));
