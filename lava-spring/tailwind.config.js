const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#161c26', ink: '#eaf2f5', night: '#240b02', lemon: '#ff7a3c', lake: '#0e7f84', lamp: '#ffc79a', sky: '#1c202e' }, fontFamily: { sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'] } } } };
