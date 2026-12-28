// Loon 脚本: 修复 Rex 模块发出的 omniplay 请求体 (binary-body-mode=true)。
// Rex 把 latin1 字符串请求体按 UTF-8 编码, 高字节展开导致迅雷服务端 HTTP 500。
// 本脚本把 UTF-8 字节流解码回原始字节 (每码点 <=255 即原字节), 以 Uint8Array 交回。
(function () {
  var bytes = $request.body;
  if (!bytes || !(bytes instanceof Uint8Array)) { $done({}); return; }
  function isValidPacket(b) {
    if (b.length < 36) return false;
    var dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (dv.getUint32(0, true) !== 2) return false;
    if (dv.getUint32(8, true) !== 1) return false;
    if (dv.getUint32(12, true) !== 1) return false;
    var plen = dv.getUint32(16, true);
    return plen % 16 === 0 && 20 + plen === b.length;
  }
  if (isValidPacket(bytes)) { $done({}); return; }
  var out = [], i = 0;
  while (i < bytes.length) {
    var b0 = bytes[i];
    if (b0 < 0x80) { out.push(b0); i += 1; }
    else if ((b0 & 0xE0) === 0xC0 && i + 1 < bytes.length) {
      out.push(((b0 & 0x1F) << 6) | (bytes[i + 1] & 0x3F)); i += 2;
    } else if ((b0 & 0xF0) === 0xE0 && i + 2 < bytes.length) {
      out.push(((b0 & 0x0F) << 12) | ((bytes[i + 1] & 0x3F) << 6) | (bytes[i + 2] & 0x3F)); i += 3;
    } else { $done({}); return; }
  }
  for (var j = 0; j < out.length; j++) { if (out[j] > 255) { $done({}); return; } }
  var fixed = new Uint8Array(out);
  if (!isValidPacket(fixed)) { $done({}); return; }
  console.log("[omniplay-fix-loon] body " + bytes.length + " -> " + fixed.length + " bytes");
  $done({ body: fixed });
})();
