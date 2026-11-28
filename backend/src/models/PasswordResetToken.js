'use strict';

module.exports = (sequelize, DataTypes) => {
  const PasswordResetToken = sequelize.define(
    'PasswordResetToken',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: false },
      tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      usedAt: { type: DataTypes.DATE, allowNull: true },
    },
    { tableName: 'password_reset_tokens', timestamps: true, updatedAt: false }
  );

  PasswordResetToken.prototype.toJSON = function toJSON() {
    const { tokenHash, ...rest } = this.get({ plain: true });
    return rest;
  };

  return PasswordResetToken;
};
