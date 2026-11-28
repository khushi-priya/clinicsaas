'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('DoctorProfile', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  membershipId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  qualifications: { type: DataTypes.STRING(255), allowNull: true },
  specialities: { type: DataTypes.JSON, allowNull: false, defaultValue: [] },
  registrationNumber: { type: DataTypes.STRING(100), allowNull: true },
  experienceYears: { type: DataTypes.SMALLINT, allowNull: true },
  biography: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'doctor_profiles', timestamps: true });
