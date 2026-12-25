const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html'), path.join(__dirname, 'js/*.js')], theme: { extend: { colors: { ink: '#2d3a44', sunny: '#f6b52b', tram: '#e0523c', board: '#fffdf5' }, fontFamily: { sans: ['"Zen Maru Gothic"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', 'sans-serif'] } } } };
