const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#fffaf0', ink: '#26384a', night: '#33240a', lemon: '#ffcf5c', lake: '#23788f', coral: '#c8452f', coral2: '#b03a26', sky: '#cfe8ee' }, fontFamily: { sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'] } } } };
