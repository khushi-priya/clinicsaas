'use strict';

const { normalizeEmail, normalizeMobile } = require('../utils/identifiers');

module.exports = (sequelize, DataTypes) => {
  const Invitation = sequelize.define(
    'Invitation',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      clinicId: { type: DataTypes.INTEGER, allowNull: false },
      invitedBy: { type: DataTypes.INTEGER, allowNull: false },
      // the invited account; lets us find the membership without trusting email text
      userId: { type: DataTypes.INTEGER, allowNull: false },
      email: {
        type: DataTypes.STRING(190),
        allowNull: true,
        set(value) {
          this.setDataValue('email', normalizeEmail(value));
        },
      },
      mobile: {
        type: DataTypes.STRING(20),
        allowNull: true,
        set(value) {
          this.setDataValue('mobile', normalizeMobile(value));
        },
      },
      roleId: { type: DataTypes.INTEGER, allowNull: false },
      tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      expiresAt: { type: DataTypes.DATE, allowNull: false },
      acceptedAt: { type: DataTypes.DATE, allowNull: true },
      status: {
        type: DataTypes.ENUM('pending', 'accepted', 'expired', 'revoked', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending',
      },
    },
    { tableName: 'invitations', timestamps: true }
  );

  Invitation.prototype.toJSON = function toJSON() {
    const { tokenHash, ...rest } = this.get({ plain: true });
    return rest;
  };

  return Invitation;
};
