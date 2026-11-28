'use strict';

module.exports = (sequelize, DataTypes) => {
  const OTPVerification = sequelize.define(
    'OTPVerification',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: true },
      identifier: { type: DataTypes.STRING(190), allowNull: false },
      purpose: {
        type: DataTypes.ENUM('registration', 'login', 'password_reset', 'email_verification', 'mobile_verification'),
        allowNull: false,
      },
      otpHash: { type: DataTypes.STRING(64), allowNull: false },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      verifiedAt: { type: DataTypes.DATE, allowNull: true },
      attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      consumedAt: { type: DataTypes.DATE, allowNull: true },
    },
    { tableName: 'otp_verifications', timestamps: true }
  );

  OTPVerification.prototype.toJSON = function toJSON() {
    const { otpHash, ...rest } = this.get({ plain: true });
    return rest;
  };

  return OTPVerification;
};
