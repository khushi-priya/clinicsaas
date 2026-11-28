'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('ClinicSpeciality', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  categoryId: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'clinic_specialities', timestamps: true, indexes: [{ unique: true, fields: ['clinicId', 'categoryId'], name: 'clinic_specialities_unique' }] });
