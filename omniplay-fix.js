// Quantumult X 重写脚本: 修复 Rex 模块发出的 omniplay 请求体。
// Rex 把 latin1 字符串请求体按 UTF-8 编码, 高字节展开导致迅雷服务端 HTTP 500。
// 本脚本把 UTF-8 字节流解码回原始字节 (每码点 <=255 即原字节), 以 bodyBytes 交回。
// 用法见 omniplay-fix.snippet (需 MITM omniplay-gateway.xunlei.com)。
(function () {
  var raw = $request.bodyBytes;
  if (!raw) { $done({}); return; }
  var bytes = new Uint8Array(raw);

  function isValidPacket(b) {
    if (b.length < 36) return false;
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (dv.getUint32(0, true) !== 2) return false;
    if (dv.getUint32(8, true) !== 1) return false;
    if (dv.getUint32(12, true) !== 1) return false;
    var plen = dv.getUint32(16, true);
    return plen % 16 === 0 && 20 + plen === b.length;
  }

  if (isValidPacket(bytes)) { $done({}); return; }  // 已是原始字节, 不动

  // UTF-8 解码为码点序列
  var out = [], i = 0;
  while (i < bytes.length) {
    var b0 = bytes[i];
    if (b0 < 0x80) { out.push(b0); i += 1; }
    else if ((b0 & 0xE0) === 0xC0 && i + 1 < bytes.length) {
      out.push(((b0 & 0x1F) << 6) | (bytes[i + 1] & 0x3F)); i += 2;
    } else if ((b0 & 0xF0) === 0xE0 && i + 2 < bytes.length) {
      out.push(((b0 & 0x0F) << 12) | ((bytes[i + 1] & 0x3F) << 6) | (bytes[i + 2] & 0x3F)); i += 3;
    } else { $done({}); return; }  // 不是 UTF-8 展开形态, 放行
  }
  for (var j = 0; j < out.length; j++) {
    if (out[j] > 255) { $done({}); return; }
  }
  var fixed = new Uint8Array(out);
  if (!isValidPacket(fixed)) { $done({}); return; }
  console.log("[omniplay-fix] body " + bytes.length + " -> " + fixed.length + " bytes");
  $done({ bodyBytes: fixed.buffer.slice(fixed.byteOffset, fixed.byteOffset + fixed.byteLength) });
})();
