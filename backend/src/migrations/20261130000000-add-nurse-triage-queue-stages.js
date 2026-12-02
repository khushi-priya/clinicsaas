'use strict';

const TABLE = 'clinic_queue_entries';
const FULL_ENUM = "ENUM('waiting','called','in_consultation','completed','skipped','waiting_for_nurse','triage_in_progress','ready_for_doctor','cancelled','no_show')";
const LEGACY_ENUM = "ENUM('waiting','called','in_consultation','completed','skipped')";

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`ALTER TABLE \`${TABLE}\` MODIFY COLUMN \`status\` ${FULL_ENUM} NOT NULL DEFAULT 'waiting_for_nurse'`);
    await queryInterface.sequelize.query(`UPDATE \`${TABLE}\` SET \`status\` = 'waiting_for_nurse' WHERE \`status\` IN ('waiting','called')`);
  },
  async down(queryInterface) {
    await queryInterface.sequelize.query(`UPDATE \`${TABLE}\` SET \`status\` = 'waiting' WHERE \`status\` IN ('waiting_for_nurse','triage_in_progress','ready_for_doctor')`);
    await queryInterface.sequelize.query(`UPDATE \`${TABLE}\` SET \`status\` = 'skipped' WHERE \`status\` IN ('cancelled','no_show')`);
    await queryInterface.sequelize.query(`ALTER TABLE \`${TABLE}\` MODIFY COLUMN \`status\` ${LEGACY_ENUM} NOT NULL DEFAULT 'waiting'`);
  },
};
