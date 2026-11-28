'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('DoctorSchedule', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  membershipId: { type: DataTypes.INTEGER, allowNull: false },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
  dayOfWeek: { type: DataTypes.INTEGER, allowNull: false },
  sessionIndex: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  startTime: { type: DataTypes.TIME, allowNull: false },
  endTime: { type: DataTypes.TIME, allowNull: false },
  slotMinutes: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 15 },
}, { tableName: 'doctor_schedules', timestamps: true });
