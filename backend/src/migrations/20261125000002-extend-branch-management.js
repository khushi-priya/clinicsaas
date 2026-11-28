'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('branches', 'branchType', { type: Sequelize.STRING(80), allowNull: true });
    await queryInterface.addColumn('branches', 'email', { type: Sequelize.STRING(190), allowNull: true });
    await queryInterface.addColumn('branches', 'phone', { type: Sequelize.STRING(20), allowNull: true });
    await queryInterface.addColumn('branches', 'addressLine2', { type: Sequelize.STRING(255), allowNull: true });
    await queryInterface.addColumn('branches', 'postalCode', { type: Sequelize.STRING(20), allowNull: true });
    await queryInterface.addColumn('branches', 'managerUserId', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });

    await queryInterface.createTable('branch_working_hours', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'branches', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      dayOfWeek: { type: Sequelize.INTEGER, allowNull: false },
      sessionIndex: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      startTime: { type: Sequelize.TIME, allowNull: false },
      endTime: { type: Sequelize.TIME, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('branch_working_hours', ['branchId', 'dayOfWeek', 'sessionIndex'], { unique: true, name: 'branch_hours_day_session_unique' });

    await queryInterface.createTable('branch_holidays', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'branches', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      date: { type: Sequelize.DATEONLY, allowNull: false },
      name: { type: Sequelize.STRING(150), allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('branch_holidays', ['branchId', 'date'], { unique: true, name: 'branch_holiday_date_unique' });

    await queryInterface.createTable('branch_manager_assignments', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'branches', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      userId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      assignedBy: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      startedAt: { type: Sequelize.DATE, allowNull: false },
      endedAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('branch_manager_assignments', ['branchId', 'endedAt'], { name: 'branch_manager_current_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('branch_manager_assignments');
    await queryInterface.dropTable('branch_holidays');
    await queryInterface.dropTable('branch_working_hours');
    await queryInterface.removeColumn('branches', 'managerUserId');
    await queryInterface.removeColumn('branches', 'postalCode');
    await queryInterface.removeColumn('branches', 'addressLine2');
    await queryInterface.removeColumn('branches', 'phone');
    await queryInterface.removeColumn('branches', 'email');
    await queryInterface.removeColumn('branches', 'branchType');
  },
};
