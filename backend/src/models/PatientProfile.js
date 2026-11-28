'use strict';

// Authentication-facing patient identity only. Medical records are out of scope.
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'PatientProfile',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
      dateOfBirth: { type: DataTypes.DATEONLY, allowNull: true },
      gender: { type: DataTypes.ENUM('male', 'female', 'other', 'unspecified'), allowNull: false, defaultValue: 'unspecified' },
      address: { type: DataTypes.STRING(255), allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      state: { type: DataTypes.STRING(100), allowNull: true },
      postalCode: { type: DataTypes.STRING(20), allowNull: true },
      emergencyContactName: { type: DataTypes.STRING(150), allowNull: true },
      emergencyContactPhone: { type: DataTypes.STRING(30), allowNull: true },
    },
    { tableName: 'patient_profiles', timestamps: true }
  );
