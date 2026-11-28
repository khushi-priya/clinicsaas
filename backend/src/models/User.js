'use strict';

const { normalizeEmail, normalizeMobile } = require('../utils/identifiers');

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    'User',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      email: {
        type: DataTypes.STRING(190),
        allowNull: true,
        unique: true,
        set(value) {
          this.setDataValue('email', normalizeEmail(value));
        },
      },
      mobile: {
        type: DataTypes.STRING(20),
        allowNull: true,
        unique: true,
        set(value) {
          this.setDataValue('mobile', normalizeMobile(value));
        },
      },
      // null until an invited employee sets a password
      passwordHash: { type: DataTypes.STRING(255), allowNull: true },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'suspended', 'pending'),
        allowNull: false,
        defaultValue: 'pending',
      },
      emailVerifiedAt: { type: DataTypes.DATE, allowNull: true },
      mobileVerifiedAt: { type: DataTypes.DATE, allowNull: true },
      lastLoginAt: { type: DataTypes.DATE, allowNull: true },
      failedLoginAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      lockedUntil: { type: DataTypes.DATE, allowNull: true },
      // bumped on password change / reset; sessions carrying an older version are rejected
      sessionVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      // optional TOTP MFA (super admin). Secret is stored encrypted.
      mfaSecret: { type: DataTypes.TEXT, allowNull: true },
      mfaEnabledAt: { type: DataTypes.DATE, allowNull: true },
      mfaLastStep: { type: DataTypes.BIGINT, allowNull: true },
    },
    { tableName: 'users', timestamps: true }
  );

  /** Never serialise secrets, even by accident. */
  User.prototype.toJSON = function toJSON() {
    const { passwordHash, failedLoginAttempts, lockedUntil, sessionVersion, mfaSecret, mfaLastStep, ...rest } = this.get({ plain: true });
    return rest;
  };

  User.prototype.toSafeJSON = function toSafeJSON() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      mobile: this.mobile,
      status: this.status,
      emailVerified: Boolean(this.emailVerifiedAt),
      mobileVerified: Boolean(this.mobileVerifiedAt),
      lastLoginAt: this.lastLoginAt,
      mfaEnabled: Boolean(this.mfaEnabledAt),
    };
  };

  return User;
};
