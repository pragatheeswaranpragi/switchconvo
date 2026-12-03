const { createRequestHandler } = require('../server/server');

const handler = createRequestHandler();

module.exports = (req, res) => handler(req, res);
module.exports.config = {
  api: {
    bodyParser: false
  }
};
