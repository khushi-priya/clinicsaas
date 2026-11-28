'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinics', 'additionalSpecialities', { type: Sequelize.JSON, allowNull: true });
    await queryInterface.addColumn('clinics', 'clinicType', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.addColumn('clinics', 'timeZone', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.addColumn('clinics', 'currency', { type: Sequelize.STRING(3), allowNull: true });
    await queryInterface.addColumn('clinics', 'dateFormat', { type: Sequelize.STRING(30), allowNull: true });
    await queryInterface.addColumn('clinics', 'language', { type: Sequelize.STRING(12), allowNull: true });

    await queryInterface.createTable('clinic_working_hours', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      dayOfWeek: { type: Sequelize.INTEGER, allowNull: false },
      sessionIndex: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      startTime: { type: Sequelize.TIME, allowNull: false },
      endTime: { type: Sequelize.TIME, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_working_hours', ['clinicId', 'dayOfWeek', 'sessionIndex'], { unique: true, name: 'clinic_hours_day_session_unique' });

    await queryInterface.createTable('clinic_holidays', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      startDate: { type: Sequelize.DATEONLY, allowNull: false },
      endDate: { type: Sequelize.DATEONLY, allowNull: true },
      name: { type: Sequelize.STRING(150), allowNull: false },
      kind: { type: Sequelize.ENUM('holiday', 'closure'), allowNull: false, defaultValue: 'holiday' },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_holidays', ['clinicId', 'startDate'], { name: 'clinic_holiday_date_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('clinic_holidays');
    await queryInterface.dropTable('clinic_working_hours');
    await queryInterface.removeColumn('clinics', 'language');
    await queryInterface.removeColumn('clinics', 'dateFormat');
    await queryInterface.removeColumn('clinics', 'currency');
    await queryInterface.removeColumn('clinics', 'timeZone');
    await queryInterface.removeColumn('clinics', 'clinicType');
    await queryInterface.removeColumn('clinics', 'additionalSpecialities');
  },
};
