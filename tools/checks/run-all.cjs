const { reportAll } = require('./report.cjs');

reportAll([
  require('./no-comments.cjs'),
  require('./file-size.cjs'),
  require('./secrets.cjs'),
  require('./env-keys.cjs'),
  require('./file-naming.cjs'),
  require('./editor-boundary.cjs'),
  require('./library-version.cjs'),
]);
