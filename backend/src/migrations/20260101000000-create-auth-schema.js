'use strict';

/**
 * Creates the complete authentication / access-management schema.
 * All schema changes go through migrations - never sequelize.sync({ alter }).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;
    const ts = {
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    };
    const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false };
    const fk = (table, allowNull = false, onDelete = 'RESTRICT') => ({
      type: DataTypes.INTEGER,
      allowNull,
      references: { model: table, key: 'id' },
      onUpdate: 'CASCADE',
      onDelete,
    });
    const opts = { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' };

    await queryInterface.createTable('users', {
      id,
      name: { type: DataTypes.STRING(150), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: true },
      mobile: { type: DataTypes.STRING(20), allowNull: true },
      passwordHash: { type: DataTypes.STRING(255), allowNull: true },
      status: { type: DataTypes.ENUM('active', 'inactive', 'suspended', 'pending'), allowNull: false, defaultValue: 'pending' },
      emailVerifiedAt: { type: DataTypes.DATE, allowNull: true },
      mobileVerifiedAt: { type: DataTypes.DATE, allowNull: true },
      lastLoginAt: { type: DataTypes.DATE, allowNull: true },
      failedLoginAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      lockedUntil: { type: DataTypes.DATE, allowNull: true },
      sessionVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      ...ts,
    }, opts);
    // MySQL unique indexes allow many NULLs, so "unique when supplied" holds.
    await queryInterface.addIndex('users', ['email'], { unique: true, name: 'users_email_unique' });
    await queryInterface.addIndex('users', ['mobile'], { unique: true, name: 'users_mobile_unique' });
    await queryInterface.addIndex('users', ['status'], { name: 'users_status_idx' });

    await queryInterface.createTable('clinics', {
      id,
      name: { type: DataTypes.STRING(190), allowNull: false },
      slug: { type: DataTypes.STRING(120), allowNull: false },
      email: { type: DataTypes.STRING(190), allowNull: true },
      mobile: { type: DataTypes.STRING(20), allowNull: true },
      address: { type: DataTypes.STRING(255), allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      state: { type: DataTypes.STRING(100), allowNull: true },
      country: { type: DataTypes.STRING(100), allowNull: true },
      postalCode: { type: DataTypes.STRING(20), allowNull: true },
      speciality: { type: DataTypes.STRING(150), allowNull: true },
      status: { type: DataTypes.ENUM('pending', 'active', 'suspended', 'rejected'), allowNull: false, defaultValue: 'pending' },
      ...ts,
    }, opts);
    await queryInterface.addIndex('clinics', ['slug'], { unique: true, name: 'clinics_slug_unique' });
    await queryInterface.addIndex('clinics', ['status'], { name: 'clinics_status_idx' });

    await queryInterface.createTable('branches', {
      id,
      clinicId: fk('clinics'),
      name: { type: DataTypes.STRING(150), allowNull: false },
      branchCode: { type: DataTypes.STRING(30), allowNull: false },
      address: { type: DataTypes.STRING(255), allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      state: { type: DataTypes.STRING(100), allowNull: true },
      country: { type: DataTypes.STRING(100), allowNull: true },
      status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      ...ts,
    }, opts);
    await queryInterface.addIndex('branches', ['clinicId', 'branchCode'], { unique: true, name: 'branches_clinic_code_unique' });
    // Target of the composite FK used by user_branches (guarantees branch belongs to clinic)
    await queryInterface.addIndex('branches', ['id', 'clinicId'], { unique: true, name: 'branches_id_clinic_unique' });

    await queryInterface.createTable('roles', {
      id,
      clinicId: fk('clinics', true),
      name: { type: DataTypes.STRING(100), allowNull: false },
      slug: { type: DataTypes.STRING(100), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: true },
      roleType: { type: DataTypes.ENUM('system', 'custom'), allowNull: false, defaultValue: 'custom' },
      scope: { type: DataTypes.ENUM('platform', 'clinic'), allowNull: false, defaultValue: 'clinic' },
      isSystem: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      ...ts,
    }, opts);
    await queryInterface.addIndex('roles', ['clinicId', 'slug'], { unique: true, name: 'roles_clinic_slug_unique' });
    await queryInterface.addIndex('roles', ['slug'], { name: 'roles_slug_idx' });

    await queryInterface.createTable('permissions', {
      id,
      name: { type: DataTypes.STRING(120), allowNull: false },
      slug: { type: DataTypes.STRING(120), allowNull: false },
      module: { type: DataTypes.STRING(60), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: true },
      ...ts,
    }, opts);
    await queryInterface.addIndex('permissions', ['slug'], { unique: true, name: 'permissions_slug_unique' });
    await queryInterface.addIndex('permissions', ['module'], { name: 'permissions_module_idx' });

    await queryInterface.createTable('clinic_memberships', {
      id,
      userId: fk('users'),
      clinicId: fk('clinics'),
      roleId: fk('roles'),
      status: { type: DataTypes.ENUM('pending', 'active', 'suspended', 'removed'), allowNull: false, defaultValue: 'pending' },
      employmentType: { type: DataTypes.STRING(40), allowNull: true },
      joinedAt: { type: DataTypes.DATE, allowNull: true },
      ...ts,
    }, opts);
    // One membership row per user+clinic => no duplicate (active) memberships. Role changes update the row.
    await queryInterface.addIndex('clinic_memberships', ['userId', 'clinicId'], { unique: true, name: 'memberships_user_clinic_unique' });
    await queryInterface.addIndex('clinic_memberships', ['clinicId', 'status'], { name: 'memberships_clinic_status_idx' });
    await queryInterface.addIndex('clinic_memberships', ['roleId'], { name: 'memberships_role_idx' });

    await queryInterface.createTable('role_permissions', {
      id,
      roleId: fk('roles', false, 'CASCADE'),
      permissionId: fk('permissions', false, 'CASCADE'),
      ...ts,
    }, opts);
    await queryInterface.addIndex('role_permissions', ['roleId', 'permissionId'], { unique: true, name: 'role_permissions_unique' });
    await queryInterface.addIndex('role_permissions', ['permissionId'], { name: 'role_permissions_permission_idx' });

    await queryInterface.createTable('user_branches', {
      id,
      userId: { type: DataTypes.INTEGER, allowNull: false },
      clinicId: { type: DataTypes.INTEGER, allowNull: false },
      branchId: { type: DataTypes.INTEGER, allowNull: false },
      ...ts,
    }, opts);
    await queryInterface.addIndex('user_branches', ['userId', 'branchId'], { unique: true, name: 'user_branches_unique' });
    await queryInterface.addIndex('user_branches', ['clinicId'], { name: 'user_branches_clinic_idx' });
    // branchId must belong to clinicId
    await queryInterface.addConstraint('user_branches', {
      type: 'foreign key',
      name: 'user_branches_branch_clinic_fk',
      fields: ['branchId', 'clinicId'],
      references: { table: 'branches', fields: ['id', 'clinicId'] },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });
    // user must be a member of that clinic
    await queryInterface.addConstraint('user_branches', {
      type: 'foreign key',
      name: 'user_branches_membership_fk',
      fields: ['userId', 'clinicId'],
      references: { table: 'clinic_memberships', fields: ['userId', 'clinicId'] },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE',
    });

    await queryInterface.createTable('invitations', {
      id,
      clinicId: fk('clinics'),
      invitedBy: fk('users'),
      userId: fk('users'),
      email: { type: DataTypes.STRING(190), allowNull: true },
      mobile: { type: DataTypes.STRING(20), allowNull: true },
      roleId: fk('roles'),
      tokenHash: { type: DataTypes.STRING(64), allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      acceptedAt: { type: DataTypes.DATE, allowNull: true },
      status: { type: DataTypes.ENUM('pending', 'accepted', 'expired', 'revoked'), allowNull: false, defaultValue: 'pending' },
      ...ts,
    }, opts);
    await queryInterface.addIndex('invitations', ['tokenHash'], { unique: true, name: 'invitations_token_unique' });
    await queryInterface.addIndex('invitations', ['clinicId', 'status'], { name: 'invitations_clinic_status_idx' });
    await queryInterface.addIndex('invitations', ['userId'], { name: 'invitations_user_idx' });

    await queryInterface.createTable('otp_verifications', {
      id,
      userId: fk('users', true, 'CASCADE'),
      identifier: { type: DataTypes.STRING(190), allowNull: false },
      purpose: { type: DataTypes.ENUM('registration', 'login', 'password_reset', 'email_verification', 'mobile_verification'), allowNull: false },
      otpHash: { type: DataTypes.STRING(64), allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      verifiedAt: { type: DataTypes.DATE, allowNull: true },
      attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      consumedAt: { type: DataTypes.DATE, allowNull: true },
      ...ts,
    }, opts);
    await queryInterface.addIndex('otp_verifications', ['identifier', 'purpose', 'createdAt'], { name: 'otp_lookup_idx' });

    await queryInterface.createTable('password_reset_tokens', {
      id,
      userId: fk('users', false, 'CASCADE'),
      tokenHash: { type: DataTypes.STRING(64), allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      usedAt: { type: DataTypes.DATE, allowNull: true },
      createdAt: ts.createdAt,
    }, opts);
    await queryInterface.addIndex('password_reset_tokens', ['tokenHash'], { unique: true, name: 'password_reset_token_unique' });
    await queryInterface.addIndex('password_reset_tokens', ['userId'], { name: 'password_reset_user_idx' });

    await queryInterface.createTable('audit_logs', {
      id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true, allowNull: false },
      userId: fk('users', true, 'SET NULL'),
      clinicId: fk('clinics', true, 'SET NULL'),
      action: { type: DataTypes.STRING(80), allowNull: false },
      entityType: { type: DataTypes.STRING(60), allowNull: true },
      entityId: { type: DataTypes.STRING(60), allowNull: true },
      ipAddress: { type: DataTypes.STRING(64), allowNull: true },
      userAgent: { type: DataTypes.STRING(255), allowNull: true },
      metadata: { type: DataTypes.JSON, allowNull: true },
      createdAt: ts.createdAt,
    }, opts);
    await queryInterface.addIndex('audit_logs', ['userId'], { name: 'audit_user_idx' });
    await queryInterface.addIndex('audit_logs', ['clinicId', 'createdAt'], { name: 'audit_clinic_created_idx' });
    await queryInterface.addIndex('audit_logs', ['action'], { name: 'audit_action_idx' });

    await queryInterface.createTable('user_platform_roles', {
      id,
      userId: fk('users', false, 'CASCADE'),
      roleId: fk('roles'),
      ...ts,
    }, opts);
    await queryInterface.addIndex('user_platform_roles', ['userId', 'roleId'], { unique: true, name: 'user_platform_roles_unique' });

    await queryInterface.createTable('patient_profiles', {
      id,
      userId: fk('users', false, 'CASCADE'),
      dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true },
      gender: { type: DataTypes.ENUM('male', 'female', 'other', 'unspecified'), allowNull: false, defaultValue: 'unspecified' },
      ...ts,
    }, opts);
    await queryInterface.addIndex('patient_profiles', ['userId'], { unique: true, name: 'patient_profiles_user_unique' });

    // express-session store (MySQL backed, schema matches express-mysql-session)
    await queryInterface.sequelize.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        session_id VARCHAR(128) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
        expires INT(11) UNSIGNED NOT NULL,
        data MEDIUMTEXT CHARACTER SET utf8mb4 COLLATE utf8mb4_bin,
        PRIMARY KEY (session_id),
        KEY sessions_expires_idx (expires)
      ) ENGINE=InnoDB
    `);
  },

  async down(queryInterface) {
    const tables = [
      'sessions',
      'patient_profiles',
      'user_platform_roles',
      'audit_logs',
      'password_reset_tokens',
      'otp_verifications',
      'invitations',
      'user_branches',
      'role_permissions',
      'clinic_memberships',
      'permissions',
      'roles',
      'branches',
      'clinics',
      'users',
    ];
    for (const table of tables) {
      // eslint-disable-next-line no-await-in-loop
      await queryInterface.dropTable(table);
    }
  },
};
