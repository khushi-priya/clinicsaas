'use strict';

const { z, id } = require('./common');

const overviewQuery = z.object({ branchId: id.optional() }).strict();

module.exports = { overviewQuery };
