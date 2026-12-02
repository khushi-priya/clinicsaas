'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinic_vitals', 'bmi', {
      type: Sequelize.DECIMAL(5, 2),
      allowNull: true,
      comment: 'Calculated from this reading’s weight and height when both are provided',
    });
    await queryInterface.addColumn('clinic_vitals', 'bloodGlucose', {
      type: Sequelize.DECIMAL(6, 2),
      allowNull: true,
      comment: 'Blood glucose measured in mg/dL',
    });
    await queryInterface.addIndex('clinic_vitals', ['clinicId', 'branchId', 'appointmentId'], {
      name: 'clinic_vitals_appointment_scope_idx',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('clinic_vitals', 'clinic_vitals_appointment_scope_idx');
    await queryInterface.removeColumn('clinic_vitals', 'bloodGlucose');
    await queryInterface.removeColumn('clinic_vitals', 'bmi');
  },
};
