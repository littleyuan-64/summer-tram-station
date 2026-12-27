const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#1c2226', ink: '#e9eeee', night: '#1d1603', lemon: '#f2b81c', lake: '#3b7a35', sky: '#20282c' }, fontFamily: { sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'] } } } };
