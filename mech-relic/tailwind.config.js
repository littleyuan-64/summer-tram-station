const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#1c2119', ink: '#eef0e2', night: '#211603', lemon: '#dfa743', lake: '#56703a', lamp: '#ffd489', sky: '#2a3326' }, fontFamily: { sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'] } } } };
