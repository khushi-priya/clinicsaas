'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('clinic_vitals', 'bmi', {
      type: Sequelize.DECIMAL(7, 2),
      allowNull: true,
      comment: 'Calculated from this reading’s weight and height when both are provided',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('clinic_vitals', 'bmi', {
      type: Sequelize.DECIMAL(5, 2),
      allowNull: true,
      comment: 'Calculated from this reading’s weight and height when both are provided',
    });
  },
};
