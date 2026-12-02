'use strict';

const { normalizeEmail, normalizeMobile } = require('../utils/identifiers');

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Clinic',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(190), allowNull: false },
      slug: { type: DataTypes.STRING(120), allowNull: false, unique: true },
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
      address: { type: DataTypes.STRING(255), allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      state: { type: DataTypes.STRING(100), allowNull: true },
      country: { type: DataTypes.STRING(100), allowNull: true },
      postalCode: { type: DataTypes.STRING(20), allowNull: true },
      speciality: { type: DataTypes.STRING(150), allowNull: true },
      additionalSpecialities: { type: DataTypes.JSON, allowNull: true },
      clinicType: { type: DataTypes.STRING(100), allowNull: true },
      timeZone: { type: DataTypes.STRING(100), allowNull: true },
      currency: { type: DataTypes.STRING(3), allowNull: true },
      dateFormat: { type: DataTypes.STRING(30), allowNull: true },
      language: { type: DataTypes.STRING(12), allowNull: true },
      triageEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      checkInEarlyMinutes: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 30 },
      registrationNumber: { type: DataTypes.STRING(100), allowNull: true },
      website: { type: DataTypes.STRING(255), allowNull: true },
      doctorCount: { type: DataTypes.INTEGER, allowNull: true },
      staffCount: { type: DataTypes.INTEGER, allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      websiteHeadline: { type: DataTypes.STRING(180), allowNull: true },
      websitePublished: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      status: {
        type: DataTypes.ENUM('pending', 'active', 'suspended', 'rejected'),
        allowNull: false,
        defaultValue: 'pending',
      },
    },
    { tableName: 'clinics', timestamps: true }
  );
