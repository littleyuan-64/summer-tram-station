const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#fffaf0', ink: '#4a3428', lemon: '#ffdf9a', lake: '#5b7f4a' }, fontFamily: { sans: ['"Zen Maru Gothic"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', 'sans-serif'] } } } };
