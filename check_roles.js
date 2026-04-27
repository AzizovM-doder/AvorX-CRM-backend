const { Client } = require('pg');
const client = new Client({ connectionString: 'postgresql://postgres:azizov.2009@localhost:5432/avorx_crm?schema=public' });
client.connect()
  .then(() => client.query('SELECT name, role, "storeId" FROM "User"'))
  .then(res => { console.table(res.rows); client.end(); });
