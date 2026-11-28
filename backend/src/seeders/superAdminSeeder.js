'use strict';

const bcrypt = require('bcrypt');
const { env } = require('../config/environment');
const { sequelize, User, Role, UserPlatformRole } = require('../models');
const { passwordProblems } = require('../utils/passwordValidator');
const { isEmail, isMobile, normalizeEmail, normalizeMobile } = require('../utils/identifiers');
const { SYSTEM_ROLE } = require('../utils/constants');
const { runCatalogSeeders } = require('./runSeeders');

/**
 * Controlled setup of the first Super Admin.
 * Credentials come from the SUPER_ADMIN_* environment variables - nothing is hardcoded.
 * Super admins can never be created through public signup.
 */
async function seedSuperAdmin({ email, password, name, mobile } = {}) {
  const adminEmail = normalizeEmail(email || env.superAdmin.email);
  const adminPassword = password || env.superAdmin.password;
  const adminName = name || env.superAdmin.name;
  const adminMobile = normalizeMobile(mobile || env.superAdmin.mobile);

  if (!adminName || !adminName.trim()) throw new Error('SUPER_ADMIN_NAME is required');
  if (!isEmail(adminEmail)) throw new Error('SUPER_ADMIN_EMAIL is missing or invalid');
  if (!isMobile(adminMobile)) throw new Error('SUPER_ADMIN_MOBILE is missing or invalid');
  if (!adminPassword) throw new Error('SUPER_ADMIN_PASSWORD is required');
  const problems = passwordProblems(adminPassword);
  if (problems.length) throw new Error(`SUPER_ADMIN_PASSWORD is too weak: ${problems.join('; ')}`);

  // Ensure platform role and its permission catalog exists even when this is the first seed command.
  await runCatalogSeeders();
  return sequelize.transaction(async (transaction) => {
    const role = await Role.findOne({ where: { clinicId: null, slug: SYSTEM_ROLE.SUPER_ADMIN }, transaction });
    if (!role) throw new Error('super_admin role could not be created');

    const [byEmail, byMobile] = await Promise.all([
      User.findOne({ where: { email: adminEmail }, transaction }),
      User.findOne({ where: { mobile: adminMobile }, transaction }),
    ]);
    if (byEmail && byMobile && byEmail.id !== byMobile.id) {
      throw new Error('SUPER_ADMIN_EMAIL and SUPER_ADMIN_MOBILE belong to different users');
    }
    let user = byEmail || byMobile;
    let created = false;
    if (!user) {
      user = await User.create({
        name: adminName.trim(),
        email: adminEmail,
        mobile: adminMobile,
        passwordHash: await bcrypt.hash(adminPassword, env.bcryptRounds),
        status: 'active',
        emailVerifiedAt: new Date(),
        mobileVerifiedAt: new Date(),
      }, { transaction });
      created = true;
    } else {
      const emailOwner = await User.findOne({ where: { email: adminEmail }, transaction });
      const mobileOwner = await User.findOne({ where: { mobile: adminMobile }, transaction });
      if ((emailOwner && emailOwner.id !== user.id) || (mobileOwner && mobileOwner.id !== user.id)) {
        throw new Error('Super Admin email or mobile is already assigned to another user');
      }
      if (user.email !== adminEmail || user.mobile !== adminMobile) {
        await user.update({ email: adminEmail, mobile: adminMobile }, { transaction });
      }
    }
    await UserPlatformRole.findOrCreate({
      where: { userId: user.id, roleId: role.id },
      defaults: { userId: user.id, roleId: role.id },
      transaction,
    });
    return { userId: user.id, email: adminEmail, created };
  });
}

module.exports = { seedSuperAdmin };

if (require.main === module) {
  seedSuperAdmin()
    .then((r) => {
      // eslint-disable-next-line no-console
      console.log(r.created ? `Super admin created: ${r.email}` : `Super admin already exists: ${r.email} (password unchanged)`);
      return sequelize.close();
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error(`Super admin seeding failed: ${err.message}`);
      process.exit(1);
    });
}
