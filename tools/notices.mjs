import { copyFile, mkdir } from 'node:fs/promises';
await mkdir('dist/licenses', { recursive: true });
for (const name of ['react','react-dom','scheduler']) {
  await copyFile('node_modules/'+name+'/LICENSE', 'dist/licenses/'+name+'.txt');
}
await copyFile('LICENSE','dist/licenses/PROJECT-MIT.txt');
await copyFile('src/assets/DM-Sans-LICENSE.txt','dist/licenses/DM-Sans-OFL.txt');
