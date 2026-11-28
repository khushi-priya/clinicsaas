'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('clinic_invoice_payments', 'method', { type: Sequelize.ENUM('cash', 'bank_transfer', 'card', 'upi', 'other', 'razorpay'), allowNull: false });
    await queryInterface.addColumn('clinic_invoice_payments', 'gatewayPaymentId', { type: Sequelize.STRING(80), allowNull: true });
    await queryInterface.addIndex('clinic_invoice_payments', ['gatewayPaymentId'], { unique: true, name: 'clinic_invoice_payments_gateway_payment_uq' });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('clinic_invoice_payments', 'clinic_invoice_payments_gateway_payment_uq');
    await queryInterface.removeColumn('clinic_invoice_payments', 'gatewayPaymentId');
    await queryInterface.changeColumn('clinic_invoice_payments', 'method', { type: Sequelize.ENUM('cash', 'bank_transfer', 'card', 'upi', 'other'), allowNull: false });
  },
};
