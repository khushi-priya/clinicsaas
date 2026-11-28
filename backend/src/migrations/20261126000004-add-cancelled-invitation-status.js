'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('invitations', 'status', {
      type: Sequelize.ENUM('pending', 'accepted', 'expired', 'revoked', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query("UPDATE invitations SET status = 'revoked' WHERE status = 'cancelled'");
    await queryInterface.changeColumn('invitations', 'status', {
      type: Sequelize.ENUM('pending', 'accepted', 'expired', 'revoked'),
      allowNull: false,
      defaultValue: 'pending',
    });
  },
};
