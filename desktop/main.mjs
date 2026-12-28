import { app, Menu, nativeImage, Tray } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let tray;
let agentServer;

async function start() {
  const agentPath = app.isPackaged ? path.join(process.resourcesPath, 'agent', 'server.js') : path.join(process.cwd(), 'print-agent', 'server.js');
  const agent = await import(pathToFileURL(agentPath).href);
  agentServer = await agent.startPrintAgent();
  app.setLoginItemSettings({ openAtLogin: true });
  tray = new Tray(nativeImage.createEmpty());
  tray.setToolTip('Printoo Bridge is running');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Printoo Bridge is running', enabled: false },
    { type: 'separator' },
    { label: 'Quit Printoo Bridge', click: () => app.quit() }
  ]));
}

app.whenReady().then(start).catch((error) => {
  console.error('Printoo Bridge could not start.', error);
  app.quit();
});

app.on('window-all-closed', (event) => event.preventDefault());
app.on('before-quit', () => agentServer?.close());
