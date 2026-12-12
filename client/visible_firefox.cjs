const { execSync } = require('child_process');
const os = require('os');
const net = require('net');
const path = require('path');

// Find the first reachable interface from curl results earlier: 192.168.10.2
const host = 'http://192.168.10.2:5183';

function waitForPort(hostname, port, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    const tryConnect = () => {
      const sock = new net.Socket();
      sock.setTimeout(500);
      sock.on('connect', () => { sock.destroy(); clearTimeout(timer); resolve(true); });
      sock.on('error', () => {
        sock.destroy();
        setTimeout(tryConnect, 150);
      });
    };
    tryConnect();
  });
}

async function main() {
  console.log('waiting for', host);
  await waitForPort('192.168.10.2', 5183, 60000);
  console.log('reachable:', host);

  const indexPath = path.join('/tmp', 'visible_firefox_index.html');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>LeadScope visible</title></head><body><p>Opening LeadScope in a visible browser…</p><script>window.location.href="${host}/login";</script></body></html>`;
  require('fs').writeFileSync(indexPath, html);

  try {
    execSync('xdg-open ' + require('shell').escape ? require('shell').escape(indexPath) : `'${indexPath}'`, { stdio: 'ignore' });
    console.log('opened xdg-open with', indexPath);
  } catch (e) {
    console.log('xdg-open failed, trying firefox directly');
    execSync('firefox ' + require('shell').escape(host + '/login'), { stdio: 'ignore' });
    console.log('started firefox');
  }
}
main().catch(e => { console.error(e); process.exit(1); });
