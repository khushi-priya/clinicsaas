'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('ClinicQueueEntry', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, clinicId: { type: DataTypes.INTEGER, allowNull: false }, branchId: { type: DataTypes.INTEGER, allowNull: false }, appointmentId: { type: DataTypes.INTEGER, allowNull: false }, queueDate: { type: DataTypes.DATEONLY, allowNull: false }, tokenNumber: { type: DataTypes.INTEGER, allowNull: false }, status: { type: DataTypes.ENUM('waiting','called','in_consultation','completed','skipped'), allowNull: false, defaultValue: 'waiting' },
}, { tableName: 'clinic_queue_entries', timestamps: true });
