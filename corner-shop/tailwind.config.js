const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#f4faf4', ink: '#24484a', lemon: '#f7da5a', lake: '#2f86ba', sky: '#bfe4f2' }, fontFamily: { sans: ['"Zen Maru Gothic"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', 'sans-serif'] } } } };
