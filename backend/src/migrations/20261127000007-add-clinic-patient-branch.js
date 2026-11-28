'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinic_patients', 'branchId', {
      type: Sequelize.DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'branches', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT',
    });
    await queryInterface.addIndex('clinic_patients', ['clinicId', 'branchId'], { name: 'clinic_patients_branch_idx' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('clinic_patients', 'clinic_patients_branch_idx');
    await queryInterface.removeColumn('clinic_patients', 'branchId');
  },
};
