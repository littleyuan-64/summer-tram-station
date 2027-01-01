const path = require('path');
module.exports = { content: [path.join(__dirname, 'index.html')], theme: { extend: { colors: { paper: '#1a1634', ink: '#f0eafb', night: '#24150a', lemon: '#dba448', lake: '#5d48a6', lamp: '#ffd48a', sky: '#0e0b2a' }, fontFamily: { sans: ['"Noto Sans SC"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'] } } } };
