/**
 * Fix script: Reset incorrectly assigned SUPER_ADMIN roles to EMPLOYEE.
 *
 * SAFE: Only affects users whose email is NOT the system superadmin
 * (superadmin@gmail.com) but who currently have the SUPER_ADMIN role.
 *
 * Usage:  npx ts-node prisma/fix-wrong-superadmins.ts
 */
import { PrismaClient } from '@prisma/client';

const SYSTEM_SUPERADMIN_EMAIL = 'superadmin@gmail.com';

const prisma = new PrismaClient();

async function main() {
    // 1. Find the SUPER_ADMIN and EMPLOYEE role IDs
    const superAdminRole = await prisma.role.findUnique({ where: { key: 'SUPER_ADMIN' } });
    const employeeRole = await prisma.role.findUnique({ where: { key: 'EMPLOYEE' } });

    if (!superAdminRole || !employeeRole) {
        console.error('❌ Could not find SUPER_ADMIN or EMPLOYEE role in database.');
        process.exit(1);
    }

    // 2. Find all users with SUPER_ADMIN role who are NOT the real superadmin
    const wrongSuperAdmins = await prisma.user.findMany({
        where: {
            roleId: superAdminRole.id,
            email: { not: SYSTEM_SUPERADMIN_EMAIL },
        },
        select: { id: true, name: true, email: true },
    });

    if (wrongSuperAdmins.length === 0) {
        console.log('✅ No incorrectly assigned SUPER_ADMIN users found. Nothing to fix.');
        return;
    }

    console.log(`Found ${wrongSuperAdmins.length} user(s) incorrectly assigned SUPER_ADMIN:`);
    wrongSuperAdmins.forEach((u) => console.log(`  - [${u.id}] ${u.name} <${u.email}>`));

    // 3. Update them to EMPLOYEE
    const result = await prisma.user.updateMany({
        where: {
            roleId: superAdminRole.id,
            email: { not: SYSTEM_SUPERADMIN_EMAIL },
        },
        data: { roleId: employeeRole.id },
    });

    console.log(`✅ Updated ${result.count} user(s) from SUPER_ADMIN → EMPLOYEE.`);
}

main()
    .catch((e) => {
        console.error('❌ Script failed:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
