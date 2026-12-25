const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { night: '#101a42', paper: '#fff3dc', lamp: '#ffab4e', torii: '#d8402c' }, fontFamily: { sans: ['"Zen Maru Gothic"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', 'sans-serif'] } } } };
