const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#1d1a33', ink: '#f4ecdf', night: '#2a1206', lemon: '#ff8a3c', lake: '#14807f', lamp: '#ffdf9e', sky: '#0a0e2c' }, fontFamily: { sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'] } } } };
