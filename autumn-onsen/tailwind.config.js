const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#fdf5e8', ink: '#46332d', lemon: '#ffd592', lake: '#b8432c' }, fontFamily: { sans: ['"Zen Maru Gothic"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', 'sans-serif'] } } } };
