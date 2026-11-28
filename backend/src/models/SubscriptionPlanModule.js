'use strict';
module.exports = (sequelize, D) => sequelize.define('SubscriptionPlanModule', { id: { type: D.INTEGER, primaryKey: true, autoIncrement: true }, planId: { type: D.INTEGER, allowNull: false }, moduleId: { type: D.INTEGER, allowNull: false }, createdAt: { type: D.DATE, allowNull: false, defaultValue: D.NOW } }, { tableName: 'subscription_plan_modules', timestamps: false });
