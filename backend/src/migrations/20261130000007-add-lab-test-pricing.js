'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinic_lab_tests', 'price', {
      type: Sequelize.DECIMAL(10, 2), allowNull: false, defaultValue: 0,
    });
    await queryInterface.addColumn('clinic_lab_order_items', 'unitPriceAtOrder', {
      type: Sequelize.DECIMAL(10, 2), allowNull: false, defaultValue: 0,
    });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('clinic_lab_order_items', 'unitPriceAtOrder');
    await queryInterface.removeColumn('clinic_lab_tests', 'price');
  },
};
