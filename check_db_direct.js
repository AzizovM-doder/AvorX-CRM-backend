const { Client } = require('pg');

async function main() {
  const client = new Client({
    connectionString: "postgresql://postgres:azizov.2009@localhost:5432/avorx_crm?schema=public"
  });

  try {
    await client.connect();
    console.log('--- DB USER LIST ---');
    const res = await client.query('SELECT name, role FROM "User"');
    res.rows.forEach(row => {
      console.log(`${row.name}: ${row.role}`);
    });
    console.log('--- END DB USER LIST ---');
  } catch (err) {
    console.error('DB ERROR:', err.message);
  } finally {
    await client.end();
  }
}

main();
