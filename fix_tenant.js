const { Client } = require('pg');

const client = new Client({
  connectionString: 'postgresql://postgres:azizov.2009@localhost:5432/avorx_crm?schema=public'
});

async function fixTenantLogic() {
  console.log("Fixing database state for Tenant-Owner logic...");

  try {
    await client.connect();

    // 1. Get SuperAdmin and Manager
    const superadminRes = await client.query("SELECT id, name FROM \"User\" WHERE role = 'SUPERADMIN' LIMIT 1");
    const managerRes = await client.query("SELECT id, name FROM \"User\" WHERE role = 'MANAGER' LIMIT 1");
    
    if (superadminRes.rows.length === 0 || managerRes.rows.length === 0) {
      console.log("Missing superadmin or manager in database.");
      return;
    }

    const superadmin = superadminRes.rows[0];
    const manager = managerRes.rows[0];

    // 2. Find the main store
    const storeRes = await client.query("SELECT id, name, \"managerId\" FROM \"Store\" LIMIT 1");
    if (storeRes.rows.length === 0) {
      console.log("No store found.");
      return;
    }
    const store = storeRes.rows[0];
    console.log(`Current Store: ${store.name}, Managed by: ${store.managerId}`);

    // 3. Make Manager the owner of this Store
    await client.query("UPDATE \"Store\" SET \"managerId\" = $1 WHERE id = $2", [manager.id, store.id]);
    console.log(`✅ Made ${manager.name} the owner of Store: ${store.name}`);

    // 4. Detach SuperAdmin from the store
    await client.query("UPDATE \"User\" SET \"storeId\" = NULL WHERE id = $1", [superadmin.id]);
    console.log(`✅ Detached SuperAdmin ${superadmin.name} from the store.`);

    // 5. Ensure Manager and Sellers are attached to the Store
    await client.query("UPDATE \"User\" SET \"storeId\" = $1 WHERE role IN ('MANAGER', 'SELLER')", [store.id]);
    console.log(`✅ Attached Managers and Sellers to Store: ${store.id}`);

    console.log("Database state successfully migrated to Tenant-Owner architecture.");
  } catch (err) {
    console.error("Error migrating:", err);
  } finally {
    await client.end();
  }
}

fixTenantLogic();
